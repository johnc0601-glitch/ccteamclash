'use client';

import {useLayoutEffect, useSyncExternalStore} from 'react';
import {usePathname} from 'next/navigation';
import {isPublicThemeRoute, resolvePreference, appearanceSnapshot, deviceAppearanceSnapshot, seasonalAppearance, SEASONAL_APPEARANCE, snapshotPreference, snapshotAppearance, nextSeasonBoundary, effectiveAppearance, usesSemanticTheme, DEFAULT_APPEARANCE, THEME_REGISTRY, type AppearancePreference, type AppearanceSnapshot} from './clash86Appearance';

const KEY = 'cc-appearance';
const EVENT = 'cc-appearance-change';
let fallback: AppearancePreference | null = null;

function readAppearance(): AppearanceSnapshot {
  if (fallback !== null) return appearanceSnapshot(fallback);
  try { return deviceAppearanceSnapshot(window.localStorage.getItem(KEY), window.localStorage.getItem(SEASONAL_APPEARANCE.overrideKey)); }
  catch { return appearanceSnapshot(null); }
}

// Stable during hydration, including when prerendered before the season.
function serverAppearance(): AppearanceSnapshot { return 'automatic:classic'; }
// Do not expose a live-looking selector until its change handler is hydrated.
const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

function subscribe(callback: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if (timer !== undefined) clearTimeout(timer);
    const now = Date.now();
    const boundary = nextSeasonBoundary(now);
    if (boundary !== null) {
      // Browsers cap timers at roughly 24.8 days. Wake at most once a day.
      timer = setTimeout(refresh, Math.max(1, Math.min(boundary - now, 86_400_000)));
    }
  };
  const refresh = () => { callback(); schedule(); };
  const syncStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === SEASONAL_APPEARANCE.overrideKey || event.key === null) {
      fallback = null;
      refresh();
    }
  };
  const visible = () => { if (document.visibilityState === 'visible') refresh(); };
  window.addEventListener(EVENT, refresh);
  window.addEventListener('storage', syncStorage);
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', visible);
  schedule();
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    window.removeEventListener(EVENT, refresh);
    window.removeEventListener('storage', syncStorage);
    window.removeEventListener('focus', refresh);
    window.removeEventListener('pageshow', refresh);
    document.removeEventListener('visibilitychange', visible);
  };
}

function saveAppearance(value: AppearancePreference) {
  try {
    if (value === 'automatic') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
    if (seasonalAppearance() === SEASONAL_APPEARANCE.theme) window.localStorage.setItem(SEASONAL_APPEARANCE.overrideKey, 'true');
    fallback = null;
  } catch { fallback = value; }
  window.dispatchEvent(new Event(EVENT));
}

function useAppearance() {
  const snapshot = useSyncExternalStore(subscribe, readAppearance, serverAppearance);
  return {appearance: snapshotAppearance(snapshot), preference: snapshotPreference(snapshot)};
}

export function ThemeController() {
  const pathname = usePathname();
  const {appearance} = useAppearance();
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!isPublicThemeRoute(pathname) || appearance === DEFAULT_APPEARANCE) {
      delete root.dataset.ccTheme;
      delete root.dataset.ccSemanticTheme;
      return;
    }
    const apply = () => {
      const classicOnly = Boolean(document.querySelector('main[data-cc-classic-only="true"]'));
      const active = effectiveAppearance(pathname, appearance, classicOnly);
      if (active === DEFAULT_APPEARANCE) delete root.dataset.ccTheme;
      else if (root.dataset.ccTheme !== active) root.dataset.ccTheme = active;
      if (usesSemanticTheme(active)) root.dataset.ccSemanticTheme = 'true';
      else delete root.dataset.ccSemanticTheme;
    };
    apply();
    // Print worksheets can appear after query-only navigation or streamed content.
    const observer = new MutationObserver(apply);
    observer.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-cc-classic-only']});
    return () => {
      observer.disconnect();
      delete root.dataset.ccTheme;
      delete root.dataset.ccSemanticTheme;
    };
  }, [pathname, appearance]);
  return null;
}

export function ThemeSwitcher({allowAccount = false, inMenu = false}: {allowAccount?: boolean; inMenu?: boolean} = {}) {
  const pathname = usePathname();
  const {appearance, preference} = useAppearance();
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  // Explicit settings/menu mounts must not disappear while App Router resolves
  // the pathname. ThemeController still enforces which routes can be themed.
  if (!allowAccount && !inMenu && !isPublicThemeRoute(pathname)) return null;
  return (
    <select
      className="cc-appearance-switch"
      aria-label="Team Clash appearance"
      title="Automatic follows the seasonal theme. Manual choices are saved on this device; account and Office stay Classic."
      data-selected-theme={appearance}
      disabled={!hydrated}
      value={preference}
      onChange={event => saveAppearance(resolvePreference(event.target.value))}
    >
      <option value="automatic">Automatic (seasonal)</option>
      {THEME_REGISTRY.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
    </select>
  );
}

// Keep the existing imports working while moving the implementation to a
// registry-driven controller. New consumers can use the generic names.
export {ThemeController as Clash86ThemeController, ThemeSwitcher as Clash86ThemeSwitcher};
