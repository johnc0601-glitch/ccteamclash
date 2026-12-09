// Gateway operations are restricted to the intended database for each environment.
// A preview accidentally inheriting production credentials must fail closed.
export function gatewayDatabaseAllowed(env:Record<string,string|undefined>):boolean{
  const expected=env.VERCEL_ENV==='production'
    ?'https://iwyssbrekhwkjnlagxzc.supabase.co'
    :'https://smnhoxujttckdvjsrhsz.supabase.co';
  return env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')===expected;
}
