import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHomeActions,type HomeActionInput} from './HomeActions';
const now=new Date('2026-12-02T18:00:00Z');
const base:NonNullable<HomeActionInput['preparation']>={matchId:'match/1',dateLabel:'Dec 5',opponent:'Riptide',attendanceOpen:true,potluckOpen:true,isHome:true,deadline:'2026-12-04T17:00:00Z',response:{status:'Unconfirmed',singlesAvailable:false,doublesAvailable:false,category:'',item:''}};
test('unconfirmed player gets attendance first, not potluck',()=>{
 const a=buildHomeActions({preparation:base,now});assert.deepEqual(a.map(x=>x.kind),['attendance']);assert.equal(a[0].href,'/matches/match%2F1/preparation');
});
test('playing home player can complete potluck after attendance closes',()=>{
 const p={...base,attendanceOpen:false,response:{...base.response,status:'Playing' as const,singlesAvailable:true}};
 assert.deepEqual(buildHomeActions({preparation:p,now}).map(a=>a.kind),['potluck']);
 assert.deepEqual(buildHomeActions({preparation:{...p,response:{...p.response,category:'none'}},now}),[]);
 assert.deepEqual(buildHomeActions({preparation:{...p,isHome:false},now}),[]);
});
test('No and deadline-passed unconfirmed never prompt for food or attendance',()=>{
 assert.deepEqual(buildHomeActions({preparation:{...base,response:{...base.response,status:'NotPlaying'}},now}),[]);
 assert.deepEqual(buildHomeActions({preparation:base,now:new Date('2026-12-04T17:00:00Z')}),[]);
});
test('legacy playing response with missing rounds or item yields applicable actions',()=>{
 const p={...base,response:{...base.response,status:'Playing' as const,category:'side' as const}};
 assert.deepEqual(buildHomeActions({preparation:p,now}).map(a=>a.kind),['rounds','potluck']);
 assert.deepEqual(buildHomeActions({preparation:{...p,potluckOpen:false,response:{...p.response,singlesAvailable:true}},now}),[]);
});
test('polls count only open unvoted ballots; announcements compare instants',()=>{
 const o={canVote:true,readThrough:'2026-12-02T16:00:00Z',announcements:[{createdAt:'2026-12-02T11:00:00-05:00'},{createdAt:'2026-12-02T17:00:00Z'}],polls:[{closed:false,closesAt:'2026-12-03T05:00:00Z',myChoice:null},{closed:false,closesAt:'2026-12-03T05:00:00Z',myChoice:1},{closed:true,closesAt:'2026-12-03T05:00:00Z',myChoice:null},{closed:false,closesAt:'2026-12-02T18:00:00Z',myChoice:null}]};
 assert.deepEqual(buildHomeActions({organization:o,now}).map(x=>[x.kind,x.count]),[['polls',1],['announcements',1]]);
 assert.deepEqual(buildHomeActions({organization:{...o,canVote:false},now}).map(a=>a.kind),['announcements']);
});
