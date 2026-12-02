/** Explicit release opt-in; the configured target must match the database in use. */
export function leagueReleaseEnabled(env:Record<string,string|undefined>):boolean{
 const connected=env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,'');
 const target=env.TEAM_CLASH_APP_LAUNCH_SUPABASE_URL?.trim().replace(/\/$/,'');
 return env.TEAM_CLASH_APP_LAUNCH==='true'&&Boolean(connected&&target&&connected===target);
}
