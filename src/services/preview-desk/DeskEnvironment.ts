import 'server-only';
export function isDeskEnvironment(){
 const expected=process.env.VERCEL_ENV==='production'?'iwyssbrekhwkjnlagxzc':process.env.VERCEL_ENV==='preview'?'smnhoxujttckdvjsrhsz':null;
 try{return !!expected&&new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??'').hostname===expected+'.supabase.co';}catch{return false;}
}
