import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {Match} from '@/domain/schedule/Match';
import {chooseDefaultRound, chooseDefaultStatsScope, type RoundSummary} from './StatsDeskDefaults';

const rounds: RoundSummary[] = [
  {id: 'r1', seasonId: 's1', number: 1, date: '2026-10-01'},
  {id: 'r2', seasonId: 's1', number: 2, date: '2026-11-01'},
  {id: 'r3', seasonId: 's1', number: 3, date: '2026-12-01'},
];

function match(id: string, roundId: string, status: Match['status']): Match {
  return {id, roundId, seasonId: 's1', homeTeamId: 'h', awayTeamId: 'a', courseId: null,
    date: null, time: null, status, notes: '', createdAt: '', updatedAt: ''};
}

describe('StatsDeskDefaults', () => {
  it('opens the latest round with completed match data', () => {
    const matches = [match('m1', 'r1', 'Completed'), match('m2', 'r2', 'Completed'), match('m3', 'r3', 'Scheduled')];
    assert.equal(chooseDefaultRound(rounds, matches)?.id, 'r2');
    assert.deepEqual(chooseDefaultStatsScope(rounds, matches), {kind: 'Round', eventId: 'r2'});
  });

  it('falls back to the latest round when the season has no completed match yet', () => {
    assert.equal(chooseDefaultRound(rounds, [match('m3', 'r3', 'Scheduled')])?.id, 'r3');
  });

  it('uses all-time only when no rounds exist', () => {
    assert.deepEqual(chooseDefaultStatsScope([], []), {kind: 'AllTime'});
  });
});
