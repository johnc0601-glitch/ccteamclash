import 'server-only';
import {unstable_cache} from 'next/cache';
import {createHistoricalStatsReadClient} from '@/core/createHistoricalStatsReadClient';
import {HISTORICAL_STATS_CACHE_TAG} from '@/core/historicalStatsCacheTag';
import {LIVE_LEAGUE_CACHE_SECONDS} from '@/core/liveLeagueCachePolicy';
import {createPublicClient} from '@/lib/supabase/public';
import {getSupabaseConfig} from '@/lib/supabase/config';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import {readAllPages} from '@/services/statistics/readAllPages';
import type {PublicMatchday} from './MatchdayService';
import {buildBriefing, type ArchivedMatch, type MatchBriefing} from './MatchBriefingData';

const archive = unstable_cache(async ():Promise<ArchivedMatch[]>=>{
  const db=await createHistoricalStatsReadClient();
  return readAllPages<ArchivedMatch>((from,to)=>db.from('historical_team_matches')
    .select('id,season_name,event_order,event_month,event_label,played_on,away_team_name,home_team_name,away_score,home_score')
    .order('id').range(from,to),1000);
},['matchday-briefing-archive-v1'],{revalidate:3600,tags:[HISTORICAL_STATS_CACHE_TAG]});

type BriefingKey = {
  awayId:string;homeId:string;awayName:string;homeName:string;
  seasonId:string;date:string;matchId:string;courseId:string;
  // Explicitly distinguish preview/staging and production live data.
  sourceUrl:string;
};

// Only published, anonymous/RLS-filtered league data enters this cache.
// Never pass the request's authenticated Supabase client or private roster state.
const cachedBriefing = unstable_cache(async (key:BriefingKey):Promise<MatchBriefing>=>{
  const db=createPublicClient();
  const teamIds=new Set([key.awayId,key.homeId]);
  const [fixtures,history]=await Promise.all([
    readAllPages((from,to)=>db.from('launch_schedule_matches')
      .select('id,course_id,home_team_id,away_team_id')
      .eq('season_id',key.seasonId).lt('date',key.date)
      .order('id').range(from,to)),
    archive(),
  ]);
  const relevant=fixtures.filter(row=>row.id!==key.matchId&&
    (teamIds.has(row.home_team_id??'')||teamIds.has(row.away_team_id??'')));
  const courseByMatch=new Map<string,string>();
  for(const row of relevant)if(row.course_id)courseByMatch.set(row.id,row.course_id);

  // Format totals still use the canonical published contest/participant data
  // (including ties and doubles deduplication); CI movements are not displayed.
  const results=await new SupabaseStatisticsRepository(db).getPublishedChallengeResults({
    matchIds:relevant.map(row=>row.id),includeRatingFacts:false,
  });
  return buildBriefing({...key,courseByMatch,results,archive:history});
},['public-matchday-briefing-v2'],{
  revalidate:LIVE_LEAGUE_CACHE_SECONDS,
  tags:['public:stats','public:schedule','public:teams','public:season',HISTORICAL_STATS_CACHE_TAG],
});

export async function loadMatchBriefing(matchday:PublicMatchday,seasonId:string,date:string,courseId:string):Promise<MatchBriefing|null>{
  try{
    return await cachedBriefing({
      awayId:matchday.awayTeam.id,homeId:matchday.homeTeam.id,
      awayName:matchday.awayTeam.name,homeName:matchday.homeTeam.name,
      seasonId,date,matchId:matchday.id,courseId,sourceUrl:getSupabaseConfig().url,
    });
  }catch(error){
    // Do not cache errors as valid empty briefings.
    console.error('Match briefing data unavailable',{matchId:matchday.id,errorClass:error instanceof Error?error.name:'UnknownError'});
    return null;
  }
}
