'use client';

import {useLayoutEffect, useSyncExternalStore} from 'react';
import {usePathname} from 'next/navigation';
import {isPublicThemeRoute, resolveAppearance, effectiveAppearance, usesSemanticTheme, DEFAULT_APPEARANCE, THEME_REGISTRY, type ClashAppearance} from './clash86Appearance';

const KEY = 'cc-appearance';
const EVENT = 'cc-appearance-change';
let fallback: ClashAppearance | null = null;

function readAppearance(): ClashAppearance {
  if (fallback !== null) return fallback;
  try { return resolveAppearance(window.localStorage.getItem(KEY)); }
  catch { return DEFAULT_APPEARANCE; }
}

function serverAppearance(): ClashAppearance { return DEFAULT_APPEARANCE; }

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

export function ThemeController() {
  const pathname = usePathname();
  const appearance = useAppearance();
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
  const appearance = useAppearance();
  // Explicit settings/menu mounts must not disappear while App Router resolves
  // the pathname. ThemeController still enforces which routes can be themed.
  if (!allowAccount && !inMenu && !isPublicThemeRoute(pathname)) return null;
  return (
    <select
      className="cc-appearance-switch"
      aria-label="Team Clash appearance"
      title="Choose a theme for supported Team Clash pages; account and Office stay Classic."
      data-selected-theme={appearance}
      value={appearance}
      onChange={event => saveAppearance(resolveAppearance(event.target.value))}
    >
      {THEME_REGISTRY.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
    </select>
  );
}

// Keep the existing imports working while moving the implementation to a
// registry-driven controller. New consumers can use the generic names.
export {ThemeController as Clash86ThemeController, ThemeSwitcher as Clash86ThemeSwitcher};
