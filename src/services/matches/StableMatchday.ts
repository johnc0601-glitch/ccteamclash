import type {Round} from '@/domain/schedule/Round';
import type {Match} from '@/domain/schedule/Match';
import {getMatchRosterLockAt,getPlayerAttendanceLockAt} from '@/domain/match-roster/MatchRosterLock';
import {resultsFirst} from './MatchdayPresentation';

export const STABLE_MATCHDAY_SEASON='coastal-clash-2026-2027-7806a8e2-6755-4310-ad2b-7b2c761752c9';
export function usesStableMatchday(round:Pick<Round,'seasonId'|'number'>|undefined) {
  return round?.seasonId===STABLE_MATCHDAY_SEASON && (round.number===4||round.number===5);
}
export type RosterPhase='season'|'review'|'locked'|'postponed'|'cancelled';
export function rosterPhase(match:Pick<Match,'date'|'status'>,published:boolean,now=new Date()):RosterPhase {
  if(published||match.status==='Completed')return 'locked';
  if(match.status==='Cancelled')return 'cancelled';
  if(match.status==='Postponed'||match.status==='Rain Delay'||!match.date)return 'postponed';
  const lock=getMatchRosterLockAt(match.date),noon=getPlayerAttendanceLockAt(match.date);
  if(lock&&now>=lock)return 'locked';
  if(noon&&now>=noon)return 'review';
  return 'season';
}
export function stableStatus(match:Pick<Match,'date'|'status'>,published:boolean,live:boolean,now=new Date()){
  if(published)return 'Final';
  if(match.status==='Cancelled'||match.status==='Postponed'||match.status==='Rain Delay')return match.status;
  if(match.status==='Completed'||resultsFirst({...match,published},now))return 'Awaiting results';
  return live?'Matchday':'Scheduled';
}
