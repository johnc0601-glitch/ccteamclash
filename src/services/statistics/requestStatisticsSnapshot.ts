import type {StatisticsRepository} from './StatisticsRepository';
import type {ChallengeResult} from './StatisticsTypes';

/** Create once per read-only request, never as a process/global cache.
 * Concurrent readers share a single load; a failed load can be retried. */
export function requestStatisticsSnapshot(repository:StatisticsRepository):StatisticsRepository{
 let pending:Promise<ChallengeResult[]>|undefined;
 return {getPublishedChallengeResults(){
  if(!pending)pending=repository.getPublishedChallengeResults().catch(error=>{pending=undefined;throw error;});
  return pending;
 }};
}
