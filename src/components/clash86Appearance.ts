export type ClashAppearance = 'classic' | 'clash86';

const PUBLIC_ROUTES = new Set([
  '/', '/schedule', '/matchday', '/standings', '/stats', '/teams',
  '/stories', '/history', '/courses', '/clash-challenge', '/clash-index',
  '/bring-the-clash',
]);

// Only known public pages opt in. Player lookup and private tools stay Classic.
export function isPublicThemeRoute(path: string | null): boolean {
  if (!path) return false;
  const normalized = path.replace(/\/$/, '') || '/';
  return PUBLIC_ROUTES.has(normalized)
    || /^\/(matches|matchday|stories|teams|courses)\/[^/]+$/.test(normalized);
}

export function isMatchThemeRoute(path: string | null): boolean {
  return /^\/(matches|matchday)\/[^/]+\/?$/.test(path ?? '');
}

export function resolveAppearance(stored: string | null): ClashAppearance {
  return stored === 'clash86' ? 'clash86' : 'classic';
}

export function shouldApplyClash86(path: string | null, appearance: ClashAppearance, classicOnly: boolean): boolean {
  return isPublicThemeRoute(path) && appearance === 'clash86'
    && !(isMatchThemeRoute(path) && classicOnly);
}
