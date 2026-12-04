'use client';

import {useLayoutEffect, useSyncExternalStore} from 'react';
import {usePathname} from 'next/navigation';

const KEY = 'cc-appearance';
const EVENT = 'cc-appearance-change';
type Appearance = 'classic' | 'clash86';
let fallback: Appearance = 'classic';

function readAppearance(): Appearance {
  try {
    const stored = window.localStorage.getItem(KEY);
    return stored === 'clash86' ? 'clash86' : stored === 'classic' ? 'classic' : fallback;
  } catch {
    return fallback;
  }
}

function serverAppearance(): Appearance { return 'classic'; }

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function saveAppearance(value: Appearance) {
  fallback = value;
  try { window.localStorage.setItem(KEY, value); } catch { /* Session-only fallback. */ }
  window.dispatchEvent(new Event(EVENT));
}

function useAppearance() {
  return useSyncExternalStore(subscribe, readAppearance, serverAppearance);
}

// Opt in only on public routes. Unknown routes, account and league operations
// stay Classic, even when a visitor has saved a retro preference.
function isPublicThemeRoute(path: string | null): boolean {
  if (!path) return false;
  const normalized = path.replace(/\/$/, '') || '/';
  if (['/', '/schedule', '/matchday', '/standings', '/stats', '/teams', '/stories', '/history', '/courses', '/clash-challenge', '/bring-the-clash'].includes(normalized)) return true;
  return /^\/(matches|matchday|stories|teams|courses)\/[^/]+$/.test(normalized);
}

export function Clash86ThemeController() {
  const pathname = usePathname();
  const appearance = useAppearance();
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!isPublicThemeRoute(pathname) || appearance !== 'clash86') {
      delete root.dataset.ccTheme;
      return;
    }
    const apply = () => {
      if (document.querySelector('main[data-cc-classic-only="true"]')) delete root.dataset.ccTheme;
      else root.dataset.ccTheme = 'clash86';
    };
    apply();
    // Matchday can render private controls after a query-only navigation or
    // streamed server response. Recheck the marker without modifying any data.
    const isMatch = /^\/(matches|matchday)\/[^/]+\/?$/.test(pathname ?? '');
    const observer = isMatch ? new MutationObserver(apply) : null;
    observer?.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-cc-classic-only']});
    return () => {
      observer?.disconnect();
      delete root.dataset.ccTheme;
    };
  }, [pathname, appearance]);
  return null;
}

export function Clash86ThemeSwitcher() {
  const pathname = usePathname();
  const appearance = useAppearance();
  if (process.env.NEXT_PUBLIC_APP_SURFACE === 'true' || !isPublicThemeRoute(pathname)) return null;
  return (
    <button
      type="button"
      className="cc-appearance-switch"
      aria-label="86 Clash retro appearance preference"
      title="Retro appearance on public pages; management views stay Classic."
      aria-pressed={appearance === 'clash86'}
      onClick={() => saveAppearance(appearance === 'clash86' ? 'classic' : 'clash86')}
    >
      {appearance === 'clash86' ? '86 Clash: On' : '86 Clash: Off'}
    </button>
  );
}
