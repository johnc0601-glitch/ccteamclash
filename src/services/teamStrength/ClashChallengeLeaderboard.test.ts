import test from 'node:test';
import assert from 'node:assert/strict';
import {leaderboardLine,rankChallengePicks,type LeaderboardPick} from './ClashChallengeLeaderboard';

const names=new Map([['a','Alice'],['b','Bob'],['c','Casey'],['d','Dana']]);
const pick=(profileId:string,matchId:string,round:number,overrides:Partial<LeaderboardPick>={}):LeaderboardPick=>({
  profileId,matchId,round,choice:'low',line:5,homeScore:20,awayScore:10,...overrides,
});

test('season totals, round cells, shared ranks and viewer highlighting',()=>{
  const a=pick('a','m1',2);
  const rows=rankChallengePicks([
    a,a,pick('a','m2',3),pick('b','m2',3),pick('b','m3',3,{choice:'high',line:-5}),
    pick('c','m3',3,{choice:'high',line:5}),
    pick('d','m4',3,{homeScore:null,awayScore:null}),
  ],names,'b');
  assert.deepEqual(rows,[
    {name:'Alice',mine:false,rank:1,total:2,rounds:{2:1,3:1}},
    {name:'Bob',mine:true,rank:1,total:2,rounds:{3:2}},
    {name:'Casey',mine:false,rank:3,total:0,rounds:{3:0}},
  ]);
});

test('pushes score zero; pending picks and invalid lines stay private until settled',()=>{
  const pending=pick('b','m2',3,{homeScore:null,awayScore:null});
  assert.deepEqual(rankChallengePicks([pick('a','m1',2,{homeScore:15}),pending,pick('c','m3',3,{line:null})],names,null),[
    {name:'Alice',mine:false,rank:1,total:0,rounds:{2:0}},
  ]);
  assert.equal(rankChallengePicks([pending],names,null).length,0);
  assert.equal(rankChallengePicks([{...pending,homeScore:20,awayScore:10}],names,null)[0].total,1);
});

test('frozen spread accepts signed half points only',()=>{
  assert.equal(leaderboardLine('-4.5'),-4.5);
  for(const value of [null,0,4.2,37,'invalid'])assert.equal(leaderboardLine(value),null);
});
