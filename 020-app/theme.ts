/**
 * Dual-theme preference storage and OS `prefers-color-scheme` synchronization.
 *
 * Wraps `localStorage` access in `try/catch` so strict `file://` browser
 * origins fall back cleanly to the operating system appearance without errors.
 */
import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'dmd-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Reads the persisted theme preference from `localStorage`.
 *
 * Returns `'system'` when unset, invalid, or blocked on restricted `file://` origins.
 *
 * @returns The stored or fallback `ThemePreference`.
 */
export function readStoredTheme(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage access errors on restricted file:// origins.
  }
  return 'system';
}

/**
 * Persists the user's selected theme preference in `localStorage`.
 *
 * Silently ignores storage write errors on restricted `file://` origins.
 *
 * @param pref - Theme preference (`'system'`, `'light'`, or `'dark'`) to save.
 */
export function writeStoredTheme(pref: ThemePreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore storage write errors on restricted file:// origins.
  }
}

/**
 * Resolves an explicit or system theme preference into a concrete palette mode.
 *
 * @param pref - User preference (`'system'`, `'light'`, or `'dark'`).
 * @param systemDark - Whether the OS matches `(prefers-color-scheme: dark)`.
 * @returns `'light'` or `'dark'`.
 */
export function resolveTheme(pref: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

/**
 * Applies the resolved theme to `<html>` via `.dark` and `data-theme`.
 *
 * Driving Tailwind v4 `@custom-variant dark` and React Flow from one class keeps
 * the canvas, cards, controls, and SVG CSS custom properties synchronized.
 *
 * @param resolved - Active concrete theme (`'light'` or `'dark'`).
 */
export function applyThemeToDocument(resolved: ResolvedTheme): void {
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.dataset.theme = resolved;
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_QUERY).matches
    : false;
}

/**
 * Manages theme preference state and live OS `prefers-color-scheme` changes.
 *
 * @returns Current preference, resolved theme, direct setter, and cyclic toggle helper.
 */
export function useTheme(): {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  cyclePreference: () => void;
} {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readStoredTheme());
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = resolveTheme(preference, systemDark);

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    writeStoredTheme(next);
  }, []);

  const cyclePreference = useCallback(() => {
    setPreferenceState((prev) => {
      const next: ThemePreference =
        prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system';
      writeStoredTheme(next);
      return next;
    });
  }, []);

  return { preference, resolvedTheme, setPreference, cyclePreference };
}
