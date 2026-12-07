export type ClashIndexSource = 'Established' | 'GhostAverage';

export function isGhostCi(source: ClashIndexSource): boolean {
  return source === 'GhostAverage';
}

/** Player-facing convention: averaged starting CI carries an asterisk. */
export function formatClashIndex(value: number, source: ClashIndexSource): string {
  return `${Math.round(value)}${isGhostCi(source) ? '*' : ''}`;
}

/** Whole-number headline CI; calculations retain the unrounded rating. */
export function formatCiRating(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : String(Math.round(value));
}

/** Signed CI movements, preserving small fractions instead of rounding to zero. */
export function formatCiMovement(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const sign = value > 0 ? '+' : '−';
  const absolute = Math.abs(value);
  if (absolute < .005) return sign + '<0.01';
  return sign + (Number.isInteger(absolute) ? String(absolute) : absolute.toFixed(2));
}
