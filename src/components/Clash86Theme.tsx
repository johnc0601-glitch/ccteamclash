'use client';

import {useLayoutEffect, useSyncExternalStore} from 'react';
import {usePathname} from 'next/navigation';
import {isPublicThemeRoute, isMatchThemeRoute, resolveAppearance, shouldApplyClash86, type ClashAppearance} from './clash86Appearance';

const KEY = 'cc-appearance';
const EVENT = 'cc-appearance-change';
let fallback: ClashAppearance | null = null;

function readAppearance(): ClashAppearance {
  if (fallback !== null) return fallback;
  try { return resolveAppearance(window.localStorage.getItem(KEY)); }
  catch { return 'classic'; }
}

function serverAppearance(): ClashAppearance { return 'classic'; }

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  const syncStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) {
      fallback = null;
      callback();
    }
  };
  window.addEventListener('storage', syncStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', syncStorage);
  };
}

function saveAppearance(value: ClashAppearance) {
  try {
    window.localStorage.setItem(KEY, value);
    fallback = null;
  } catch { fallback = value; }
  window.dispatchEvent(new Event(EVENT));
}

function useAppearance() {
  return useSyncExternalStore(subscribe, readAppearance, serverAppearance);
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
    const isMatch = isMatchThemeRoute(pathname);
    const apply = () => {
      const classicOnly = isMatch && Boolean(document.querySelector('main[data-cc-classic-only="true"]'));
      if (shouldApplyClash86(pathname, appearance, classicOnly)) root.dataset.ccTheme = 'clash86';
      else delete root.dataset.ccTheme;
    };
    apply();
    // Matchday can render private controls after a query-only navigation or
    // streamed server response. Recheck the marker without modifying any data.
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
