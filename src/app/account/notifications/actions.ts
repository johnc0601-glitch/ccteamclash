'use server';
import {redirect} from 'next/navigation';
import {getNotificationPilotAccount} from '@/services/notifications/NotificationPilot';

export async function saveNotificationPreferences(form:FormData){
  const account=await getNotificationPilotAccount();
  if(!account)redirect('/account/notifications?error=Notifications%20are%20not%20enabled');
  const {error}=await (account.db as any).from('launch_notification_preferences').upsert({
    profile_id:account.profileId,match_reminders:false,roster_deadline:form.has('roster_deadline'),matchday_open:form.has('matchday_open'),
    results_ci:form.has('results_ci'),captain_announcements:form.has('captain_announcements'),league_stories:form.has('league_stories'),updated_at:new Date().toISOString(),
  },{onConflict:'profile_id'});
  redirect('/account/notifications?'+(error?'error=Preferences%20could%20not%20be%20saved':'notice=Preferences%20saved'));
}
