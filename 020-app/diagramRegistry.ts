/**
 * Build-time registry that bundles every diagram JSON into `dist/index.html`.
 *
 * Uses Vite's eager `import.meta.glob` with an explicit negation for
 * `010-schema.json` so all diagrams load synchronously under `file://` without
 * runtime `fetch()` calls or schema bloat.
 */
import type { DiagramDocument } from './types';

const rawModules = import.meta.glob<DiagramDocument>(
  ['../030-diagrams/*.json', '!../030-diagrams/010-schema.json'],
  {
    eager: true,
    import: 'default',
  }
);

/** Bundled diagrams, ordered by file name, so the lowest number opens first. */
export const REGISTERED_DIAGRAMS: DiagramDocument[] = Object.entries(rawModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, doc]) => doc);

/**
 * Finds the title of a bundled diagram for links that name it by ID.
 *
 * @param diagramId - Document ID.
 * @returns Title, or `null` when the diagram is not bundled.
 */
export function getDiagramTitle(diagramId: string): string | null {
  return REGISTERED_DIAGRAMS.find((doc) => doc.id === diagramId)?.title ?? null;
}
