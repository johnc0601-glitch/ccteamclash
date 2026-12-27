import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewState,reviewStage,reviewRole,sampleRoster,sampleCounts,reviewVisibleNames} from './MatchdayRosterReview';
test('unknown query values use safe public upcoming defaults',()=>{
  assert.equal(reviewStage('garbage'),'upcoming');assert.equal(reviewRole('admin'),'public');
});
test('attendance and official roster stages remain distinct',()=>{
  assert.equal(reviewState('upcoming').totalsVisible,false);
  assert.equal(reviewState('friday').captainOpen,true);
  assert.equal(reviewState('noon').personalOpen,false);
  assert.equal(reviewState('noon').frozen,false);
  for(const phase of ['locked','live','awaiting','final'] as const){
    assert.equal(reviewState(phase).frozen,true);assert.equal(reviewState(phase).captainOpen,false);
  }
  assert.equal(reviewState('postponed').totalsVisible,false);
  assert.equal(reviewState('unavailable').totalsVisible,false);
});
test('locked and completed show only frozen roster members, not private responses',()=>{
  for(const side of ['away','home'] as const){
    const players=sampleRoster(side),counts=sampleCounts(players);
    assert.equal(counts.yes,side==='away'?17:18);
    assert.equal(counts.women,2);assert.ok(counts.men<=16);
    assert.equal(counts.singles,counts.yes-1);assert.equal(counts.doubles,counts.yes-1);
    for(const stage of ['locked','live','awaiting','final'] as const){
      assert.equal(reviewVisibleNames(stage,players).length,counts.yes);
      assert.ok(reviewVisibleNames(stage,players).every(p=>p.response==='Yes'));
    }
  }
});
