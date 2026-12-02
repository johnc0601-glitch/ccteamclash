import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {assertCloseTo} from '@/shared/testing/assertions';
import {
  aggregatePlayerExpectation,
  aggregateTeamExpectation,
  buildStoryRankings,
  type StoryFact,
} from './StoryRankings';

const facts: StoryFact[] = [
  {id: 'c1:home', matchId: 'm1', eventId: 'r1', seasonId: 's1', format: 'Singles', subjectNames: ['Average Joe'], teamName: 'Home Team', opponentTeamName: 'Away Team', side: 'Home', winProbability: 0.18, ciDeficit: 105, ciDelta: 12, expectedPoints: 0.18, actualPoints: 1, won: true},
  {id: 'c1:away', matchId: 'm1', eventId: 'r1', seasonId: 's1', format: 'Singles', subjectNames: ['Phil'], teamName: 'Away Team', opponentTeamName: 'Home Team', side: 'Away', winProbability: 0.82, ciDeficit: -105, ciDelta: -12, expectedPoints: 0.82, actualPoints: 0, won: false},
  {id: 'c2:away', matchId: 'm2', eventId: 'r1', seasonId: 's1', format: 'Doubles', subjectNames: ['Jon', 'Sam'], teamName: 'Away Team', opponentTeamName: 'Third Team', side: 'Away', winProbability: 0.27, ciDeficit: 83, ciDelta: 8, expectedPoints: 0.27, actualPoints: 1, won: true},
  {id: 'c2:home', matchId: 'm2', eventId: 'r1', seasonId: 's1', format: 'Doubles', subjectNames: ['Pat', 'Lee'], teamName: 'Third Team', opponentTeamName: 'Away Team', side: 'Home', winProbability: 0.73, ciDeficit: -83, ciDelta: -8, expectedPoints: 0.73, actualPoints: 0, won: false},
];

describe('StoryRankings', () => {
  it('ranks every win by lowest pre-match probability', () => {
    const rankings = buildStoryRankings(facts);
    assert.deepEqual(rankings.upsetWins.map((fact) => fact.id), ['c1:home', 'c2:away']);
    assert.equal(rankings.singlesUpsets[0].id, 'c1:home');
    assert.equal(rankings.doublesUpsets[0].id, 'c2:away');
  });

  it('keeps road and home recognition independently rankable', () => {
    const rankings = buildStoryRankings(facts);
    assert.deepEqual(rankings.homeWins.map((fact) => fact.id), ['c1:home']);
    assert.deepEqual(rankings.roadWins.map((fact) => fact.id), ['c2:away']);
  });

  it('ranks largest CI deficit overcome and CI movement', () => {
    const rankings = buildStoryRankings(facts);
    assert.equal(rankings.ciGapsOvercome[0].id, 'c1:home');
    assert.equal(rankings.positiveCiChanges[0].id, 'c1:home');
    assert.equal(rankings.negativeCiChanges[0].id, 'c1:away');
  });

  it('does not duplicate a contest in Closest on Paper when both sides exist', () => {
    const rows = buildStoryRankings(facts).closestMatchups;
    assert.equal((rows).length, 2);
    assert.equal(new Set(rows.map((row) => row.id.replace(/:(home|away)$/i, ''))).size, 2);
  });

  it('treats favorite losses as losses only, never ties', () => {
    const tie: StoryFact = {...facts[1], id: 'c3:away', actualPoints: 0.5, expectedPoints: 0.7, winProbability: 0.7, won: false};
    const rows = buildStoryRankings([...facts, tie]).favoriteLosses;
    assert.equal(rows.some((row) => row.id === tie.id), false);
    assert.deepEqual(rows.map((row) => row.id), ['c1:away', 'c2:home']);
  });

  it('uses CI deficit as a stable tiebreaker for equal win probabilities', () => {
    const tied: StoryFact = {...facts[2], id: 'c4:away', ciDeficit: 90};
    const rows = buildStoryRankings([...facts, tied]).upsetWins.filter((row) => row.winProbability === 0.27);
    assert.deepEqual(rows.map((row) => row.id), ['c4:away', 'c2:away']);
  });

  it('aggregates player expected versus actual points without filtering names', () => {
    const rows = aggregatePlayerExpectation(facts);
    assertCloseTo(rows.find((row) => row.subjectName === 'Average Joe')?.performanceVsExpected, 0.82);
    assertCloseTo(rows.find((row) => row.subjectName === 'Jon')?.performanceVsExpected, 0.73);
    assertCloseTo(rows.find((row) => row.subjectName === 'Sam')?.performanceVsExpected, 0.73);
  });

  it('aggregates team expected versus actual points', () => {
    const rows = aggregateTeamExpectation(facts);
    const away = rows.find((row) => row.teamName === 'Away Team');
    assertCloseTo(away?.expectedPoints, 1.09);
    assert.equal(away?.actualPoints, 1);
  });
});
