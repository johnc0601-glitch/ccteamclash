export const CLASH_EXPECTATION_DIVISOR = 95;
export const CLASH_DOUBLES_EXPECTATION_DIVISOR = 80;
export const CLASH_UPSET_EXPONENT = 1;
export const CLASH_MIN_MOVEMENT = 0;
export const CLASH_MAX_MOVEMENT = 16;
export const CLASH_DOUBLES_MAX_MOVEMENT = 6;
export const CLASH_DOUBLES_MOVEMENT_MULTIPLIER = CLASH_DOUBLES_MAX_MOVEMENT / CLASH_MAX_MOVEMENT;

export type ClashActualScore = 0 | 0.25 | 0.5 | 0.75 | 1;

function validateExpected(expected: number) {
  if (!Number.isFinite(expected) || expected < 0 || expected > 1) {
    throw new RangeError('expected must be between 0 and 1');
  }
}

function movement(actual: ClashActualScore, expected: number, k: number): number {
  validateExpected(expected);
  const raw = k * (actual - expected);
  // Match database numeric(18,8) precision; retain fractions internally.
  return Math.sign(raw) * Math.round(Math.abs(raw) * 1e8) / 1e8 || 0;
}

/** Contributions are calculated against one frozen pre-match CI. */
export function clashCiDelta(actual: ClashActualScore, expected: number): number {
  return movement(actual, expected, CLASH_MAX_MOVEMENT);
}

/** Both doubles partners receive the same K=6 adjustment. */
export function clashDoublesCiDelta(actual: ClashActualScore, expected: number): number {
  return movement(actual, expected, CLASH_DOUBLES_MAX_MOVEMENT);
}

/** Historical archives retain the original nonlinear CI model. */
export function legacyClashCiDelta(actual: ClashActualScore, expected: number): number {
  validateExpected(expected);
  const surprise = actual - expected;
  if (surprise === 0) return 0;
  return Math.sign(surprise) * Math.round(Math.min(28, Math.max(2, 28 * Math.abs(surprise) ** 1.8)));
}
export function legacyClashDoublesCiDelta(actual: ClashActualScore, expected: number): number {
  const delta = legacyClashCiDelta(actual, expected);
  return Math.sign(delta) * Math.round(Math.abs(delta) * .5);
}
