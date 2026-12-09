import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, unlinkSync, writeFileSync, realpathSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const datasets = ['seasons','teams','schedule','results','contests','contest_players','structural_points','historical_matches','history','players','courses','ci_facts','historical_ci_facts','season_ci','season_rollovers'];
function key(row, fields) {
  const parts = fields.map(field => row[field]);
  if (parts.some(part => part === null || part === undefined || part === '')) throw new Error('Missing key: ' + fields.join(','));
  return JSON.stringify(parts);
}
function index(rows, fields) {
  const values = new Set();
  for (const row of rows) {
    const value = key(row, fields);
    if (values.has(value)) throw new Error('Duplicate key: ' + fields.join(','));
    values.add(value);
  }
  return values;
}
function requireReferences(rows, fields, target, label) {
  for (const row of rows) {
    if (!target.has(key(row, fields))) throw new Error('Missing reference: ' + label);
  }
}
export function validate(data) {
  if (!data || data.schema_version !== 1 || Object.keys(data).some(k => k !== 'schema_version' && !datasets.includes(k))) throw new Error('Unexpected dataset schema');
  for (const name of datasets) {
    if (!Array.isArray(data[name]) || data[name].some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error('Invalid dataset: ' + name);
  }
  if (!data.seasons.length || !data.teams.length) throw new Error('Missing seasons or teams');
  const seasons = index(data.seasons, ['id']);
  const teams = index(data.teams, ['id']);
  const players = index(data.players, ['id']);
  const schedule = index(data.schedule, ['id']);
  const results = index(data.results, ['match_id']);
  const contests = index(data.contests, ['id']);
  const historical = index(data.historical_matches, ['id']);
  const history = index(data.history, ['deduplication_key']);
  index(data.ci_facts, ['contest_id','player_id']);
  index(data.historical_ci_facts, ['matchup_deduplication_key']);
  index(data.contest_players, ['contest_id','side','slot']);
  requireReferences(data.schedule, ['season_id'], seasons, 'schedule season');
  requireReferences(data.schedule, ['home_team_id'], teams, 'schedule home team');
  requireReferences(data.schedule, ['away_team_id'], teams, 'schedule away team');
  requireReferences(data.results, ['match_id'], schedule, 'published match');
  requireReferences(data.contests, ['match_id'], results, 'contest match');
  requireReferences(data.contest_players, ['contest_id'], contests, 'contest participant');
  requireReferences(data.contest_players.filter(r => r.player_id != null), ['player_id'], players, 'current player');
  requireReferences(data.structural_points, ['match_id'], results, 'structural points');
  requireReferences(data.historical_matches, ['season_id'], seasons, 'historical match season');
  requireReferences(data.history, ['historical_team_match_id'], historical, 'historical match');
  requireReferences(data.history, ['player_id'], players, 'historical player');
  requireReferences(data.ci_facts, ['contest_id'], contests, 'CI contest');
  requireReferences(data.historical_ci_facts, ['matchup_deduplication_key'], history, 'historical CI');
  requireReferences(data.season_ci, ['season_id'], seasons, 'CI season');
  requireReferences(data.season_rollovers, ['season_id'], seasons, 'rollover season');
  return Object.fromEntries(datasets.map(name => [name, data[name].length]));
}
export function buildSnapshot(data, now = new Date()) {
  const counts = validate(data);
  const revision = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return { schema_version: 1, revision, generated_at: now.toISOString(), counts, data };
}
function exportDataset() {
  const outputArg = process.argv[2];
  if (!outputArg || !process.env.PGSERVICE) throw new Error('Usage: PGSERVICE=<read-only-service> node scripts/ai-stats/export.mjs /absolute/external/path/dataset.json');
  if (!isAbsolute(outputArg)) throw new Error('Output must be an absolute path outside the repository');
  const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  const output = resolve(outputArg);
  mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
  const parent = realpathSync(dirname(output));
  const rel = relative(root, parent);
  if (rel === '' || (!rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel))) throw new Error('Do not export data inside the repository');
  const sql = fileURLToPath(new URL('./public-dataset.sql', import.meta.url));
  const execution = spawnSync('psql', ['-X','-A','-t','-q','-w','-v','ON_ERROR_STOP=1','-c','BEGIN READ ONLY; SET LOCAL statement_timeout = 30000;','-f',sql,'-c','COMMIT'], {
    encoding: 'utf8', timeout: 45000, maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, PGCONNECT_TIMEOUT: '10' },
  });
  if (execution.error || execution.status !== 0) throw new Error('Read-only psql export failed; verify connection, permissions and query timeout');
  const snapshot = buildSnapshot(JSON.parse(execution.stdout.trim()));
  const temporary = output + '.tmp-' + process.pid;
  try {
    writeFileSync(temporary, JSON.stringify(snapshot) + '\n', { encoding:'utf8', mode:0o600, flag:'wx' });
    renameSync(temporary, output);
  } catch (error) {
    try { unlinkSync(temporary); } catch {}
    throw error;
  }
  process.stdout.write(JSON.stringify({ revision:snapshot.revision, counts:snapshot.counts }) + '\n');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { exportDataset(); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
