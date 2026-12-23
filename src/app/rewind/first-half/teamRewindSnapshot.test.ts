import {test} from 'node:test';
import assert from 'node:assert/strict';
import {darkKnightsSnapshot, summarizeTeam, signed} from './teamRewindSnapshot';

test('Dark Knights frozen results reconcile with the published first-half review', () => {
  const stats = summarizeTeam(darkKnightsSnapshot);
  assert.equal(stats.record, '3–0');
  assert.equal(stats.points, 66.5);
  assert.equal(stats.opponentPoints, 43);
  assert.equal(stats.pointShare.toFixed(1), '60.7');
  assert.equal(stats.averageParticipants, 20);
  assert.equal(stats.actual, 48.5);
  assert.equal(stats.expected.toFixed(1), '42.2');
  assert.equal(stats.aboveExpected, 6.3);
  assert.deepEqual(stats.formats.map(f=>f.pointShare.toFixed(1)), ['59.4', '63.0']);
  assert.equal(signed(darkKnightsSnapshot.netCi), '+93.9');
  assert.equal(signed(darkKnightsSnapshot.spotlight.gain), '+22.2');
});
