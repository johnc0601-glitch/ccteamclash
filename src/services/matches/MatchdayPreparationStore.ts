import 'server-only';
import {requiresPrivatePreparation} from '@/domain/match-roster/PreparationFallbackPolicy';
import {leagueReleaseEnabled} from '@/domain/match-roster/LeagueReleasePolicy';

import {createClient} from '@/lib/supabase/server';
import {SeasonAwareMatchRosterRepository} from '@/domain/match-roster/SeasonAwareMatchRosterRepository';
import {getPreparationAccess} from '@/domain/match-roster/PreparationServerPolicy';
import {isPreparationPilotTeam} from '@/domain/match-roster/PreparationPilot';
import type {PreparationResponse,PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';
import type {PotluckItem} from '@/domain/match-roster/PotluckInventory';
import type {PotluckParticipant,PotluckContribution} from '@/domain/match-roster/PotluckMenu';

type MenuRow={playerId:string;playerName:string;category:PotluckCategory|null;item:string;items:PotluckItem[]};
type PreparationRpc={personal:PreparationResponse|null;teamId:string|null;homeTeamId:string;isHome:boolean;attendanceOpen:boolean;canManage:boolean;menu:MenuRow[]|null;needs?:string[];attendanceCounts?:Array<{teamId:string;yes:number;no:number;unknown:number}>};

// Both the isolated deployment and the database must explicitly enable the pilot.
export function preparationEnabled(){
  if(leagueReleaseEnabled(process.env))return true;
  const connected=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
  const pilot=process.env.MATCHDAY_PREPARATION_PILOT_SUPABASE_URL?.replace(/\/$/,'');
  const production=process.env.MATCHDAY_PREPARATION_PRODUCTION_SUPABASE_URL?.replace(/\/$/,'');
  return process.env.NEXT_PUBLIC_APP_SURFACE==='true'&&process.env.MATCHDAY_PREPARATION_PILOT==='true'&&process.env.VERCEL_ENV!=='production'
    && Boolean(connected&&pilot&&production&&connected===pilot&&pilot!==production);
}

export async function getPreparationContext(matchId:string){
  if(!preparationEnabled())return null;
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return null;
  const repository=new SeasonAwareMatchRosterRepository(client);
  const [actor,match,rpc]=await Promise.all([
    repository.getAttendanceActor(user.id,matchId),repository.getAttendanceMatch(matchId),
    (client as any).rpc('get_matchday_potluck_inventory',{target_match_id:matchId}),
  ]);
  if(rpc.error)throw rpc.error;
  const raw=rpc.data as PreparationRpc|null;
  if(!raw||!match||!actor)return null;
  const teams=process.env.MATCHDAY_PREPARATION_PILOT_TEAMS;
  const eligible=getPreparationAccess(actor,match,teams,new Date(),leagueReleaseEnabled(process.env));
  const access=eligible&&raw.personal&&eligible.teamId===raw.teamId
    ? {...eligible,attendanceOpen:raw.attendanceOpen}:null;
  const menuAllowed=raw.menu!==null&&(leagueReleaseEnabled(process.env)||isPreparationPilotTeam(raw.homeTeamId,teams));
  if(!access&&!menuAllowed)return null;
  return {user,client,access,match,actor,raw,menuAllowed};
}

export async function readPreparation(matchId:string){
  const context=await getPreparationContext(matchId);
  if(!context)return null;
  const {client,access,match,raw,menuAllowed}=context;
  let menu=null;
  if(menuAllowed&&raw.menu!==null){
    const {data:team,error}=await client.from('launch_teams').select('name').eq('id',raw.homeTeamId).single();
    if(error||!team)throw error??new Error('Hosting team unavailable');
    const participants:PotluckParticipant[]=raw.menu.map(row=>({playerId:row.playerId,playerName:row.playerName,status:'Playing'}));
    const contributions:PotluckContribution[]=raw.menu.flatMap<PotluckContribution>(row=>row.category==='none'?[{playerId:row.playerId,category:'none' as const,item:''}]:row.items.map(item=>({...item,playerId:row.playerId})));
    menu={participants,contributions,teamName:team.name,matchDate:match.date??'',canManage:raw.canManage,needs:raw.needs??[],homeAttending:raw.attendanceCounts?.find(t=>t.teamId===raw.homeTeamId)?.yes??participants.length,awayAttending:raw.attendanceCounts?.find(t=>t.teamId!==raw.homeTeamId)?.yes??0};
  }
  return {initial:access?raw.personal:null,access,menu};
}

export type MatchAttendanceSummary={privateAttendance:boolean;teams:Array<{teamId:string;yes:number;no:number;unknown:number}>};
export async function loadMatchAttendanceSummary(client:Awaited<ReturnType<typeof createClient>>,matchId:string):Promise<MatchAttendanceSummary|null>{
  const {data,error}=await (client as any).rpc('get_match_attendance_counts',{target_match_id:matchId});
  if(error){
    if(error.code==='PGRST202'||error.code==='42883')return null;
    throw error;
  }
  return data as MatchAttendanceSummary|null;
}

/** Use for legacy action entrypoints, including stale pages and direct submissions. */
export async function legacyAttendanceBlocked(client:Awaited<ReturnType<typeof createClient>>,matchId:string):Promise<boolean>{
 try{return requiresPrivatePreparation(await loadMatchAttendanceSummary(client,matchId),preparationEnabled());}
 catch{return true;}
}
