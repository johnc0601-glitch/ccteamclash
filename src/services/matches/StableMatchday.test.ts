import assert from 'node:assert/strict';
import {test} from 'node:test';
import {usesStableMatchday,rosterPhase,stableStatus,STABLE_MATCHDAY_SEASON} from './StableMatchday';
const match={date:'2027-01-02',status:'Scheduled' as const};
test('only current-season Rounds 4 and 5 use new presentation',()=>{
  for(const number of [1,2,3,6])assert.equal(usesStableMatchday({seasonId:STABLE_MATCHDAY_SEASON,number}),false);
  for(const number of [4,5])assert.equal(usesStableMatchday({seasonId:STABLE_MATCHDAY_SEASON,number}),true);
  assert.equal(usesStableMatchday({seasonId:'past-season',number:4}),false);
  assert.equal(usesStableMatchday(undefined),false);
});
test('Friday noon only exposes totals; 3 PM switches to official rosters',()=>{
  assert.equal(rosterPhase(match,false,new Date('2027-01-01T16:59:59Z')),'season');
  assert.equal(rosterPhase(match,false,new Date('2027-01-01T17:00:00Z')),'review');
  assert.equal(rosterPhase(match,false,new Date('2027-01-01T19:59:59Z')),'review');
  assert.equal(rosterPhase(match,false,new Date('2027-01-01T20:00:00Z')),'locked');
  assert.equal(rosterPhase({...match,date:'2027-02-06'},false,new Date('2027-02-05T17:00:00Z')),'review');
});
test('postponement and cancellation never expose stale totals; published finals always frozen',()=>{
  const now=new Date('2027-01-04T20:00:00Z');
  assert.equal(rosterPhase({...match,status:'Postponed'},false,now),'postponed');
  assert.equal(rosterPhase({...match,status:'Rain Delay'},false,now),'postponed');
  assert.equal(rosterPhase({...match,status:'Cancelled'},false,now),'cancelled');
  assert.equal(rosterPhase({...match,date:null},false,now),'postponed');
  assert.equal(rosterPhase(match,true,now),'locked');
  assert.equal(rosterPhase({...match,status:'Completed'},false,now),'locked');
});
test('status prioritizes published results and never invents scores',()=>{
  assert.equal(stableStatus(match,false,false,new Date('2027-01-01T20:00:00Z')),'Scheduled');
  assert.equal(stableStatus(match,false,true,new Date('2027-01-02T15:00:00Z')),'Matchday');
  assert.equal(stableStatus(match,false,true,new Date('2027-01-02T23:00:00Z')),'Awaiting results');
  assert.equal(stableStatus(match,true,true,new Date('2027-01-02T23:00:00Z')),'Final');
});
