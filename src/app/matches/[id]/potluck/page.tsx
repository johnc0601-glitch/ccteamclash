import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {readStandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {resolveMatchPublicReference} from '@/services/matches/MatchPublicIdentity';
import {accountSignInHref,potluckPath} from '@/domain/match-roster/PotluckLink';
import {StandalonePotluckGame} from './StandalonePotluckGame';
import styles from './PotluckGame.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Team Potluck',robots:{index:false,follow:false}};

function AccessNotice({message,matchHref='/matchday',account=false}:{message:string;matchHref?:string;account?:boolean}){
 return <main className={styles.page} data-cc-classic-only="true"><section className={styles.panel}><h1>Team Potluck</h1><p role="status">{message}</p>{account?<Link href="/account" className={styles.returnButton}>Open My Profile</Link>:null}<Link href={matchHref} className={styles.returnButton}>Back to Matchday</Link></section></main>;
}
export default async function PotluckPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const requested=potluckPath(id);
 if(!requested)return <AccessNotice message="That potluck link is invalid. Open Matchday to find the correct match."/>;
 let db:Awaited<ReturnType<typeof createClient>>;
 let resolved:Awaited<ReturnType<typeof resolveMatchPublicReference>>;
 let userId:string|undefined;
 try{
  db=await createClient();
  const [identity,auth]=await Promise.all([resolveMatchPublicReference(db as unknown as Parameters<typeof resolveMatchPublicReference>[0],id),db.auth.getUser()]);
  resolved=identity;userId=auth.data.user?.id;
 }catch{return <AccessNotice message="The potluck is temporarily unavailable. Please try again."/>;}
 if(!resolved)return <AccessNotice message="This match could not be found. The link may be invalid or the match may no longer be published."/>;
 const canonical=(resolved.publicSlug&&potluckPath(resolved.publicSlug))||potluckPath(resolved.matchId)||requested;
 const matchHref=canonical.replace(/\/potluck$/,'');
 // Redirect outside try/catch because framework redirects are control-flow exceptions.
 if(!userId)redirect(accountSignInHref(canonical));
 if(requested!==canonical)redirect(canonical);
 let data:Awaited<ReturnType<typeof readStandalonePotluck>>;
 try{
  data=await readStandalonePotluck(resolved.matchId,db);
  if(!data){
   const {data:profile,error}=await db.from('launch_profiles').select('status').eq('user_id',userId).maybeSingle();
   if(error)throw error;
   return <AccessNotice matchHref={matchHref} account message={profile?.status!=='Approved'
    ? 'Your league account is not approved yet. Open My Profile to review your registration or contact your captain.'
    : 'This potluck is not available to your account or this match. Only authorized home-team members, captains and commissioners can access an enabled inventory.'}/>;
  }
 }catch{return <AccessNotice matchHref={matchHref} message="The inventory is temporarily unavailable. Please try again."/>;}
 let canEmailTeam=false;
 if(data.canManage&&!data.readOnly){
  try{
   const {data:profile}=await db.from('launch_profiles').select('role,status,captain_team_id').eq('user_id',userId).maybeSingle();
   canEmailTeam=profile?.status==='Approved'&&['Captain','Commissioner'].includes(profile.role)&&profile.captain_team_id===data.homeTeamId;
  }catch{/* Do not block inventory if team email metadata is unavailable. */}
 }
 return <StandalonePotluckGame matchId={resolved.matchId} data={data} canEmailTeam={canEmailTeam}/>;
}
