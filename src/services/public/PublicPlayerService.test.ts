import assert from 'node:assert/strict';
import test from 'node:test';
import {SeasonService} from '@/domain/season/SeasonService';
import {PlayerService} from '@/services/PlayerService';
import {PublicPlayerService} from '@/services/public/PublicPlayerService';
import {TeamService} from '@/services/TeamService';
import {MockStatisticsRepository, StatisticsEngine} from '@/services/statistics';
import {MockPlayerRepository} from '@/test-fixtures/MockPlayerRepository';
import {MockSeasonRepository} from '@/test-fixtures/MockSeasonRepository';
import {MockTeamRepository} from '@/test-fixtures/MockTeamRepository';

function createService() {
  const teams = new TeamService(new MockTeamRepository());
  const players = new PlayerService(new MockPlayerRepository(), teams);
  const seasons = new SeasonService(new MockSeasonRepository());
  const statistics = new StatisticsEngine(new MockStatisticsRepository());
  return new PublicPlayerService(players, teams, seasons, statistics);
}

test('roster identity selection preserves historical career stats when historical teamId is blank', async () => {
  const service = createService();
  const views = await service.getForPlayerIdentities([
    {id: 'abel-jimenez', name: 'Abel Jimenez'},
  ]);

  assert.equal(views.length, 1);
  assert.equal(views[0].player.id, 'abel-jimenez');
  assert.equal(views[0].player.teamId, '');
  assert.equal(views[0].careerStatistics.seasonId, 'historical');
  assert.equal(views[0].careerStatistics.matchesPlayed, 7);
  assert.deepEqual(views[0].careerStatistics.overallRecord, {wins: 5, losses: 1, ties: 1});
});

test('roster identity selection retains normalized-name fallback for canonical id changes', async () => {
  const service = createService();
  const views = await service.getForPlayerIdentities([
    {id: 'current-roster-id-for-abel', name: '  Abel   Jimenez  '},
  ]);

  assert.equal(views.length, 1);
  assert.equal(views[0].player.id, 'abel-jimenez');
  assert.deepEqual(views[0].careerStatistics.overallRecord, {wins: 5, losses: 1, ties: 1});
});

test('lightweight roster summaries preserve historical record and canonical-name fallback', async () => {
  const service = createService();
  const summaries = await service.getRosterSummariesForPlayerIdentities([
    {id: 'current-roster-id-for-abel', name: '  Abel   Jimenez  '},
  ]);

  assert.deepEqual(summaries, [{
    id: 'abel-jimenez',
    name: 'Abel   Jimenez',
    gender: 'Male',
    record: '5-1-1',
    recordLabel: 'Career',
  }]);
});

test('lightweight roster summaries retain current roster players with no historical identity', async () => {
  const service = createService();
  const summaries = await service.getRosterSummariesForPlayerIdentities([
    {id: 'new-current-player', name: 'New Current Player'},
  ]);

  assert.deepEqual(summaries, [{
    id: 'new-current-player',
    name: 'New Current Player',
    gender: undefined,
    record: '0-0',
    recordLabel: 'Career',
  }]);
});

test('player search index stays compact while preserving searchable record data', async () => {
  const service = createService();
  const searchIndex = await service.getSearchIndex();
  const abel = searchIndex.find((player) => player.id === 'abel-jimenez');

  assert.ok(abel);
  assert.deepEqual(Object.keys(abel).sort(), [
    'gender',
    'id',
    'name',
    'pdgaNumber',
    'record',
    'recordLabel',
    'teamName',
  ]);
  assert.equal(abel.name, 'Abel Jimenez');
  assert.equal(abel.record, '5-1-1');
  assert.equal(abel.recordLabel, 'Career');
  assert.equal('history' in abel, false);
  assert.equal('careerStatistics' in abel, false);
  assert.equal('currentCiGain' in abel, false);
});
