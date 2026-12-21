import {
  calculateExperimentalRosterPrediction,
  calculateRosterBasedMatchPrediction,
} from './MatchPrediction';
import type {RosterStrengthResult} from './RosterStrength';
import {STANDARD_MATCH_POINTS, TEAM_HOME_CI_BONUS, type TeamVenue} from './TeamStrength';

export const OFFICE_MODEL_RESEARCH_VERSION = 'home-lab-2026-12-20-v1';
export type OfficePredictionModelId = 'production' | 'neutral' | 'league' | 'conservative' | 'moderate';
type HomeBonuses = {singles: number; doubles: number};
export const OFFICE_MODEL_LABELS: Record<OfficePredictionModelId, string> = {
  production: 'Production',
  neutral: 'No home advantage',
  league: 'League-wide research',
  conservative: 'Team-specific (conservative)',
  moderate: 'Team-specific (moderate)',
};
const LEAGUE_BONUSES: HomeBonuses = {singles: 15, doubles: 10};

// Frozen 2026-12-20 research candidates. Use stable team IDs, not display names.
// Shared team deviation across formats; a new team falls back to league-wide.
const CONSERVATIVE: Readonly<Record<string, number>> = Object.freeze({
  'kb': 4, 'hayneous-og-s': 2, 'ninjas': 1, 'cougar-country': 0,
  'dark-knights': 0, 'riptide': -1, 'beast-mode': -2, 'wild-turkey': -4,
});
const MODERATE: Readonly<Record<string, number>> = Object.freeze({
  'kb': 7.7, 'hayneous-og-s': 3.2, 'ninjas': 2.5, 'cougar-country': 0.5,
  'dark-knights': 0.1, 'riptide': -2.1, 'beast-mode': -3.7, 'wild-turkey': -7.6,
});

export type OfficePredictionModelResult = {
  id: OfficePredictionModelId;
  label: string;
  homeBonuses: HomeBonuses;
  fallbackToLeague: boolean;
  /** Calibrated standard 36-point score, excluding structural points. */
  teamExpectedPoints: number | null;
  opponentExpectedPoints: number | null;
  teamWinChance: number | null;
  teamMargin: number | null;
};

export function officeHomeBonuses(model: OfficePredictionModelId, homeTeamId: string | null): {bonuses: HomeBonuses; fallbackToLeague: boolean} {
  if (!homeTeamId || model === 'neutral') return {bonuses: {singles: 0, doubles: 0}, fallbackToLeague: false};
  if (model === 'production') return {bonuses: {singles: TEAM_HOME_CI_BONUS, doubles: TEAM_HOME_CI_BONUS}, fallbackToLeague: false};
  if (model === 'league') return {bonuses: LEAGUE_BONUSES, fallbackToLeague: false};
  const deviations = model === 'conservative' ? CONSERVATIVE : MODERATE;
  const deviation = Object.prototype.hasOwnProperty.call(deviations, homeTeamId) ? deviations[homeTeamId] : undefined;
  return {
    bonuses: {singles: LEAGUE_BONUSES.singles + (deviation ?? 0), doubles: LEAGUE_BONUSES.doubles + (deviation ?? 0)},
    fallbackToLeague: deviation == null,
  };
}

/** Never changes the public forecast, spreads, player CI or standings. */
export function compareOfficePredictionModels(input: {
  teamId: string;
  opponentId: string;
  team: RosterStrengthResult;
  opponent: RosterStrengthResult;
  venue: TeamVenue;
}): OfficePredictionModelResult[] {
  const {team, opponent, teamId, opponentId, venue} = input;
  if (teamId === opponentId) return [];
  const hostId = venue === 'Home' ? teamId : venue === 'Away' ? opponentId : null;
  const ids: OfficePredictionModelId[] = ['production', 'neutral', 'league', 'conservative', 'moderate'];
  return ids.map((id) => {
    const {bonuses, fallbackToLeague} = officeHomeBonuses(id, hostId);
    const prediction = id === 'production'
      ? calculateRosterBasedMatchPrediction({team, opponent, venue})
      : id === 'neutral'
        ? calculateRosterBasedMatchPrediction({team, opponent, venue: 'Neutral'})
        : calculateExperimentalRosterPrediction({team, opponent, venue, homeBonuses: bonuses});
    const chance = prediction?.displayChanceOfVictory ?? null;
    const margin = chance == null ? null : prediction?.expectedPointMargin ?? null;
    const teamPoints = margin == null ? null : (STANDARD_MATCH_POINTS + margin) / 2;
    return {
      id, label: OFFICE_MODEL_LABELS[id], homeBonuses: bonuses, fallbackToLeague,
      teamExpectedPoints: teamPoints,
      opponentExpectedPoints: teamPoints == null ? null : STANDARD_MATCH_POINTS - teamPoints,
      teamWinChance: chance,
      teamMargin: margin,
    };
  });
}
