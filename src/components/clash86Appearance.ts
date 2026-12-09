/** Registered themes share public routes, storage and management safeguards.
 * Add a theme here and import its token stylesheet in the root layout.
 */
export const THEME_REGISTRY = [
  {id: 'classic', label: 'Classic Clash', styleSystem: 'legacy'},
  {id: 'clash86', label: '86 Clash', styleSystem: 'legacy'},
  {id: 'christmas', label: 'Christmas Clash', styleSystem: 'semantic'},
] as const;

export type ClashAppearance = typeof THEME_REGISTRY[number]['id'];
export const DEFAULT_APPEARANCE: ClashAppearance = 'classic';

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
    || /^\/matches\/[^/]+\/preparation$/.test(normalized);
}

export function isMatchThemeRoute(path: string | null): boolean {
  return /^\/(matches|matchday)\/[^/]+\/?$/.test(path ?? '');
}

export function resolveAppearance(stored: string | null): ClashAppearance {
  return THEME_REGISTRY.find(theme => theme.id === stored)?.id ?? DEFAULT_APPEARANCE;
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
