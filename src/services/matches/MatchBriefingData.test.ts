import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRecord,archivedMeetings,buildBriefing,recordText,scorePercentage,VERIFIED_PILOT,type ArchivedMatch} from './MatchBriefingData';
import type {ChallengeResult} from '@/services/statistics/StatisticsTypes';

const archive:ArchivedMatch[]=[
{id:1,season_name:'2024-2025',event_order:1,event_month:'January',event_label:'January',played_on:null,away_team_name:'Wild Turkey',home_team_name:"Hayneous OG's",away_score:'10.5',home_score:'25.5'},
{id:2,season_name:'2025-2026',event_order:2,event_month:'December',event_label:'December',played_on:null,away_team_name:"Hayneous OG’s",home_team_name:'Wild Turkey',away_score:'20.5',home_score:'16.5'},
{id:3,season_name:'2025-2026',event_order:3,event_month:'March',event_label:'March',played_on:null,away_team_name:'Wild Turkey',home_team_name:"Hayneous OG's",away_score:18,home_score:18},
];
test('archived results are oriented to this matchup and a tied meeting is not counted as a win',()=>{
  const m=archivedMeetings([...archive,archive[1]],'Wild Turkey',"Hayneous OG's");
  assert.equal(m.length,3);assert.deepEqual(m[1],{id:'2',label:'December · 2025–26',awayScore:16.5,homeScore:20.5,venue:'away'});
  assert.deepEqual(archiveRecord(m),{wins:0,losses:2,ties:1});
});
test('no recorded match or contest is different from 0 percent; half point ties count',()=>{
  assert.equal(recordText({wins:0,losses:0,ties:0}),'—');
  assert.equal(scorePercentage({wins:0,losses:0,ties:0}),null);
  assert.equal(scorePercentage({wins:0,losses:2,ties:0}),0);
  assert.equal(scorePercentage({wins:1,losses:1,ties:2}),50);
});
const result:ChallengeResult={id:'r1',seasonId:'coastal-2026-2027',challengeId:'r1',date:'2026-12-05',homeTeamId:'home',awayTeamId:'away',homeScore:20.5,awayScore:16.5,status:'Published',publishedAt:'2026-12-05T20:00:00Z',playerResults:[
{id:'a1',playerId:'a',playerName:'A',teamId:'away',format:'Doubles',outcome:'Tie',pointsEarned:1,contestId:'d1'},
{id:'a2',playerId:'b',playerName:'B',teamId:'away',format:'Doubles',outcome:'Tie',pointsEarned:1,contestId:'d1'},
{id:'h1',playerId:'c',playerName:'C',teamId:'home',format:'Doubles',outcome:'Tie',pointsEarned:1,contestId:'d1'},
{id:'h2',playerId:'d',playerName:'D',teamId:'home',format:'Doubles',outcome:'Tie',pointsEarned:1,contestId:'d1'},
]};
test('briefing excludes drafts, other seasons, later matches and the upcoming match; doubles counted once',()=>{
 const data=buildBriefing({awayId:'away',homeId:'home',awayName:'Wild Turkey',homeName:"Hayneous OG's",seasonId:result.seasonId,date:'2027-01-02',matchId:'pilot',courseId:'park',courseByMatch:new Map([['r1','park']]),results:[result,{...result,id:'draft',challengeId:'draft',status:'Draft'},{...result,id:'future',challengeId:'future',date:'2027-01-03'},{...result,id:'pilot',challengeId:'pilot'},{...result,id:'old',challengeId:'old',seasonId:'old'}],archive});
 assert.equal(data.away.matches,1);assert.equal(data.away.pointDifferential,-4);assert.equal(data.home.pointDifferential,4);assert.equal(data.away.doubles.ties,1);assert.equal(data.home.doubles.ties,1);assert.equal(data.home.venue.wins,1);assert.equal(data.away.roadOrHome.losses,1);
});
test('verified review snapshot has correctly oriented series and format sample sizes',()=>{
 assert.equal(VERIFIED_PILOT.archiveRecord.losses,2);assert.equal(VERIFIED_PILOT.away.pointsPercentage,33);assert.equal(scorePercentage(VERIFIED_PILOT.home.singles)?.toFixed(1),'39.6');assert.equal(scorePercentage(VERIFIED_PILOT.away.doubles)?.toFixed(1),'28.8');
});
