import {CLASH_EXPECTATION_DIVISOR, CLASH_DOUBLES_EXPECTATION_DIVISOR} from './ClashRatingDelta';

export const LEGACY_CLASH_MODEL_VERSION = '2026-27-v1-d100-exp1.8-move2-28-home15-doubles80-20-move50-neutral' as const;
export const CLASH_MODEL_VERSION = '2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25' as const;
export const SINGLES_HOME_BONUS = 15;
export const DOUBLES_HOME_BONUS = 10;
export const DOUBLES_STRONG_WEIGHT = 0.75;

export type ClashSide = 'Home' | 'Away';
export type ClashVenue = 'Home' | 'Neutral';
export type ClashFormat = 'Singles' | 'Doubles';

export function eloProbability(ratingA: number, ratingB: number, divisor: number = CLASH_EXPECTATION_DIVISOR): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / divisor));
}

export function singlesProbability(homeCi: number, awayCi: number, venue: ClashVenue = 'Home'): number {
  return eloProbability(homeCi + (venue === 'Home' ? SINGLES_HOME_BONUS : 0), awayCi);
}

export function doublesPairCi(firstCi: number, secondCi: number): number {
  return Math.max(firstCi, secondCi) * DOUBLES_STRONG_WEIGHT + Math.min(firstCi, secondCi) * (1 - DOUBLES_STRONG_WEIGHT);
}

export function doublesProbability(
  homePlayerCis: readonly [number, number],
  awayPlayerCis: readonly [number, number],
  venue: ClashVenue = 'Home',
): number {
  return eloProbability(
    doublesPairCi(homePlayerCis[0], homePlayerCis[1]) + (venue === 'Home' ? DOUBLES_HOME_BONUS : 0),
    doublesPairCi(awayPlayerCis[0], awayPlayerCis[1]),
    CLASH_DOUBLES_EXPECTATION_DIVISOR,
  );
}

export function legacyEloProbability(ratingA: number, ratingB: number): number {
  return eloProbability(ratingA, ratingB, 100);
}

export function legacyDoublesPairCi(firstCi: number, secondCi: number): number {
  return .8 * Math.max(firstCi, secondCi) + .2 * Math.min(firstCi, secondCi);
}

export function expectedPoints(winProbability: number): number {
  return winProbability;
}

export function performanceAboveExpectation(actualPoints: number, expected: number): number {
  return actualPoints - expected;
}
