import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {isPreparationPilotTeam} from '@/domain/match-roster/PreparationPilot';
import {preparationEnabled} from '@/services/matches/MatchdayPreparationStore';
import {PushPermissionCard} from '@/components/notifications/PushPermissionCard';
import {AccountPageLayout,readAccountParam} from '../AccountPageLayout';
import {saveNotificationPreferences} from './actions';
import styles from '../Account.module.css';

const options=[
  ['roster_deadline','Friday attendance reminder','A reminder to answer before Friday noon.'],
  ['matchday_open','Matchday','When your team’s Matchday is current.'],
  ['results_ci','Results & CI','Official results and rating updates.'],
  ['captain_announcements','Captain announcements','Important team announcements.'],
  ['league_stories','League stories','New league stories.'],
] as const;

export default async function NotificationsPage({searchParams}:{searchParams?:Promise<Record<string,string|string[]|undefined>>}){
  const params=searchParams?await searchParams:{};
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/account');
  const context=await getOwnClubhouseContext(db).catch(()=>null);
  const enabled=preparationEnabled()&&process.env.MATCHDAY_PUSH_PILOT==='true'&&!!context&&isPreparationPilotTeam(context.teamId,process.env.MATCHDAY_PREPARATION_PILOT_TEAMS);
  const {data:profile}=await db.from('launch_profiles').select('id,status').eq('user_id',user.id).maybeSingle();
  if(profile?.status!=='Approved')redirect('/account');
  const preferences=enabled?await (db as any).from('launch_notification_preferences').select('roster_deadline,matchday_open,results_ci,captain_announcements,league_stories').eq('profile_id',profile.id).maybeSingle():null;
  return <AccountPageLayout title="Notifications" description="Choose the Team Clash alerts you want to receive." notice={readAccountParam(params.notice)} error={readAccountParam(params.error)} narrow>
    <Link href="/account">Back to Me</Link>
    <article className={styles.panel}><h2>Device alerts</h2>
      {enabled?<PushPermissionCard activeDeviceCount={0}/>:<p>Push alerts are not enabled for this environment or team yet.</p>}
    </article>
    <article className={styles.panel}><h2>Alert preferences</h2>
      <p className={styles.muted}>Reminder scheduling and delivery are subject to pilot verification.</p>
      {preferences?.error?<p role="alert">Preferences could not be loaded. No settings were changed.</p>:null}
      <form className={styles.form} action={saveNotificationPreferences}>
        {options.map(([key,label,detail])=><label key={key} style={{display:'flex',alignItems:'center',gap:12,textTransform:'none'}}>
          <input style={{width:'auto',minHeight:'auto'}} type="checkbox" name={key} defaultChecked={preferences?.data?.[key]??(key!=='league_stories')} disabled={!enabled||!!preferences?.error}/>
          <span><strong>{label}</strong><small style={{display:'block'}}>{detail}</small></span>
        </label>)}
        <button className={styles.primaryButton} disabled={!enabled||!!preferences?.error} type="submit">Save preferences</button>
      </form>
    </article>
  </AccountPageLayout>;
}
