'use server';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {isPreparationPilotTeam} from '@/domain/match-roster/PreparationPilot';
import {preparationEnabled} from '@/services/matches/MatchdayPreparationStore';

export async function saveNotificationPreferences(form:FormData){
  if(!preparationEnabled()||process.env.MATCHDAY_PUSH_PILOT!=='true')redirect('/account/notifications?error=Notifications%20are%20not%20enabled');
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/account');
  const context=await getOwnClubhouseContext(db);
  if(!context||!isPreparationPilotTeam(context.teamId,process.env.MATCHDAY_PREPARATION_PILOT_TEAMS))redirect('/account');
  const {data:profile}=await db.from('launch_profiles').select('id,status').eq('user_id',user.id).maybeSingle();
  if(profile?.status!=='Approved')redirect('/account');
  const {error}=await (db as any).from('launch_notification_preferences').upsert({
    profile_id:profile.id,match_reminders:false,roster_deadline:form.has('roster_deadline'),matchday_open:form.has('matchday_open'),
    results_ci:form.has('results_ci'),captain_announcements:form.has('captain_announcements'),league_stories:form.has('league_stories'),updated_at:new Date().toISOString(),
  },{onConflict:'profile_id'});
  redirect('/account/notifications?'+(error?'error=Preferences%20could%20not%20be%20saved':'notice=Preferences%20saved'));
}
