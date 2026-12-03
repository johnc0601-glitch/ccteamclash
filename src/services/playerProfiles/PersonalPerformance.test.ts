import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPersonalPerformance} from './PersonalPerformance';
import type {PublicPlayerView,PublicPlayerHistory} from '@/services/public/PublicPlayerService';
import type {PlayerStatistics} from '@/services/statistics';
const stat=(seasonId:string,wins:number,losses:number,ties:number):PlayerStatistics=>({playerId:'p',playerName:'P',seasonId,teamIds:[],matchesPlayed:2,finalsQualified:false,singlesRecord:{wins,losses:0,ties},doublesRecord:{wins:0,losses,ties:0},overallRecord:{wins,losses,ties},winPercentage:0,pointsEarned:0,currentStreak:'--'});
const view=(historical=true):PublicPlayerView=>({player:{id:'p'} as PublicPlayerView['player'],teamName:'Team',currentSeasonId:'s',currentSeasonName:'Season',currentStatistics:stat('s',2,1,1),careerStatistics:stat(historical?'historical':'career',10,5,2),history:[]});
const entry=(id:string,matchId:string,date:string,format:'Singles'|'Doubles',delta?:number,seasonId='s'):PublicPlayerHistory=>({id,challengeId:matchId,date,format,ciDelta:delta,seasonId,teamId:'a',opponentTeamId:'b',opponentTeamName:'Opponent',seasonName:'Season',outcome:'Win',isHome:true,opponentPlayerNames:['Opponent'],partnerPlayerNames:[]});
test('combines archived career totals with current results exactly once',()=>{
 const a=buildPersonalPerformance(view(),[]);
 assert.deepEqual(a.careerRecord,{wins:12,losses:6,ties:3});
 assert.equal(a.careerContests,21);
 assert.equal(a.seasonWinPercentage,62.5);
 assert.deepEqual(buildPersonalPerformance(view(false),[]).careerRecord,{wins:10,losses:5,ties:2});
});
test('sums only current season CI facts, deduplicates and groups same matchday',()=>{
 const h=[entry('b','m1','2026-10-03','Doubles',-2),entry('a','m1','2026-10-03','Singles',8),entry('c','m2','2026-11-07','Singles',0),entry('d','m2','2026-11-07','Doubles',3),entry('a','m1','2026-10-03','Singles',8),entry('old','old','2025-10-03','Singles',99,'old')];
 const a=buildPersonalPerformance(view(),h);
 assert.equal(a.ciComplete,true);assert.equal(a.ciMovement,9);assert.equal(a.ciSingles,8);assert.equal(a.ciDoubles,1);
 assert.deepEqual(a.movement.map(x=>[x.delta,x.runningDelta]),[[6,6],[3,9]]);
 assert.equal(a.recent.length,4);
});
test('missing rating facts are not zeros or invented history',()=>{
 const a=buildPersonalPerformance(view(),[entry('a','m1','2026-10-03','Singles',5),entry('b','m1','2026-10-03','Doubles'),entry('c','m2','2026-11-07','Singles',0)]);
 assert.equal(a.ciComplete,false);assert.equal(a.ciMovement,5);assert.equal(a.ciRatedContests,2);
 assert.deepEqual(a.movement.map(x=>[x.delta,x.runningDelta]),[[null,null],[0,null]]);
 assert.equal(buildPersonalPerformance(view(),[]).ciMovement,null);
});

test('matchday history retains every result, groups by match ID, and preserves unknown CI',()=>{
 const h=[entry('a','m1','2026-10-03','Singles',4),{...entry('b','m1','2026-10-03','Doubles'),outcome:'Loss' as const,partnerPlayerNames:['Partner']},...Array.from({length:8},(_,i)=>entry('x'+i,'m2','2026-11-07',i%2?'Doubles':'Singles',1))];
 const a=buildPersonalPerformance(view(),h);
 assert.equal(a.matchdays.length,2);assert.equal(a.matchdays[0].id,'m2');assert.equal(a.matchdays[0].results.length,8);assert.equal(a.matchdays[0].delta,8);
 assert.deepEqual(a.matchdays[1].record,{wins:1,losses:1,ties:0});assert.equal(a.matchdays[1].delta,null);assert.deepEqual(a.matchdays[1].results[1].partners,['Partner']);assert.equal(a.recent.length,8);
});
