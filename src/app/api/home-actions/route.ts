import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import {getPreparationContext,preparationEnabled} from '@/services/matches/MatchdayPreparationStore';
import {organizationEnabled,readOrganization} from '@/services/clubhouse/OrganizationStore';
import {getPlayerAttendanceLockAt} from '@/domain/match-roster/MatchRosterLock';
import {buildHomeActions,type HomeActionInput} from '@/domain/home/HomeActions';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'}});
export async function GET(){
 if(process.env.NEXT_PUBLIC_APP_SURFACE!=='true')return json(null,404);
 try{
  const db=await createClient();
  const context=await getOwnClubhouseContext(db);
  if(!context?.playerId)return json(null,401);
  const enabledPreparation=preparationEnabled(),enabledOrganization=organizationEnabled(context.teamId),now=new Date();
  let incomplete=false;
  const [preparation,organization]=await Promise.all([
   (async():Promise<HomeActionInput['preparation']>=>{
    if(!enabledPreparation)return undefined;
    try{
     const schedule=await createServerScheduleService();
     const events=await schedule.getTeamEvents(context.teamId,now);
     const next=events.find(e=>e.bucket==='upcoming'&&e.lifecycle==='Scheduled'&&e.date!=='TBD');
     if(!next)return undefined;
     const prep=await getPreparationContext(next.id);
     if(!prep?.access||!prep.raw.personal||prep.access.teamId!==context.teamId||prep.access.playerId!==context.playerId){incomplete=true;return undefined;}
     if(prep.match.status!=='Scheduled'||!prep.match.date)return undefined;
     return {matchId:next.id,dateLabel:next.date,opponent:next.opponent,attendanceOpen:prep.access.attendanceOpen,potluckOpen:prep.access.potluckOpen,isHome:prep.access.isHome,response:prep.raw.personal,deadline:getPlayerAttendanceLockAt(prep.match.date)?.toISOString()??null};
    }catch{incomplete=true;return undefined;}
   })(),
   (async():Promise<HomeActionInput['organization']>=>{
    if(!enabledOrganization)return undefined;
    try{
     const [data,read]=await Promise.all([
      readOrganization(db,context.seasonId,context.teamId),
      (db as any).from('launch_clubhouse_reads').select('last_read_at').eq('profile_id',context.profileId).eq('season_id',context.seasonId).eq('team_id',context.teamId).maybeSingle(),
     ]);
     if(!data||read.error){incomplete=true;return undefined;}
     return {canVote:data.canVote,announcements:data.announcements,polls:data.polls,readThrough:read.data?.last_read_at??null};
    }catch{incomplete=true;return undefined;}
   })()
  ]);
  return json({playerId:context.playerId,teamId:context.teamId,seasonId:context.seasonId,enabled:enabledPreparation||enabledOrganization,incomplete,actions:buildHomeActions({preparation,organization,now})});
 }catch{return json(null,503);}
}
