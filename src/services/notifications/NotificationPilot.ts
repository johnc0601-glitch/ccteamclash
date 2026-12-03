import 'server-only';
import {leagueReleaseEnabled} from '@/domain/match-roster/LeagueReleasePolicy';

import {createClient} from '@/lib/supabase/server';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {isPreparationPilotTeam} from '@/domain/match-roster/PreparationPilot';
import {preparationEnabled} from '@/services/matches/MatchdayPreparationStore';

export async function getNotificationPilotAccount() {
  const release=leagueReleaseEnabled(process.env);
  if(process.env.NEXT_PUBLIC_APP_SURFACE!=='true'||!preparationEnabled()||(release?process.env.TEAM_CLASH_PUSH_LAUNCH!=='true':process.env.MATCHDAY_PUSH_PILOT!=='true'))return null;
  const db=await createClient();
  const context=await getOwnClubhouseContext(db);
  if(!context||(!release&&!isPreparationPilotTeam(context.teamId,process.env.MATCHDAY_PREPARATION_PILOT_TEAMS)))return null;
  const {data,error}=await (db as any).rpc('get_notification_pilot_access');
  if(error||data!==true)return null;
  return {db,profileId:context.profileId};
}
