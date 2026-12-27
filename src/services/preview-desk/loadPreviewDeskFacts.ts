import 'server-only';
import type {createClient} from '@/lib/supabase/server';
import {createHistoricalStatsReadClient} from '@/core/createHistoricalStatsReadClient';
import {readAllPages,readIdBatches} from '@/services/statistics/readAllPages';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import {buildLiveFacts,type FactsInput,type PlayerRow,type StoryRow,type MatchRow,type RoundRow,type MembershipRow,type HistoryRow,type PreviewRow} from './LivePreviewFacts';
import type {ArchivedMatch} from '@/services/matches/MatchBriefingData';

export async function loadPreviewDeskFacts(client:Awaited<ReturnType<typeof createClient>>){
 const db=client as any;
 const {data:season,error}=await db.from('launch_seasons').select('id,name,year').eq('active',true).eq('published',true).maybeSingle();
 if(error||!season)throw new Error('No active published season is available.');
 const archive=await createHistoricalStatsReadClient();
 const list=<T>(table:string,fields:string,order:string,filter?:(q:any)=>any)=>readAllPages<T>((from,to)=>{
  const q=db.from(table).select(fields);return (filter?filter(q):q).order(order).range(from,to);
 });
 const [schedules,rounds,teams,courses,players,memberships,results,historyTeams,historyPlayers,stories]=await Promise.all([
  list<{id:string}>('launch_schedules','id','id',q=>q.eq('season_id',season.id).eq('published',true)),
  list<RoundRow&{schedule_id:string}>('launch_rounds','id,number,schedule_id','id',q=>q.eq('season_id',season.id).eq('published',true)),
  list<{id:string;name:string}>('launch_teams','id,name','id'),
  list<{id:string;name:string}>('launch_courses','id,name','id'),
  list<PlayerRow>('launch_players','id,name,gender,active,clash_index,clash_index_provisional,pdga_rating,pdga_rating_effective_date','id'),
  list<MembershipRow>('launch_season_roster_memberships','player_id,team_id','id',q=>q.eq('season_id',season.id).eq('status','Active')),
  new SupabaseStatisticsRepository(client as unknown as ConstructorParameters<typeof SupabaseStatisticsRepository>[0]).getPublishedChallengeResults(),
  readAllPages<ArchivedMatch>((from,to)=>archive.from('historical_team_matches').select('id,season_name,event_order,event_month,event_label,played_on,away_team_name,home_team_name,away_score,home_score').order('id').range(from,to)),
  readAllPages<HistoryRow>((from,to)=>archive.from('historical_player_matchups').select('deduplication_key,season_id,season_name,player_id,opponent_team_id,match_format,outcome').order('deduplication_key').range(from,to)),
  list<StoryRow>('launch_stories','slug,category,round_id,body,image','slug',q=>q.eq('season_id',season.id).eq('status','published')),
 ]);
 const scheduleIds=new Set(schedules.map(s=>s.id)),publishedRounds=rounds.filter(r=>scheduleIds.has(r.schedule_id));
 const matches=publishedRounds.length?await readIdBatches(publishedRounds.map(r=>r.id),ids=>list<MatchRow>('launch_schedule_matches','id,round_id,public_slug,date,time,status,away_team_id,home_team_id,course_id','id',q=>q.eq('season_id',season.id).in('round_id',ids))):[];
 const previews=matches.length?await readIdBatches(matches.map(m=>m.id),ids=>list<PreviewRow>('launch_match_previews','match_id,excerpt','match_id',q=>q.in('match_id',ids))):[];
 const captured=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const input:FactsInput={captured,seasonId:season.id,season:season.year+'–'+String(season.year+1).slice(-2),year:season.year,rounds:publishedRounds,matches,teams,courses,players,memberships,results,archive:historyTeams,history:historyPlayers,stories,previews};
 return {...buildLiveFacts(input),staging:process.env.VERCEL_ENV!=='production'};
}
