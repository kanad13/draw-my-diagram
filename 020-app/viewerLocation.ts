/**
 * Page addresses that name a diagram, view, slide, and reveal step.
 *
 * Architectural Purpose:
 *   Lets the browser's own history power drill-down: opening a linked diagram
 *   adds a history entry, and Back returns to the exact slide and step. The same
 *   address reopens a position after a reload or when someone shares it.
 *
 * Approach & Invariants:
 *   Uses only the `#` part of the address, because `file://` pages cannot change
 *   the path. Addresses use one-based numbers, such as
 *   `#/050-incident-walkthrough/slide/2/step/3`. An unknown diagram returns
 *   `null`, and out-of-range numbers clamp, so an old link still opens something.
 */
import type { DiagramDocument } from './types';
import { countSteps } from './slideNavigation';
import type { DeckPosition } from './slideNavigation';

export type ViewMode = 'overview' | 'slides';

export interface ViewerLocation {
  diagramId: string;
  viewMode: ViewMode;
  position: DeckPosition;
}

const ADDRESS_RE = /^#\/([^/]+)(?:\/(overview)|\/slide\/(\d+)(?:\/step\/(\d+))?)?\/?$/;

/**
 * Builds the location where a diagram opens by default.
 *
 * @param doc - Diagram to open.
 * @returns First slide for a deck that starts in Slide View, otherwise Overview.
 */
export function getDefaultLocation(doc: DiagramDocument): ViewerLocation {
  return {
    diagramId: doc.id,
    viewMode: doc.initialView === 'slides' && doc.slides?.length ? 'slides' : 'overview',
    position: { slide: 0, step: 0 },
  };
}

/**
 * Reads a location from the `#` part of an address.
 *
 * @param hash - Value of `window.location.hash`.
 * @param docs - Bundled diagrams.
 * @returns Valid location, or `null` when the address names no bundled diagram.
 */
export function parseLocation(hash: string, docs: DiagramDocument[]): ViewerLocation | null {
  const match = ADDRESS_RE.exec(hash);
  const doc = match && docs.find((d) => d.id === match[1]);
  if (!match || !doc) return null;
  const fallback = getDefaultLocation(doc);
  if (match[2]) return { ...fallback, viewMode: 'overview' };
  if (!match[3] || !doc.slides?.length) return fallback;
  const clamp = (value: string | undefined, count: number) =>
    Math.max(0, Math.min(count - 1, Number(value ?? 1) - 1));
  const slide = clamp(match[3], doc.slides.length);
  return {
    diagramId: doc.id,
    viewMode: 'slides',
    position: { slide, step: clamp(match[4], countSteps(doc.slides[slide])) },
  };
}

/**
 * Formats a location as the `#` part of an address.
 *
 * @param location - Diagram, view, and deck position.
 * @returns Address that {@link parseLocation} reads back. An Overview address omits the deck position.
 */
export function formatLocation({ diagramId, viewMode, position }: ViewerLocation): string {
  if (viewMode === 'overview') return `#/${diagramId}/overview`;
  const step = position.step > 0 ? `/step/${position.step + 1}` : '';
  return `#/${diagramId}/slide/${position.slide + 1}${step}`;
}

/**
 * Writes an address to the browser history.
 *
 * Browsers can refuse history writes, for example after many writes in a short
 * time. Navigation inside the viewer must keep working then, so errors are ignored.
 *
 * @param mode - `push` for a new diagram or `replace` for a move inside one.
 * @param location - Location to record.
 * @param returnTo - Diagram to offer in the Back button; `undefined` keeps the current one.
 */
export function writeLocation(
  mode: 'push' | 'replace',
  location: ViewerLocation,
  returnTo?: string | null
): void {
  const state = returnTo === undefined ? window.history.state : { returnTo };
  try {
    window.history[mode === 'push' ? 'pushState' : 'replaceState'](state, '', formatLocation(location));
  } catch {
    // The address stays stale, but the viewer already shows the right position.
  }
}

/**
 * Reads which diagram opened the current one through a link.
 *
 * @returns Diagram ID, or `null` when the viewer did not follow a link.
 */
export function readReturnTo(): string | null {
  return (window.history.state as { returnTo?: string | null } | null)?.returnTo ?? null;
}
