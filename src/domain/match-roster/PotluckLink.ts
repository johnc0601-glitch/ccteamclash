// Only an explicit, same-origin potluck destination may survive sign-in.
const POTLUCK_ROUTE = /^\/matches\/[A-Za-z0-9][A-Za-z0-9_-]{0,239}\/potluck$/;
export function safePotluckReturnPath(value: unknown): string | undefined {
  return typeof value === 'string' && value === value.trim() && POTLUCK_ROUTE.test(value) ? value : undefined;
}
export function potluckPath(reference: string): string | undefined {
  return safePotluckReturnPath('/matches/' + reference + '/potluck');
}
export function potluckSharePath(matchId: string, publicSlug?: string | null): string {
  return (publicSlug && potluckPath(publicSlug)) || potluckPath(matchId) || '/matches/'+encodeURIComponent(matchId)+'/potluck';
}
export function accountSignInHref(next?: string, error?: string): string {
  const params = new URLSearchParams();
  const destination = safePotluckReturnPath(next);
  if(destination)params.set('next',destination);
  if(error)params.set('error',error);
  return '/account' + (params.size ? '?' + params.toString() : '');
}
