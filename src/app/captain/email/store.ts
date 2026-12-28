import 'server-only';
import {createAdminClient} from '@/lib/supabase/admin';
import {createClient} from '@/lib/supabase/server';
import {isResendConfigured} from '@/lib/email/resend';
import {validMatchId,type TeamEmailContext} from '@/domain/captain/TeamEmail';

// These service-only RPCs are installed by the coordinated database release.
type EmailRpc = (name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>;
export async function emailRpc(name:string,args:Record<string,unknown>) {
 const admin=createAdminClient();
 const {data,error}=await (admin.rpc.bind(admin) as unknown as EmailRpc)(name,args);
 if(error)throw new Error('Team email service unavailable.');
 return data;
}
export async function readTeamEmailContext(matchId:string|null) {
 if(!validMatchId(matchId))return null;
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)return null;
 const ctx=await emailRpc('get_captain_team_email_context',{actor:user.id,target:matchId}) as TeamEmailContext|null;
 if(!ctx)return null;
 return {actor:user.id,ctx};
}
export function teamEmailSendingEnabled() {
 return process.env.VERCEL_ENV==='production'&&isResendConfigured();
}
