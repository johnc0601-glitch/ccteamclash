import 'server-only';
import {unstable_cache} from 'next/cache';
import {createHistoricalStatsReadClient} from '@/core/createHistoricalStatsReadClient';
import {HISTORICAL_STATS_CACHE_TAG} from '@/core/historicalStatsCacheTag';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import type {createClient} from '@/lib/supabase/server';
import type {PublicMatchday} from './MatchdayService';
import {buildBriefing, type ArchivedMatch, type MatchBriefing} from './MatchBriefingData';

const archive = unstable_cache(async ():Promise<ArchivedMatch[]>=>{
  const db=await createHistoricalStatsReadClient();
  const rows:ArchivedMatch[]=[];
  for(let from=0;;from+=1000){
    const {data,error}=await db.from('historical_team_matches').select('id,season_name,event_order,event_month,event_label,played_on,away_team_name,home_team_name,away_score,home_score').order('id').range(from,from+999);
    if(error) throw error;
    const page=(data??[]) as ArchivedMatch[];rows.push(...page);
    if(page.length<1000) return rows;
  }
},['matchday-briefing-archive-v1'],{revalidate:3600,tags:[HISTORICAL_STATS_CACHE_TAG]});

export async function loadMatchBriefing(db:Awaited<ReturnType<typeof createClient>>,matchday:PublicMatchday,seasonId:string,date:string,courseId:string):Promise<MatchBriefing|null>{
  try{
    const [results,history]=await Promise.all([new SupabaseStatisticsRepository(db).getPublishedChallengeResults(),archive()]);
    const teamIds=[matchday.awayTeam.id,matchday.homeTeam.id];
    const ids=results.filter(r=>r.seasonId===seasonId&&r.date<date&&(teamIds.includes(r.awayTeamId)||teamIds.includes(r.homeTeamId))).map(r=>r.challengeId);
    const courseByMatch=new Map<string,string>();
    for(let i=0;i<ids.length;i+=100){
      const {data,error}=await db.from('launch_schedule_matches').select('id,course_id').in('id',ids.slice(i,i+100));
      if(error) throw error;
      for(const row of data??[])if(row.course_id)courseByMatch.set(row.id,row.course_id);
    }
    return buildBriefing({awayId:teamIds[0],homeId:teamIds[1],awayName:matchday.awayTeam.name,homeName:matchday.homeTeam.name,seasonId,date,matchId:matchday.id,courseId,courseByMatch,results,archive:history});
  }catch(error){console.error('Match briefing data unavailable',{matchId:matchday.id,errorClass:error instanceof Error?error.name:'UnknownError'});return null;}
}
