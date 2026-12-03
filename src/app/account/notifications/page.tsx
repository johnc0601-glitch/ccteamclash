import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {getNotificationPilotAccount} from '@/services/notifications/NotificationPilot';
import {PushPermissionCard} from '@/components/notifications/PushPermissionCard';
import {AccountPageLayout,readAccountParam} from '../AccountPageLayout';
import {saveNotificationPreferences} from './actions';
import styles from '../Account.module.css';

const groups=[
 {title:'My Matchday',detail:'Reminders and official results for your team.',options:[
  ['roster_deadline','Attendance reminder','Friday at 9 AM Eastern if you still need to answer before noon.'],
  ['results_ci','Results & CI','When your team’s official results and rating updates are published.'],
 ]},
 {title:'Team updates',detail:'Optional updates from your own captain.',options:[
  ['captain_announcements','Announcements & polls','New captain announcements and team polls.'],
 ]},
 {title:'Additional alerts',detail:'Saved preferences for additional alerts when supported.',options:[
  ['matchday_open','Matchday opening','When your team’s Matchday opens.'],
  ['league_stories','League stories','New league stories.'],
 ]},
] as const;

export default async function NotificationsPage({searchParams}:{searchParams?:Promise<Record<string,string|string[]|undefined>>}){
  const params=searchParams?await searchParams:{};
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/account');
  const account=await getNotificationPilotAccount().catch(()=>null);
  const enabled=Boolean(account);
  const {data:profile}=await db.from('launch_profiles').select('id,status').eq('user_id',user.id).maybeSingle();
  if(profile?.status!=='Approved')redirect('/account');
  const preferences=enabled?await (db as any).from('launch_notification_preferences').select('roster_deadline,matchday_open,results_ci,captain_announcements,league_stories').eq('profile_id',profile.id).maybeSingle():null;
  const devices=enabled?await (db as any).from('launch_push_subscriptions').select('id',{count:'exact',head:true}).eq('profile_id',profile.id).eq('enabled',true):null;
  const disabled=!enabled||Boolean(preferences?.error);
  return <AccountPageLayout title="Notifications" description="Choose what Team Clash sends to your devices. Your preferences apply across your account." notice={readAccountParam(params.notice)} error={readAccountParam(params.error)} narrow>
    <Link href="/account">Back to Me</Link>
    <article className={styles.panel}><h2>Device alerts</h2>
      {enabled?<PushPermissionCard activeDeviceCount={devices?.error?null:devices?.count??null}/>:<p role="status">Push delivery is not available for your account yet. No alerts have been enabled here.</p>}
    </article>
    <article className={`${styles.panel} ${styles.notificationPanel}`}><h2>Alert preferences</h2>
      <p className={styles.muted}>Choose only the alerts you want. Saved preferences do not turn on notifications on a device; enable each device separately above.</p>
      {preferences?.error?<p role="alert">Preferences could not be loaded. No settings were changed.</p>:null}
      <form className={styles.form} action={saveNotificationPreferences}>
        {groups.map(group=><fieldset key={group.title} className={styles.notificationGroup} disabled={disabled}>
          <legend>{group.title}</legend>
          <p>{group.detail}</p>
          {group.options.map(([key,label,detail])=><label key={key} className={styles.notificationOption}>
            <span><strong>{label}</strong><small>{detail}</small></span>
            <input type="checkbox" role="switch" name={key} defaultChecked={preferences?.data?.[key]??(key==='roster_deadline')}/>
          </label>)}
        </fieldset>)}
        <button className={styles.primaryButton} disabled={disabled} type="submit">Save preferences</button>
      </form>
    </article>
  </AccountPageLayout>;
}
