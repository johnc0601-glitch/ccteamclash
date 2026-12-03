import {NextRequest, NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {getNotificationPilotAccount} from '@/services/notifications/NotificationPilot';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'Forbidden'},{status:403});
  const account = await getNotificationPilotAccount();
  if (!account) return NextResponse.json({error: 'Unauthorized'}, {status: 401});

  const body = await request.json().catch(() => null) as {
    endpoint?: unknown;
    keys?: {p256dh?: unknown; auth?: unknown};
  } | null;

  const endpoint = asString(body?.endpoint, 4096);
  const p256dh = asString(body?.keys?.p256dh, 1024);
  const authSecret = asString(body?.keys?.auth, 1024);
  if (!endpoint || !validKey(p256dh,65,true) || !validKey(authSecret,16) || !isPushEndpoint(endpoint)) {
    return NextResponse.json({error: 'Invalid subscription'}, {status: 400});
  }

  // User-scoped RLS makes endpoint conflicts atomic, including concurrent requests.
  const db=account.db as any;
  const now = new Date().toISOString();
  const {error} = await db
    .from('launch_push_subscriptions')
    .upsert({
      profile_id: account.profileId,
      endpoint,
      p256dh,
      auth_secret: authSecret,
      user_agent: request.headers.get('user-agent')?.slice(0, 500) || null,
      enabled: true,
      updated_at: now,
      last_seen_at: now,
    }, {onConflict: 'endpoint'});

  if (error) {
    if(error.code==='42501'||error.code==='23505')return NextResponse.json({error:'Subscription endpoint conflict'},{status:409});
    console.error('Push subscription could not be stored.', {code:error.code});
    return NextResponse.json({error: 'Subscription could not be stored'}, {status: 500});
  }

  return NextResponse.json({ok: true});
}

// Status is checked without putting the subscription endpoint into a URL or logs.
export async function PUT(request:NextRequest){
  if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'Forbidden'},{status:403});
  const account=await getNotificationPilotAccount();
  if(!account)return NextResponse.json({error:'Unauthorized'},{status:401});
  const body=await request.json().catch(()=>null) as {endpoint?:unknown}|null;
  const endpoint=asString(body?.endpoint,4096);
  if(!endpoint||!isPushEndpoint(endpoint))return NextResponse.json({error:'Invalid subscription'},{status:400});
  const {data,error}=await (account.db as any).from('launch_push_subscriptions')
    .select('id').eq('profile_id',account.profileId).eq('endpoint',endpoint).eq('enabled',true).maybeSingle();
  if(error)return NextResponse.json({error:'Subscription unavailable'},{status:503});
  return NextResponse.json({registered:Boolean(data)},{headers:{'Cache-Control':'no-store'}});
}

export async function DELETE(request: NextRequest) {
  if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'Forbidden'},{status:403});
  // Removal remains available when launch switches are disabled or membership changes.
  // Use the authenticated user's own profile and existing delete RLS, never service credentials.
  const client=await createClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {data:profile,error:profileError}=await client.from('launch_profiles').select('id').eq('user_id',user.id).maybeSingle();
  if(profileError)return NextResponse.json({error:'Profile unavailable'},{status:503});
  if(!profile)return NextResponse.json({ok:true});

  const body = await request.json().catch(() => null) as {endpoint?: unknown} | null;
  const endpoint = asString(body?.endpoint, 4096);
  if (!endpoint||!isPushEndpoint(endpoint)) return NextResponse.json({error: 'Invalid subscription'}, {status: 400});

  const db=client as any;
  const {error} = await db
    .from('launch_push_subscriptions')
    .delete()
    .eq('profile_id', profile.id)
    .eq('endpoint', endpoint);

  if (error) {
    console.error('Push subscription could not be removed.', {code:error.code});
    return NextResponse.json({error: 'Subscription could not be removed'}, {status: 500});
  }

  return NextResponse.json({ok: true});
}

function asString(value: unknown, maxLength: number) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= maxLength ? trimmed : '';
}

function isPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns.windows.com'].includes(url.hostname)||url.hostname.endsWith('.push.apple.com')||url.hostname.endsWith('.notify.windows.com'));
  } catch {
    return false;
  }
}

function validKey(value:string,bytes:number,uncompressed=false){
  if(!/^[A-Za-z0-9_-]+$/.test(value))return false;
  const decoded=Buffer.from(value,'base64url');
  return decoded.length===bytes&&decoded.toString('base64url')===value&&(!uncompressed||decoded[0]===4);
}
