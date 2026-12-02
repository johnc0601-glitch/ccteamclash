import 'server-only';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {SeasonAwareMatchRosterRepository} from '@/domain/match-roster/SeasonAwareMatchRosterRepository';
import {getPreparationAccess} from '@/domain/match-roster/PreparationServerPolicy';
import type {PreparationResponse,PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';
import type {PotluckContribution} from '@/domain/match-roster/PotluckMenu';

// Explicit opt-in, never enable in the production deployment.
export function preparationEnabled(){
  const connected=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
  const pilot=process.env.MATCHDAY_PREPARATION_PILOT_SUPABASE_URL?.replace(/\/$/,'');
  const production=process.env.MATCHDAY_PREPARATION_PRODUCTION_SUPABASE_URL?.replace(/\/$/,'');
  return process.env.MATCHDAY_PREPARATION_PILOT==='true' && process.env.VERCEL_ENV!=='production'
    && Boolean(connected&&pilot&&production&&connected===pilot&&pilot!==production);
}

export async function getPreparationContext(matchId:string){
  if(!preparationEnabled())return null;
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return null;
  const repository=new SeasonAwareMatchRosterRepository(client);
  const [actor,match]=await Promise.all([repository.getAttendanceActor(user.id,matchId),repository.getAttendanceMatch(matchId)]);
  const access=getPreparationAccess(actor,match,process.env.MATCHDAY_PREPARATION_PILOT_TEAMS);
  if(!access||!match||!actor)return null;
  return {user,client,access,match,actor};
}

export async function readPreparation(matchId:string){
  const context=await getPreparationContext(matchId);
  if(!context)return null;
  const {access,match,actor}=context;
  const admin=createAdminClient();
  const repository=new SeasonAwareMatchRosterRepository(admin);
  const [attendance,rounds,potluckResult]=await Promise.all([
    repository.getAttendance(matchId,access.playerId),
    repository.getRoundAvailability(matchId,[access.teamId]),
    (admin as any).from('launch_match_potluck').select('player_id,category,item').eq('match_id',matchId).eq('team_id',access.teamId).eq('player_id',access.playerId).maybeSingle(),
  ]);
  if(potluckResult.error)throw potluckResult.error;
  const status=attendance?.teamId===access.teamId?attendance.status:'Unconfirmed';
  const round=rounds.find(row=>row.playerId===access.playerId);
  const contribution=access.isHome&&status==='Playing'?potluckResult.data:null;
  const initial:PreparationResponse={
    status,singlesAvailable:status==='Playing'&&(round?.singlesAvailable??true),
    doublesAvailable:status==='Playing'&&(round?.doublesAvailable??true),
    category:contribution?.category??'',item:contribution?.item??'',
  };
  let menu=null;
  if(access.isHome){
    const [participants,rows,team]=await Promise.all([
      repository.getTeamAttendance(matchId,access.teamId),
      (admin as any).from('launch_match_potluck').select('player_id,category,item').eq('match_id',matchId).eq('team_id',access.teamId),
      admin.from('launch_teams').select('name').eq('id',access.teamId).single(),
    ]);
    if(rows.error||team.error)throw rows.error??team.error;
    const contributions:PotluckContribution[]=(rows.data??[]).map((row:{player_id:string;category:PotluckCategory;item:string})=>({playerId:row.player_id,category:row.category,item:row.item}));
    menu={participants,contributions,teamName:team.data.name,matchDate:match.date??'',canManage:actor.profileRole==='Commissioner'||(actor.profileRole==='Captain'&&actor.captainTeamId===access.teamId)};
  }
  return {initial,access,menu};
}
