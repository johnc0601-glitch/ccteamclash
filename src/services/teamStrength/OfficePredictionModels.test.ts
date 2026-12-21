import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateRosterBasedMatchPrediction} from './MatchPrediction';
import {compareOfficePredictionModels, officeHomeBonuses} from './OfficePredictionModels';
import type {RosterStrengthResult} from './RosterStrength';
import {hasListedHomeCourse} from '@/components/teams/officeTeamDashboard';
import {TEAM_STRENGTH_LABELS, TEAM_STRENGTH_VERSION} from './TeamStrength';

function strength(baseStrength = 900, source: RosterStrengthResult['source'] = 'activeRoster'): RosterStrengthResult {
  return {
    version: TEAM_STRENGTH_VERSION, source, label: TEAM_STRENGTH_LABELS[source],
    baseStrength, topSixCi: baseStrength, nextSixCi: baseStrength, depthCi: baseStrength,
    confidence: 'Full', playerCount: 18, rosterPlayerCount: 18, measuredPlayerCount: 18,
    provisionalPlayerCount: 0, fallbackPlayerCount: 0, omittedPlayerCount: 0,
    femalePlayerCount: 2, malePlayerCount: 16, unknownGenderPlayerCount: 0,
    standardPlayerShortfall: 0, playerIds: [], playerClashIndexes: [],
  };
}

test('production model reproduces official calibrated score and probability', () => {
  const team = strength(920), opponent = strength(900);
  const official = calculateRosterBasedMatchPrediction({team, opponent, venue: 'Home'})!;
  const rows = compareOfficePredictionModels({teamId: 'kb', opponentId: 'ninjas', team, opponent, venue: 'Home'});
  assert.equal(rows[0].id, 'production');
  assert.equal(rows[0].teamMargin, official.expectedPointMargin);
  assert.equal(rows[0].teamWinChance, official.displayChanceOfVictory);
  assert.equal(rows[0].homeBonuses.singles, 8);
});

test('neutral course yields exactly matching forecasts and no home bonuses in every model', () => {
  const rows = compareOfficePredictionModels({teamId: 'kb', opponentId: 'wild-turkey', team: strength(920), opponent: strength(900), venue: 'Neutral'});
  for (const row of rows) {
    assert.deepEqual(row.homeBonuses, {singles: 0, doubles: 0});
    assert.equal(row.teamMargin, rows[0].teamMargin);
    assert.equal(row.teamWinChance, rows[0].teamWinChance);
  }
});

test('venue uses actual host and alternate models complement when switching perspective', () => {
  const team = strength(925), opponent = strength(910);
  const home = compareOfficePredictionModels({teamId: 'kb', opponentId: 'wild-turkey', team, opponent, venue: 'Home'});
  const away = compareOfficePredictionModels({teamId: 'wild-turkey', opponentId: 'kb', team: opponent, opponent: team, venue: 'Away'});
  for (let i = 0; i < home.length; i++) {
    assert.deepEqual(home[i].homeBonuses, away[i].homeBonuses);
    assert.ok(Math.abs(home[i].teamMargin! + away[i].teamMargin!) < 1e-10);
    assert.ok(Math.abs(home[i].teamWinChance! + away[i].teamWinChance! - 1) < 1e-10);
    assert.ok(Math.abs(home[i].teamExpectedPoints! + home[i].opponentExpectedPoints! - 36) < 1e-10);
  }
  assert.deepEqual(home.find((r) => r.id === 'conservative')?.homeBonuses, {singles: 19, doubles: 14});
  assert.ok(home.find((r) => r.id === 'moderate')!.teamMargin! > home.find((r) => r.id === 'conservative')!.teamMargin!);
});

test('Wild Turkey conservative bonus is lower than uniform research bonus', () => {
  const rows = compareOfficePredictionModels({teamId: 'wild-turkey', opponentId: 'kb', team: strength(), opponent: strength(), venue: 'Home'});
  assert.deepEqual(rows.find((r) => r.id === 'conservative')?.homeBonuses, {singles: 11, doubles: 6});
  assert.ok(rows.find((r) => r.id === 'conservative')!.teamMargin! < rows.find((r) => r.id === 'league')!.teamMargin!);
});

test('unknown host defaults to league research bonuses instead of inventing a team adjustment', () => {
  assert.deepEqual(officeHomeBonuses('conservative', 'new-team'), {bonuses: {singles: 15, doubles: 10}, fallbackToLeague: true});
});

test('mismatched stages, unresolved player ratings, and self matches cannot show forecast percentages', () => {
  const base = {teamId: 'kb', opponentId: 'ninjas', venue: 'Home' as const};
  const unavailable = compareOfficePredictionModels({...base, team: {...strength(), omittedPlayerCount: 1}, opponent: strength()});
  const mismatch = compareOfficePredictionModels({...base, team: strength(), opponent: strength(900, 'confirmedAvailableRoster')});
  for (const row of [...unavailable, ...mismatch]) {
    assert.equal(row.teamWinChance, null);
    assert.equal(row.teamExpectedPoints, null);
  }
  assert.deepEqual(compareOfficePredictionModels({...base, opponentId: 'kb', team: strength(), opponent: strength()}), []);
});

test('listed home course conflicts are detected without altering official venue', () => {
  assert.equal(hasListedHomeCourse({homeCourse: 'Castle Hayne Park'}, ' castle  hayne park '), true);
  assert.equal(hasListedHomeCourse({homeCourse: 'Castle Hayne Park'}, 'Joe Eakes Park'), false);
  assert.equal(hasListedHomeCourse(undefined, 'Castle Hayne Park'), false);
});
