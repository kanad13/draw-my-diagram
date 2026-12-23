/**
 * Live CSS media query state for theme, motion, and window width.
 */
import { useSyncExternalStore } from 'react';

/**
 * Reads a media query and updates when its result changes.
 *
 * @param query - CSS media query, such as `(prefers-color-scheme: dark)`.
 * @returns Whether the query matches now.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches
  );
}
