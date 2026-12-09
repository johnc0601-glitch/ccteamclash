import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshot, validate } from './export.mjs';
const fixture = () => ({
  schema_version:1,
  seasons:[{id:'s'}], teams:[{id:'a'},{id:'b'}], players:[{id:'p'}], courses:[],
  schedule:[{id:'m',season_id:'s',home_team_id:'a',away_team_id:'b'}],
  results:[{match_id:'m'}], contests:[{id:'c',match_id:'m'}],
  contest_players:[{contest_id:'c',player_id:'p',side:'home',slot:1}],
  structural_points:[{match_id:'m'}], historical_matches:[{id:1,season_id:'s'}],
  history:[{deduplication_key:'h',historical_team_match_id:1,player_id:'p'}],
  ci_facts:[{contest_id:'c',player_id:'p'}],
  historical_ci_facts:[{matchup_deduplication_key:'h'}], season_ci:[], season_rollovers:[]
});
test('validates references and reports counts', () => {
  assert.equal(validate(fixture()).history,1);
});
test('revision remains unchanged when only generation time changes', () => {
  const first=buildSnapshot(fixture(),new Date('2026-01-01'));
  const second=buildSnapshot(fixture(),new Date('2026-01-02'));
  assert.equal(first.revision,second.revision);
  assert.notEqual(first.generated_at,second.generated_at);
});
test('rejects an unpublished result reference', () => {
  const data=fixture(); data.results=[];
  assert.throws(()=>validate(data),/contest match/);
});
test('rejects duplicate CI records', () => {
  const data=fixture(); data.ci_facts.push(data.ci_facts[0]);
  assert.throws(()=>validate(data),/Duplicate key/);
});
test('rejects an orphan historical player', () => {
  const data=fixture(); data.history[0].player_id='unknown';
  assert.throws(()=>validate(data),/historical player/);
});
test('rejects unexpected top-level datasets', () => {
  const data=fixture(); data.profiles=[];
  assert.throws(()=>validate(data),/Unexpected dataset schema/);
});
