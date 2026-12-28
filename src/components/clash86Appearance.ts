/** Registered themes share public routes, storage and management safeguards.
 * Add a theme here and import its token stylesheet in the root layout.
 */
export const THEME_REGISTRY = [
  {id: 'classic', label: 'Classic Clash', styleSystem: 'legacy'},
  {id: 'clash86', label: '86 Clash', styleSystem: 'legacy'},
  {id: 'christmas', label: 'Holiday Edition', styleSystem: 'semantic'},
] as const;

export type ClashAppearance = typeof THEME_REGISTRY[number]['id'];
export const DEFAULT_APPEARANCE: ClashAppearance = 'classic';
export type AppearancePreference = ClashAppearance | 'automatic';
export const SEASONAL_APPEARANCE = {
  theme: 'christmas',
  startsAt: '2026-12-12T00:00:00-05:00',
  endsAt: '2027-01-06T00:00:00-05:00',
  overrideKey: 'cc-appearance-holiday-2026-override',
} as const;
const SEASON_START = Date.parse(SEASONAL_APPEARANCE.startsAt);
const SEASON_END = Date.parse(SEASONAL_APPEARANCE.endsAt);

const PUBLIC_ROUTES = new Set([
  '/', '/schedule', '/matchday', '/standings', '/stats', '/players', '/teams',
  '/stories', '/history', '/courses', '/clash-challenge', '/clash-index',
  '/bring-the-clash', '/league', '/captain', '/captain/scouting', '/captain/free-agents',
]);

// Approved public and captain surfaces opt in; Office, account and unknown routes stay Classic.
export function isPublicThemeRoute(path: string | null): boolean {
  if (!path) return false;
  const normalized = path.replace(/\/$/, '') || '/';
  return PUBLIC_ROUTES.has(normalized)
    || /^\/(matches|matchday|stories|teams|courses)\/[^/]+$/.test(normalized)
    || /^\/matches\/[^/]+\/(preparation|potluck)$/.test(normalized);
}

export function isMatchThemeRoute(path: string | null): boolean {
  return /^\/(matches|matchday)\/[^/]+\/?$/.test(path ?? '');
}

/** Unknown and missing values follow the seasonal default, not a saved choice. */
export function resolvePreference(stored: string | null): AppearancePreference {
  return THEME_REGISTRY.find(theme => theme.id === stored)?.id ?? 'automatic';
}

export function seasonalAppearance(now: number = Date.now()): ClashAppearance {
  return now >= SEASON_START && now < SEASON_END
    ? SEASONAL_APPEARANCE.theme : DEFAULT_APPEARANCE;
}

export function resolveAppearance(stored: string | null, now: number = Date.now()): ClashAppearance {
  const preference = resolvePreference(stored);
  return preference === 'automatic' ? seasonalAppearance(now) : preference;
}

/** During the holiday launch, pre-existing preferences are temporarily suspended.
 * Choices made from the current selector take effect immediately; previous preferences
 * resume after the seasonal window unless the visitor has changed their selection.
 */
export function deviceAppearanceSnapshot(stored: string | null, seasonalOverride: string | null, now: number = Date.now()): AppearanceSnapshot {
  const holidayActive = seasonalAppearance(now) === SEASONAL_APPEARANCE.theme;
  return appearanceSnapshot(holidayActive && seasonalOverride !== 'true' ? null : stored, now);
}

/** A stable primitive snapshot distinguishes Automatic from an explicit choice. */
export type AppearanceSnapshot = ClashAppearance | `automatic:${ClashAppearance}`;
export function appearanceSnapshot(stored: string | null, now: number = Date.now()): AppearanceSnapshot {
  const preference = resolvePreference(stored);
  return preference === 'automatic' ? `automatic:${seasonalAppearance(now)}` : preference;
}

export function snapshotPreference(snapshot: AppearanceSnapshot): AppearancePreference {
  return snapshot.startsWith('automatic:') ? 'automatic' : resolvePreference(snapshot);
}

export function snapshotAppearance(snapshot: AppearanceSnapshot): ClashAppearance {
  const value = snapshot.startsWith('automatic:') ? snapshot.slice('automatic:'.length) : snapshot;
  return THEME_REGISTRY.find(theme => theme.id === value)?.id ?? DEFAULT_APPEARANCE;
}

/** Re-evaluate at the next boundary; no deployment or recurring holiday schedule. */
export function nextSeasonBoundary(now: number = Date.now()): number | null {
  if (now < SEASON_START) return SEASON_START;
  if (now < SEASON_END) return SEASON_END;
  return null;
}

/** Classic is represented by no data attribute, preserving the original cascade. */
export function effectiveAppearance(path: string | null, appearance: ClashAppearance, classicOnly: boolean): ClashAppearance {
  return isPublicThemeRoute(path) && !classicOnly
    ? appearance : DEFAULT_APPEARANCE;
}

export function shouldApplyClash86(path: string | null, appearance: ClashAppearance, classicOnly: boolean): boolean {
  return effectiveAppearance(path, appearance, classicOnly) === 'clash86';
}

/** Enable the new shared styling layer only for migrated themes. */
export function usesSemanticTheme(appearance: ClashAppearance): boolean {
  return THEME_REGISTRY.some(theme => theme.id === appearance && theme.styleSystem === 'semantic');
}
