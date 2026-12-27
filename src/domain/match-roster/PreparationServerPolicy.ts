import type {AttendanceActor,AttendanceMatch} from './MatchAttendance';
import {isPlayerAttendanceOpen} from './MatchRosterLock';
import {isPreparationPilotTeam} from './PreparationPilot';
import {normalizePreparation,validatePreparation,type PreparationResponse} from './MatchdayPreparation';

export function getPreparationAccess(actor:AttendanceActor|undefined,match:AttendanceMatch|undefined,teams:string|undefined,now=new Date(),leagueWide=false){
  if(!actor||!match||actor.profileStatus!=='Approved'||!actor.playerActive||!actor.playerId||!actor.teamId||(!leagueWide&&!isPreparationPilotTeam(actor.teamId,teams))) return null;
  if(actor.teamId!==match.homeTeamId&&actor.teamId!==match.awayTeamId)return null;
  const isHome=actor.teamId===match.homeTeamId;
  const attendanceOpen=isPlayerAttendanceOpen(match,now);
  const potluckOpen=isHome&&Boolean(match.date)&&['Scheduled','Postponed','Rain Delay'].includes(match.status);
  return {playerId:actor.playerId,teamId:actor.teamId,profileId:actor.profileId,isHome,attendanceOpen,potluckOpen};
}

export function authorizePreparationSave(access:NonNullable<ReturnType<typeof getPreparationAccess>>,submitted:PreparationResponse,current:PreparationResponse){
  if(!access.attendanceOpen){
    if(!access.potluckOpen||current.status!=='Playing'||submitted.status!=='Playing')return {ok:false as const,message:'Attendance responses are closed.'};
    const response=normalizePreparation({...current,category:submitted.category,item:submitted.item,items:submitted.items},true);
    const error=validatePreparation({...response,singlesAvailable:true,doublesAvailable:true},true);
    return error?{ok:false as const,message:error}:{ok:true as const,response,menuOnly:true};
  }
  const response=normalizePreparation(submitted,access.isHome);
  const error=validatePreparation(response,access.isHome);
  return error?{ok:false as const,message:error}:{ok:true as const,response,menuOnly:false};
}
