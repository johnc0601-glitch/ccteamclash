'use client';

import {
  compareOfficePredictionModels,
  OFFICE_MODEL_LABELS,
  OFFICE_MODEL_RESEARCH_VERSION,
  type OfficePredictionModelResult,
} from '@/services/teamStrength/OfficePredictionModels';
import type {RosterStrengthResult} from '@/services/teamStrength/RosterStrength';
import type {TeamVenue} from '@/services/teamStrength/TeamStrength';
import {hasListedHomeCourse, type OfficeTeamCommandCenterData} from './officeTeamDashboard';
import styles from './OfficeTeamCommandCenter.module.css';

export function OfficeModelComparison({teamA, teamB, teamAStrength, teamBStrength, venue, matchId, venueOverride}: {
  teamA: {id: string; name: string};
  teamB: {id: string; name: string};
  teamAStrength: RosterStrengthResult;
  teamBStrength: RosterStrengthResult;
  venue: TeamVenue;
  matchId: string;
  venueOverride: boolean;
}) {
  const rows = compareOfficePredictionModels({
    teamId: teamA.id, opponentId: teamB.id, team: teamAStrength, opponent: teamBStrength, venue,
  });
  const baseline = rows.find((row) => row.id === 'production');
  const baselineMargin = baseline?.teamMargin ?? null;
  const host = venue === 'Neutral' ? null : venue === 'Home' ? teamA.name : teamB.name;
  return (
    <section className={styles.modelLabPanel} aria-label="Prediction model comparison">
      <div className={styles.modelLabHeading}>
        <div>
          <h3>Compare prediction models</h3>
          <p>{teamAStrength.label} · {host ? host + ' home course' : 'Neutral venue'}</p>
        </div>
        <button className={styles.modelLabButton} type="button" onClick={() => exportForecast({
          rows, teamA, teamB, teamAStrength, teamBStrength, venue, matchId, venueOverride,
        })}>Export forecast</button>
      </div>
      <div className={styles.modelTableScroll} tabIndex={0} aria-label="Model comparison table">
        <table className={styles.modelTable}>
          <thead><tr>
            <th scope="col">Model</th>
            <th scope="col">Home CI<br /><small>Singles / doubles</small></th>
            <th scope="col">Projected score<br /><small>{teamA.name} / {teamB.name}</small></th>
            <th scope="col">{teamB.name}<br /><small>Win chance</small></th>
            <th scope="col">Margin change<br /><small>Toward {teamB.name}</small></th>
          </tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.id} className={row.id === 'production' ? styles.productionModel : row.id === 'conservative' ? styles.conservativeModel : undefined}>
              <th scope="row">
                {row.label}
                {row.id === 'production' ? <small>{venueOverride ? 'Production formula · scenario' : 'Official baseline'}</small> : row.id === 'conservative' ? <small>Shadow candidate</small> : null}
                {row.fallbackToLeague ? <small>League fallback</small> : null}
              </th>
              <td>{host ? '+' + formatBonus(row.homeBonuses.singles) + ' / +' + formatBonus(row.homeBonuses.doubles) : 'None'}</td>
              <td>{score(row)}</td>
              <td>{row.teamWinChance == null ? '—' : percent(1 - row.teamWinChance)}</td>
              <td>{row.teamMargin == null || baselineMargin == null ? '—' : signed(baselineMargin - row.teamMargin)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className={styles.modelLabNote}>All models use the same selected player pool, roster strength and win-probability calibration. The experimental format bonuses are applied to the two equal 18-point halves, not to individual player pairings. Scores are calibrated projections of 36 competitive points; automatic points and penalties are not included. A neutral course applies no bonus. No public predictions or spreads are changed.</p>
      <details className={styles.modelResearch}>
        <summary>Research and backtesting</summary>
        <p>Dec. 20, 2026 · 53 team matches, 43 true home matches and 1,252 rated contests. The contest-level backtest used historical pre-match CI and whole-match holdouts; it is not a validation of the roster-stage approximations above.</p>
        <div className={styles.modelTableScroll} tabIndex={0} aria-label="Research backtest results">
          <table className={styles.modelTable}>
            <thead><tr><th scope="col">Contest-level model</th><th scope="col">Rolling error (28 home matches)</th><th scope="col">This season (8 home matches)</th></tr></thead>
            <tbody>
              <tr><th scope="row">No home advantage</th><td>2.83 pts</td><td>3.93 pts</td></tr>
              <tr><th scope="row">Uniform +15 / +10</th><td>2.50 pts</td><td>2.93 pts</td></tr>
              <tr><th scope="row">Conservative team adjustments</th><td>2.54 pts</td><td>2.81 pts</td></tr>
              <tr><th scope="row">Moderate team adjustments</th><td>2.64 pts</td><td>2.65 pts</td></tr>
            </tbody>
          </table>
        </div>
        <p>Average absolute error in normalized competitive points; lower is better. The current public roster forecast uses +8 CI, not the uniform +15/+10 contest model. Model coefficients are frozen for the shadow experiment.</p>
      </details>
    </section>
  );
}

export function UpcomingModelForecasts({data, onSelect}: {data: OfficeTeamCommandCenterData; onSelect: (id: string) => void}) {
  if (!data.scheduledMatches.length) return null;
  const models = ['production', 'league', 'conservative', 'moderate'] as const;
  const teams = new Map(data.teams.map((team) => [team.id, team]));
  return (
    <section className={styles.modelLabPanel} aria-label="Upcoming matchup model forecasts">
      <div className={styles.modelLabHeading}><div><h3>Upcoming matchups</h3><p>Full-roster estimates · projected home margin and home win chance</p></div></div>
      <div className={styles.modelTableScroll} tabIndex={0} aria-label="Upcoming forecast table">
        <table className={styles.modelTable}>
          <thead><tr><th scope="col">Matchup</th>{models.map((id) => <th scope="col" key={id}>{OFFICE_MODEL_LABELS[id]}</th>)}</tr></thead>
          <tbody>{data.scheduledMatches.map((match) => {
            const home = teams.get(match.homeTeamId);
            const away = teams.get(match.awayTeamId);
            const predictions = home?.activeStrength && away?.activeStrength ? compareOfficePredictionModels({
              teamId: home.id, opponentId: away.id, team: home.activeStrength, opponent: away.activeStrength,
              venue: match.homeAdvantageApplies ? 'Home' : 'Neutral',
            }) : [];
            return (
              <tr key={match.id}>
                <th scope="row"><button type="button" className={styles.modelMatchLink} onClick={() => onSelect(match.id)}>{match.awayTeamName} at {match.homeTeamName}<small>{match.date} · {match.homeAdvantageApplies ? 'Home course' : hasListedHomeCourse(home, match.course) ? 'Neutral · listed home course' : 'Neutral'}</small></button></th>
                {models.map((id) => {
                  const prediction = predictions.find((row) => row.id === id);
                  return <td key={id}>{prediction?.teamMargin == null ? '—' : <><strong>{signed(prediction.teamMargin)}</strong><small>{percent(prediction.teamWinChance!)}</small></>}</td>;
                })}
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </section>
  );
}

function formatBonus(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
function percent(value: number) {
  return (value * 100).toFixed(1) + '%';
}
function signed(value: number) {
  const n = Math.abs(value) < 0.05 ? 0 : value;
  return (n > 0 ? '+' : '') + n.toFixed(1);
}
function score(row: OfficePredictionModelResult) {
  return row.teamExpectedPoints == null || row.opponentExpectedPoints == null
    ? '—' : row.teamExpectedPoints.toFixed(1) + ' – ' + row.opponentExpectedPoints.toFixed(1);
}

// A point-in-time download for the commissioner. It is deliberately not a
// server snapshot or an automatic roster-lock capture.
function exportForecast({rows, teamA, teamB, teamAStrength, teamBStrength, venue, matchId, venueOverride}: {
  rows: OfficePredictionModelResult[];
  teamA: {id: string; name: string};
  teamB: {id: string; name: string};
  teamAStrength: RosterStrengthResult;
  teamBStrength: RosterStrengthResult;
  venue: TeamVenue;
  matchId: string;
  venueOverride: boolean;
}) {
  const timestamp = new Date().toISOString();
  const header = ['captured_at', 'research_version', 'match_id', 'stage', 'venue_team_a', 'manual_venue_override', 'team_a_id', 'team_b_id', 'team_a_ci', 'team_b_ci', 'team_a_player_count', 'team_b_player_count', 'model_id', 'home_singles_ci', 'home_doubles_ci', 'team_a_projected_points', 'team_b_projected_points', 'team_a_win_probability', 'team_a_projected_margin'];
  const values = rows.map((row) => [timestamp, OFFICE_MODEL_RESEARCH_VERSION, matchId || 'manual', teamAStrength.source, venue, venueOverride, teamA.id, teamB.id, teamAStrength.baseStrength, teamBStrength.baseStrength, teamAStrength.rosterPlayerCount, teamBStrength.rosterPlayerCount, row.id, row.homeBonuses.singles, row.homeBonuses.doubles, row.teamExpectedPoints, row.opponentExpectedPoints, row.teamWinChance, row.teamMargin]);
  const csv = [header, ...values].map((line) => line.map((value) => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'clash-model-lab-' + timestamp.slice(0, 10) + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Allow browser to initiate the download before revoking the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
