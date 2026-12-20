# Viewer Application (`020-app/`)

## Purpose

Contains the static React Flow viewer bundled into the single offline HTML file (`dist/index.html`). All components use typography, borders, and inline SVG edge paths with zero icon packs and zero external network calls.

## Start Here

Read [AGENTS.md](AGENTS.md) and [types.ts](types.ts) before changing any component.

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for viewer components.
- [010-nodes/README.md](010-nodes/README.md) — Node utilities, handles, and custom node components.
- [020-edges/README.md](020-edges/README.md) — Custom edge components including animated SVG edges.
- [030-controls/README.md](030-controls/README.md) — Node search, zoom slider, and zoom select controls.
- [040-misc/README.md](040-misc/README.md) — DevTools panel and click-to-inspect detail drawer.
- [types.ts](types.ts) — TypeScript types aligned with `030-diagrams/010-schema.json`.
- [vite-env.d.ts](vite-env.d.ts) — Vite client type declarations for `import.meta.glob`.
- [tones.ts](tones.ts) — Closed semantic color palette tokens shared across nodes and edges.
- [diagramRegistry.ts](diagramRegistry.ts) — Eager `import.meta.glob` loader for all diagram JSON files.
- [interactionContext.tsx](interactionContext.tsx) — React context for detail selection and global animation toggle.
- [main.tsx](main.tsx) — React root mount entry.
- [App.tsx](App.tsx) — Top bar, diagram switcher, React Flow canvas, controls, and drawers.
- [styles.css](styles.css) — Tailwind CSS import, React Flow base CSS, and minimal keyframe animations.

## Navigation

- Parent: [../README.md](../README.md)
- Decisions: [../010-docs/020-decisions.md](../010-docs/020-decisions.md)
- Diagrams & schema: [../030-diagrams/README.md](../030-diagrams/README.md)
