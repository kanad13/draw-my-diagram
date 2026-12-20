import type { DiagramDocument } from './types';

// Eagerly inline every diagram JSON at build time so dist/index.html requires zero runtime fetch() calls under file://.
const rawModules = import.meta.glob<DiagramDocument>(
  ['../030-diagrams/*.json', '!../030-diagrams/010-schema.json'],
  {
    eager: true,
    import: 'default',
  }
);

export interface RegisteredDiagram {
  filename: string;
  doc: DiagramDocument;
}

export const REGISTERED_DIAGRAMS: RegisteredDiagram[] = Object.entries(rawModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([filePath, doc]) => ({
    filename: filePath.split('/').pop() ?? filePath,
    doc,
  }));
