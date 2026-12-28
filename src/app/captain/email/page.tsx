import Link from 'next/link';
import {validMatchId} from '@/domain/captain/TeamEmail';
import {readTeamEmailContext,teamEmailSendingEnabled} from './store';
import {TeamEmailComposer} from './TeamEmailComposer';
import styles from './TeamEmail.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Email team',robots:{index:false,follow:false}};

export default async function TeamEmailPage({searchParams}:{searchParams:Promise<{match?:string|string[]}>}) {
 const params=await searchParams, matchId=params.match??null;
 const auth=validMatchId(matchId)?await readTeamEmailContext(matchId).catch(()=>null):null;
 const ctx=auth?.ctx;
 const back=ctx?.potluckSlug?'/matches/'+ctx.potluckSlug+'/potluck':'/captain';
 return <main className={styles.page} data-cc-classic-only="true">
  <Link className={styles.back} href={back}>← {ctx?.potluckSlug?'Back to potluck':'Captain home'}</Link>
  <h1>Email team</h1>
  {ctx?<TeamEmailComposer teamName={ctx.teamName} seasonName={ctx.seasonName} recipientCount={ctx.recipients.length}
   rosterCount={ctx.rosterCount} coveredMembers={ctx.coveredMembers} replyTo={ctx.replyTo}
   matchId={matchId as string|null} matchDate={ctx.matchDate} hasPotluck={Boolean(ctx.potluckSlug)} canSend={teamEmailSendingEnabled()}/>
   :<section className={styles.panel}><p>Team email requires a signed-in, approved captain with a verified email and an active team. You can only email your own team. If a potluck is selected, it must be open for your team.</p><Link className={styles.back} href="/account">Open My Profile</Link></section>}
 </main>;
}
