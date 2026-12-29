import assert from 'node:assert/strict';
import test from 'node:test';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/supabase/database';
import {StatisticsEngine} from '@/services/statistics/StatisticsEngine';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';

test('persistent singles and doubles contests map into canonical player history with earned CI movement', async () => {
  const repository = new SupabaseStatisticsRepository(fakeClient({
    launch_match_results: [{
      match_id: 'match-1', home_score: 5, away_score: 3, status: 'Published',
      published_at: '2026-07-20T12:00:00Z', reopened_at: null,
      created_at: '2026-07-20T11:00:00Z', updated_at: '2026-07-20T12:00:00Z',
    }],
    launch_schedule_matches: [{
      id: 'match-1', round_id: 'round-1', season_id: 'season-1', home_team_id: 'home', away_team_id: 'away',
      course_id: null, date: '2026-07-20', time: null, status: 'Scheduled', notes: '',
      created_at: '2026-07-01T00:00:00Z', updated_at: '2026-07-01T00:00:00Z',
    }],
    launch_result_contests: [
      contest('singles-1', 'Singles', 'W', 'L', 7, 4),
      contest('doubles-1', 'Doubles', 'T', 'T', null, null),
    ],
    launch_result_contest_players: [
      player('singles-1', 'home-1', 'Home', 1, 'Home One', 'home'),
      player('singles-1', 'away-1', 'Away', 1, 'Away One', 'away'),
      player('doubles-1', 'home-1', 'Home', 1, 'Home One', 'home'),
      player('doubles-1', 'home-2', 'Home', 2, 'Home Two', 'home'),
      player('doubles-1', 'away-1', 'Away', 1, 'Away One', 'away'),
      player('doubles-1', 'away-2', 'Away', 2, 'Away Two', 'away'),
    ],
    clash_contest_rating_facts: [
      {contest_id: 'singles-1', match_id: 'match-1', player_id: 'home-1', ci_delta: 6},
      {contest_id: 'singles-1', match_id: 'match-1', player_id: 'away-1', ci_delta: -6},
      {contest_id: 'doubles-1', match_id: 'match-1', player_id: 'home-1', ci_delta: 2},
      {contest_id: 'doubles-1', match_id: 'match-1', player_id: 'home-2', ci_delta: 2},
      {contest_id: 'doubles-1', match_id: 'match-1', player_id: 'away-1', ci_delta: -2},
      {contest_id: 'doubles-1', match_id: 'match-1', player_id: 'away-2', ci_delta: -2},
    ],
  },2));
  const history = await new StatisticsEngine(repository).getPlayerMatchHistory('home-1');
  assert.equal(history.length, 2);
  assert.deepEqual(history.find((row) => row.format === 'Singles'), {
    id: 'singles-1:Home:1', challengeId: 'match-1', seasonId: 'season-1', date: '2026-07-20',
    teamId: 'home', opponentTeamId: 'away', format: 'Singles', outcome: 'Win', isHome: true,
    opponentPlayerNames: ['Away One'], partnerPlayerNames: [], playerScore: 7, opponentScore: 4, ciDelta: 6,
  });
  assert.equal(history.find((row) => row.format === 'Doubles')?.ciDelta, 2);
  assert.deepEqual(history.find((row) => row.format === 'Doubles')?.partnerPlayerNames, ['Home Two']);
  assert.deepEqual(history.find((row) => row.format === 'Doubles')?.opponentPlayerNames, ['Away One', 'Away Two']);
});

type Rows = Record<string, Array<Record<string, unknown>>>;

function fakeClient(rows: Rows,cap=1000,onRead?:(table:string)=>void): SupabaseClient<Database> {
 return {from(table:string){
  onRead?.(table);
  let selected=[...(rows[table]??[])];
  const orders:string[]=[];
  const query={
   select(){return query;},
   eq(column:string,value:unknown){selected=selected.filter(row=>row[column]===value);return query;},
   in(column:string,values:unknown[]){selected=selected.filter(row=>values.includes(row[column]));return query;},
   order(column:string){orders.push(column);return query;},
   range(from:number,to:number){
    const sorted=selected.sort((a,b)=>{for(const key of orders){const av=a[key],bv=b[key];const c=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv));if(c)return c;}return 0;});
    return Promise.resolve({data:sorted.slice(from,Math.min(to+1,from+cap)),error:null});
   }
  };
  return query;
 }} as unknown as SupabaseClient<Database>;
}

function contest(id: string, format: string, homeOutcome: string, awayOutcome: string, homeScore: number | null, awayScore: number | null) {
  return {id, match_id: 'match-1', format, position: 1, home_outcome: homeOutcome, away_outcome: awayOutcome,
    home_score: homeScore, away_score: awayScore, created_at: '', updated_at: ''};
}

function player(contestId: string, playerId: string, side: string, slot: number, playerName: string, teamId: string) {
  return {contest_id: contestId, player_id: playerId, player_name: playerName, team_id: teamId,
    team_name: teamId, side, slot, created_at: '', updated_at: ''};
}

// 65 matches exercise URL batching; a tiny server limit forces pagination
// of every result relation including rating facts and contest participants.
test('all published results survive server row caps and ID batching',async()=>{
 const rows:Rows={launch_match_results:[],launch_schedule_matches:[],launch_result_contests:[],launch_result_contest_players:[],clash_contest_rating_facts:[]};
 for(let i=0;i<65;i++){
  const id='match-'+String(i).padStart(3,'0'),cid=id+'-singles';
  rows.launch_match_results.push({match_id:id,home_score:1,away_score:0,status:'Published',published_at:'2026-11-07T20:00Z'});
  rows.launch_schedule_matches.push({id,season_id:'s',date:'2026-11-07',home_team_id:'home',away_team_id:'away'});
  rows.launch_result_contests.push({...contest(cid,'Singles','W','L',7,4),match_id:id});
  rows.launch_result_contest_players.push(player(cid,'home-1','Home',1,'Home One','home'),player(cid,'away-1','Away',1,'Away One','away'));
  rows.clash_contest_rating_facts.push({contest_id:cid,match_id:id,player_id:'home-1',ci_delta:1});
 }
 rows.launch_match_results.push({match_id:'draft',status:'Draft'});
 const engine=new StatisticsEngine(new SupabaseStatisticsRepository(fakeClient(rows,7)));
 const snapshot=await engine.getPlayerSeasonStatisticsSnapshot(['home-1','away-1'],'s');
 assert.equal(snapshot.statistics[0].overallRecord.wins,65);
 assert.equal(snapshot.statistics[1].overallRecord.losses,65);
 assert.equal(snapshot.ciMovements.get('home-1')?.ciGain,65);
 assert.equal(snapshot.ciMovements.get('away-1'),undefined);
});


test('briefing reads only requested published matches, preserving format facts and avoiding CI queries',async()=>{
 const rows:Rows={launch_match_results:[],launch_schedule_matches:[],launch_result_contests:[],launch_result_contest_players:[],clash_contest_rating_facts:[]};
 for(const id of ['match-1','match-2','draft']){
  rows.launch_match_results.push({match_id:id,home_score:1,away_score:1,status:id==='draft'?'Draft':'Published',published_at:'2026-11-07T20:00Z'});
  rows.launch_schedule_matches.push({id,season_id:'s',date:'2026-11-07',home_team_id:'home',away_team_id:'away'});
  rows.launch_result_contests.push({...contest(id+'-d','Doubles','T','T',null,null),match_id:id});
  rows.launch_result_contest_players.push(player(id+'-d','home-1','Home',1,'Home One','home'),player(id+'-d','away-1','Away',1,'Away One','away'));
  rows.clash_contest_rating_facts.push({contest_id:id+'-d',match_id:id,player_id:'home-1',ci_delta:3});
 }
 const reads:string[]=[];
 const repository=new SupabaseStatisticsRepository(fakeClient(rows,1,table=>reads.push(table)));
 const scoped=await repository.getPublishedChallengeResults({matchIds:['match-1','match-1','draft'],includeRatingFacts:false});
 assert.equal(scoped.length,1);
 assert.equal(scoped[0].challengeId,'match-1');
 assert.equal(scoped[0].playerResults.length,2);
 assert.ok(scoped[0].playerResults.every(p=>p.outcome==='Tie'&&p.format==='Doubles'&&p.ciDelta===undefined));
 assert.ok(!reads.includes('clash_contest_rating_facts'));
 reads.length=0;
 assert.deepEqual(await repository.getPublishedChallengeResults({matchIds:[],includeRatingFacts:false}),[]);
 assert.deepEqual(reads,[]);
 const full=await repository.getPublishedChallengeResults();
 assert.deepEqual(full.map(r=>r.challengeId),['match-1','match-2']);
 assert.equal(full[0].playerResults.find(p=>p.playerId==='home-1')?.ciDelta,3);
});
