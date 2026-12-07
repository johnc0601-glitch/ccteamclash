import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {clashCiDelta,clashDoublesCiDelta,legacyClashCiDelta} from './ClashRatingDelta';
import {doublesPairCi,doublesProbability,singlesProbability,legacyEloProbability,CLASH_MODEL_VERSION} from './ClashPrediction';
import {formatCiMovement,formatCiRating} from './ClashIndexSource';

describe('CI 2.0',()=>{
  it('uses zero minimum movement and signed fractional Elo adjustments',()=>{
    assert.equal(clashCiDelta(0,.01),-.16);
    assert.equal(clashCiDelta(1,.99),.16);
    assert.equal(clashCiDelta(0,0),0);
    assert.equal(clashCiDelta(1,.1),14.4);
    assert.equal(clashDoublesCiDelta(0,.01),-.06);
    assert.equal(clashCiDelta(0,.6)+clashCiDelta(1,.4),0);
  });
  it('uses the specified singles and doubles home bonuses and divisors',()=>{
    assert.ok(Math.abs(singlesProbability(900,900,'Home')-1/(1+10**(-15/95)))<1e-12);
    assert.equal(singlesProbability(900,900,'Neutral'),.5);
    assert.equal(doublesPairCi(1000,800),950);
    assert.ok(Math.abs(doublesProbability([900,900],[900,900],'Home')-1/(1+10**(-10/80)))<1e-12);
    assert.equal(doublesProbability([900,900],[900,900],'Neutral'),.5);
  });
  it('preserves symmetry for playoff results and leaves historical calculations available',()=>{
    assert.equal(clashDoublesCiDelta(.75,.5),1.5);
    assert.equal(clashDoublesCiDelta(.25,.5),-1.5);
    assert.equal(legacyClashCiDelta(0,.01),-2);
    assert.equal(legacyEloProbability(1000,900),1/1.1);
    assert.ok(CLASH_MODEL_VERSION.startsWith('2026-27-v2-'));
  });
  it('formats a headline rating without discarding fractional movement',()=>{
    assert.equal(formatCiRating(967.93),'968');
    assert.equal(formatCiMovement(-3.376),'−3.38');
    assert.equal(formatCiMovement(.0001),'+<0.01');
    assert.equal(formatCiMovement(0),'0');
  });
});
