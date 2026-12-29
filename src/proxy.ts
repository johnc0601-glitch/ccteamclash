import {createServerClient} from '@supabase/ssr';
import {NextResponse, type NextRequest} from 'next/server';
import {getSupabaseConfig, hasSupabaseConfig} from '@/lib/supabase/config';
import {isAuthRefreshConflict,refreshClaimsWithRetry} from '@/lib/supabase/authRefreshConflict';
import type {Database} from '@/lib/supabase/database';
import {resolveMatchPublicReference} from '@/services/matches/MatchPublicIdentity';

type CookieUpdate = {
  name: string;
  value: string;
  options?: Parameters<NextResponse['cookies']['set']>[2];
};

export async function proxy(request: NextRequest) {
  // The Level Up domain shares the deployment, not the Clash site surface.
  // Handle it before any Clash auth or match lookup; Level Up's Office
  // uses its own scoped session and administrator authorization.
  const host = (request.headers.get('host') ?? '').split(':')[0].toLowerCase();
  const levelUpHost = host === 'levelupdg.com' || host === 'www.levelupdg.com';
  const levelUpComingSoon = process.env.VERCEL_ENV === 'production' && process.env.LEVELUP_PUBLIC_LAUNCH !== 'true';
  const pathname = request.nextUrl.pathname;
  // Keep the complete build available in protected previews, not on public production URLs.
  if (levelUpComingSoon && (pathname === '/levelup' || pathname.startsWith('/levelup/')) &&
      pathname !== '/levelup/coming-soon' && pathname !== '/levelup/level-up-retro-logo.svg' &&
      pathname !== '/levelup/putters' && pathname !== '/levelup/putters-collection.jpg' &&
      pathname !== '/levelup/office' && !pathname.startsWith('/levelup/office/')) {
    return NextResponse.redirect(new URL('https://levelupdg.com/'), 307);
  }
  if (levelUpHost) {
    if (pathname === '/putters') {
      const url = request.nextUrl.clone();
      url.pathname = '/levelup/putters';
      return NextResponse.redirect(url, 307);
    }
    if (pathname === '/') {
      const url = request.nextUrl.clone();
      url.pathname = levelUpComingSoon ? '/levelup/coming-soon' : '/levelup';
      return NextResponse.rewrite(url);
    }
    if (pathname === '/favicon.ico') {
      const url = request.nextUrl.clone();
      url.pathname = '/levelup/level-up-retro-logo.svg';
      return NextResponse.redirect(url, 307);
    }
    if (pathname === '/robots.txt') {
      return new NextResponse('User-agent: *\nDisallow: /levelup/office\nDisallow: /levelup/register\n', {
        headers: {'Content-Type': 'text/plain; charset=utf-8'},
      });
    }
    if (pathname === '/levelup' || pathname.startsWith('/levelup/') || pathname.startsWith('/_next/')) {
      return NextResponse.next();
    }
    return new NextResponse('Not found', {status: 404});
  }
  // Level Up's own Office session remains independent of Clash auth on shared hosts.
  if (pathname === '/levelup' || pathname.startsWith('/levelup/')) {
    return NextResponse.next();
  }
  // Block the unpublished AI Center before streaming a page shell (which can otherwise return HTTP 200).
  if (/^\/stats\/ai\/?$/.test(request.nextUrl.pathname) && process.env.AI_STATS_CENTER_ENABLED !== 'true') {
    return new NextResponse('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
  }
  if (!hasSupabaseConfig()) return NextResponse.next({request});

  const {url, publishableKey} = getSupabaseConfig();
  let pendingCookies: CookieUpdate[] = [];
  let pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(
    url,
    publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({name, value}) => {
            request.cookies.set(name, value);
          });
          pendingCookies = cookiesToSet;
          pendingHeaders = headers;
        },
      },
    },
  );

  // Session-sensitive routes refresh/verify the token before server code uses it.
  // Public league pages keep personalized access state client-side. A rotated or
  // revoked refresh token is a normal signed-out state, not a request failure.
  try {
    await refreshClaimsWithRetry(() => supabase.auth.getClaims());
  } catch (error) {
    if (isAuthRefreshConflict(error)) {
      // Another request may be rotating this session. Do not delete its cookies,
      // admit unverified users, or replay a mutation. Return a retryable response.
      return new NextResponse('Your session is refreshing. Please try again in a moment.', {
        status: 503,
        headers: {'Cache-Control': 'private, no-store', 'Retry-After': '1'},
      });
    }
    if (!isRefreshTokenNotFound(error)) throw error;
    pendingCookies = clearStaleSupabaseAuthCookies(request, url, pendingCookies);
  }

  const matchReference = readMatchReference(request.nextUrl.pathname);
  if (matchReference) {
    try {
      const resolved = await resolveMatchPublicReference(supabase as any, matchReference);
      if (resolved) {
        const canonicalSlug = resolved.publicSlug;
        if (canonicalSlug && resolved.matchedBy !== 'slug') {
          const redirectUrl = request.nextUrl.clone();
          redirectUrl.pathname = `/matches/${encodeURIComponent(canonicalSlug)}`;
          return applySupabaseState(NextResponse.redirect(redirectUrl, 308), pendingCookies, pendingHeaders);
        }

        if (resolved.matchedBy === 'slug') {
          const rewriteUrl = request.nextUrl.clone();
          rewriteUrl.pathname = `/matches/${encodeURIComponent(resolved.matchId)}`;
          return applySupabaseState(NextResponse.rewrite(rewriteUrl), pendingCookies, pendingHeaders);
        }
      }
    } catch (error) {
      // Identity resolution must never make Matchday unavailable. If the
      // additive migration is mid-rollout or the lookup is temporarily down,
      // preserve the legacy route and let the page handle the request normally.
      console.error('Match public identity resolution failed.', {matchReference, error});
    }
  }

  return applySupabaseState(NextResponse.next({request}), pendingCookies, pendingHeaders);
}

function isRefreshTokenNotFound(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as {code?: unknown}).code === 'refresh_token_not_found';
}

function clearStaleSupabaseAuthCookies(
  request: NextRequest,
  supabaseUrl: string,
  cookies: CookieUpdate[],
): CookieUpdate[] {
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const authCookiePrefix = `sb-${projectRef}-auth-token`;
  const staleCookieNames = request.cookies.getAll()
    .map(({name}) => name)
    .filter((name) => name.startsWith(authCookiePrefix));
  if (!staleCookieNames.length) return cookies;

  const staleCookieSet = new Set(staleCookieNames);
  staleCookieNames.forEach((name) => request.cookies.delete(name));
  return [
    ...cookies.filter(({name}) => !staleCookieSet.has(name)),
    ...staleCookieNames.map((name) => ({
      name,
      value: '',
      options: {path: '/', maxAge: 0},
    })),
  ];
}

function readMatchReference(pathname: string): string | undefined {
  const match = pathname.match(/^\/matches\/([^/]+)\/?$/);
  return match?.[1];
}

function applySupabaseState(
  response: NextResponse,
  cookies: CookieUpdate[],
  headers: Record<string, string>,
): NextResponse {
  cookies.forEach(({name, value, options}) => response.cookies.set(name, value, options));
  Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
  return response;
}

export const config = {
  matcher: [
    { source: '/:path*', has: [{type: 'host', value: 'levelupdg.com'}] },
    { source: '/:path*', has: [{type: 'host', value: 'www.levelupdg.com'}] },
    '/levelup/:path*',
    '/stats/ai',
    '/account/:path*',
    '/admin/:path*',
    '/captain/:path*',
    '/office/:path*',
    '/matches/:path*',
    '/api/:path*',
    '/auth/:path*',
    '/confirm-signup',
  ],
};
