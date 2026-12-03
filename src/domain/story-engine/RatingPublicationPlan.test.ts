import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {ContestRatingFact} from './ContestRatingFact';
import type {MatchRatingSnapshot} from './MatchRatingSnapshot';
import {buildRatingPublicationPlan} from './RatingPublicationPlan';

const snapshot: MatchRatingSnapshot = {
  matchId: 'm1', playerId: 'p1', teamId: 't1', playerName: 'Player', teamName: 'Team', side: 'Home', venue: 'Home',
  clashIndexBefore: 850, ciSourceBefore: 'GhostAverage', algorithmVersion: 'v1', capturedAt: '2026-08-22T12:00:00Z',
};

function fact(contestId: string, delta: number): ContestRatingFact {
  return {
    contestId, matchId: 'm1', playerId: 'p1', teamId: 't1', playerName: 'Player', teamName: 'Team', side: 'Home', venue: 'Home',
    clashIndexBefore: 850, format: 'Singles', outcome: 'W', opponentEffectiveCi: 900, winProbability: .4,
    actualPoints: 1, expectedPoints: .4, performanceVsExpected: .6, ciDelta: delta,
    algorithmVersion: 'v1', calculatedAt: '2026-08-22T13:00:00Z',
  };
}

describe('buildRatingPublicationPlan', () => {
  it('aggregates multiple same-Matchday deltas from one frozen starting CI', () => {
    const plan = buildRatingPublicationPlan({matchId: 'm1', snapshots: [snapshot], facts: [fact('c1', 7), fact('c2', 5)]});
    assert.deepEqual(plan.playerUpdates[0], {playerId: 'p1', clashIndexBefore: 850, totalDelta: 12, clashIndexAfter: 862});
  });

  it('rejects facts calculated from a moving in-match CI', () => {
    const invalid = {...fact('c2', 5), clashIndexBefore: 857};
    assert.throws(() => buildRatingPublicationPlan({matchId: 'm1', snapshots: [snapshot], facts: [fact('c1', 7), invalid]}), new RegExp('frozen match CI'));
  });

  it('rejects mixed model versions before persistence', () => {
    const invalid = {...fact('c1', 7), algorithmVersion: 'v2'};
    assert.throws(() => buildRatingPublicationPlan({matchId: 'm1', snapshots: [snapshot], facts: [invalid]}), new RegExp('mixed model versions'));
  });
});
