import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {potluckSharePath} from '@/domain/match-roster/PotluckLink';
import {readStandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import {getPreparationContext,loadMatchAttendanceSummary,preparationEnabled} from '@/services/matches/MatchdayPreparationStore';
import {readOrganization,organizationEnabled} from '@/services/clubhouse/OrganizationStore';
import {getPlayerAttendanceLockAt} from '@/domain/match-roster/MatchRosterLock';
import {organizationTasks,preparationTasks,type HomeTeamActions} from '@/services/home/HomeTeamActions';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};
export async function GET(){
 if(process.env.NEXT_PUBLIC_APP_SURFACE!=='true')return NextResponse.json(null,{headers,status:404});
 try{
  const db=await createClient();
  const context=await getOwnClubhouseContext(db);
  if(!context||!context.playerId)return NextResponse.json(null,{headers});
  const {data:player,error:playerError}=await db.from('launch_players').select('active').eq('id',context.playerId).maybeSingle();
  if(playerError)throw playerError;
  if(!player?.active)return NextResponse.json(null,{headers});
  const organizationActive=organizationEnabled(context.teamId);
  const [scheduleResult,orgResult,readResult]=await Promise.allSettled([
    createServerScheduleService().then(s=>s.getTeamNextEvent(context.teamId)),
    organizationActive?readOrganization(db,context.seasonId,context.teamId):Promise.resolve(null),
    organizationActive?(db as any).from('launch_clubhouse_reads').select('last_read_at').eq('profile_id',context.profileId).eq('season_id',context.seasonId).eq('team_id',context.teamId).maybeSingle():Promise.resolve({data:null,error:null}),
  ]);
  const match=scheduleResult.status==='fulfilled'?scheduleResult.value??null:null;
  const organization=orgResult.status==='fulfilled'?orgResult.value:null;
  const read=readResult.status==='fulfilled'&&!readResult.value.error?readResult.value:null;
  const tasks=organizationTasks(organization,read?.data?.last_read_at??null);
  // A failed read cursor is not evidence of unread messages.
  const organizationActions=read?tasks:tasks.filter(t=>t.kind!=='announcement');
  let complete=scheduleResult.status==='fulfilled'&&(!organizationActive||Boolean(organization&&read));
  let attendance:HomeTeamActions['attendance']=null;
  let responseTasks:HomeTeamActions['actions']=[];
  let potluckHref: string|undefined;
  if(match){
    const [countsResult,ownResult,prepResult]=await Promise.allSettled([
      loadMatchAttendanceSummary(db,match.id),
      (db as any).from('launch_match_attendance').select('status').eq('match_id',match.id).eq('team_id',context.teamId).eq('player_id',context.playerId).maybeSingle(),
      preparationEnabled()&&Boolean(match.scheduledDate)&&match.lifecycle!=='Postponed'?getPreparationContext(match.id):Promise.resolve(null),
    ]);
    const counts=countsResult.status==='fulfilled'?countsResult.value?.teams.find(t=>t.teamId===context.teamId):null;
    const own=ownResult.status==='fulfilled'&&!ownResult.value.error?ownResult.value:null;
    if(counts&&own)attendance={yes:counts.yes,no:counts.no,unknown:counts.unknown,own:own.data?.status??null};
    const prep=prepResult.status==='fulfilled'?prepResult.value:null;
    // Show the menu even after a response is saved, but only to the verified hosting team.
    if(match.homeTeamId===context.teamId && prep?.menuAllowed && prep.raw.homeTeamId===context.teamId && prep.raw.menu!==null){
      potluckHref='/matches/'+encodeURIComponent(match.id)+'/preparation?menu=1#potluck-menu';
    }
    if(prep?.access&&prep.raw.personal&&prep.access.teamId===context.teamId&&prep.access.playerId===context.playerId){
      const deadline=match.scheduledDate?getPlayerAttendanceLockAt(match.scheduledDate)?.toISOString()??null:null;
      responseTasks=preparationTasks({matchId:match.id,response:prep.raw.personal,attendanceOpen:prep.access.attendanceOpen,potluckOpen:prep.access.potluckOpen,isHome:prep.access.isHome,deadline});
    }else if(preparationEnabled()&&match.scheduledDate&&match.lifecycle!=='Postponed'){
      complete=false;
    }
    if(match.homeTeamId===context.teamId){
      const potluck=await readStandalonePotluck(match.id,db).catch(()=>null);
      if(potluck){
        potluckHref=potluckSharePath(match.id,potluck.publicSlug);
        if(!potluck.readOnly&&potluck.personal?.status==='Playing'&&!potluck.personal.category&&!responseTasks.some(task=>task.kind==='potluck'))responseTasks.push({id:'potluck:'+match.id,kind:'potluck',title:'Choose a potluck contribution',detail:'Add items or select None. Amounts are optional.',href:potluckHref});
      }
    }
    if(countsResult.status==='rejected'||ownResult.status==='rejected'||!own||!counts||prepResult.status==='rejected')complete=false;
  }
  // Only return the authenticated member's own state and public fixture details.
  const data:HomeTeamActions={teamId:context.teamId,seasonId:context.seasonId,playerId:context.playerId,
    match:match?{id:match.id,href:match.href,date:match.date,time:match.time,course:match.course,home:match.home,away:match.away,homeTeamId:match.homeTeamId,awayTeamId:match.awayTeamId}:null,
    attendance,potluckHref,actions:[...responseTasks,...organizationActions],complete:complete&&preparationEnabled()&&organizationActive};
  return NextResponse.json(data,{headers});
 }catch{
  return NextResponse.json({error:'Team actions unavailable'},{headers,status:503});
 }
}

