# Viewer Application (`020-app/`)

## Purpose

Contains the static React Flow viewer bundled into the single offline HTML file (`dist/index.html`). All components use typography, borders, and inline SVG edge paths with zero icon packs and zero external network calls.

## Start Here

Read [AGENTS.md](AGENTS.md) and [types.ts](types.ts) before changing any component.

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for viewer components.
- [010-nodes/README.md](010-nodes/README.md) — Node utilities, handles, and custom node components.
- [020-edges/README.md](020-edges/README.md) — Custom edge components including animated SVG edges.
- [030-controls/README.md](030-controls/README.md) — Node search, zoom slider, zoom select, and slide navigation controls.
- [040-misc/README.md](040-misc/README.md) — DevTools panel, click-to-inspect detail drawer, and creator info popup.
- [types.ts](types.ts) — TypeScript types aligned with `030-diagrams/010-schema.json`.
- [vite-env.d.ts](vite-env.d.ts) — Type declarations for `import.meta.glob` and the injected `__DMD_ABOUT__` credit.
- [tones.ts](tones.ts) — Closed semantic light/dark color palette tokens shared across nodes and edges.
- [theme.ts](theme.ts) — Safe `localStorage` theme preference storage and OS `prefers-color-scheme` hook.
- [slideNavigation.ts](slideNavigation.ts) — Pure rules for slide moves, reveal steps, and target expansion.
- [viewerLocation.ts](viewerLocation.ts) — Page addresses and browser history for diagrams, slides, and steps.
- [diagramRegistry.ts](diagramRegistry.ts) — Eager `import.meta.glob` loader for all diagram JSON files.
- [interactionContext.tsx](interactionContext.tsx) — React context for detail selection, animation toggle, diagram links, overview reset, and slide-aware node focus.
- [main.tsx](main.tsx) — React root mount entry.
- [App.tsx](App.tsx) — Top bar, theme switcher, diagram switcher, React Flow canvas, controls, shortcuts, and drawers.
- [styles.css](styles.css) — Tailwind CSS v4 import, `@custom-variant dark`, `--dmd-*` CSS custom properties, React Flow overrides, and reduced-motion rules.

## Architecture and How to Extend

`App` holds the requested location, and `DiagramWorkspace` shows it. Moves inside a diagram update the page address, and Back sends the earlier location to `App`.

Data flows strictly one way: `030-diagrams/*.json` → `diagramRegistry.ts` (eager build-time inline) → `App.tsx` (`buildFlowGraph` sorts ancestors before descendants) → React Flow `nodeTypes` / `edgeTypes` / controls / drawers.

### Add a New Node Kind

1. Add the enum value and optional fields to [types.ts](types.ts) and [../030-diagrams/010-schema.json](../030-diagrams/010-schema.json).
2. Implement the component in [010-nodes/README.md](010-nodes/README.md) and register it in [010-nodes/index.ts](010-nodes/index.ts).
3. Add sizing rules in [../040-scripts/010-layout.mjs](../040-scripts/010-layout.mjs), validation in [../090-tests/020-schema-check.mjs](../090-tests/020-schema-check.mjs), regression coverage in [../090-tests/040-regression-tests.mjs](../090-tests/040-regression-tests.mjs), and selection guidance in [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md).

### Add a New Edge Kind

1. Add the enum value to [types.ts](types.ts) and [../030-diagrams/010-schema.json](../030-diagrams/010-schema.json).
2. Implement the component in [020-edges/README.md](020-edges/README.md) and register it in [020-edges/index.ts](020-edges/index.ts).
3. Add any conditional checks in [../090-tests/020-schema-check.mjs](../090-tests/020-schema-check.mjs), regression coverage in [../090-tests/040-regression-tests.mjs](../090-tests/040-regression-tests.mjs), and usage rules in [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md).

### Add a New Control or Panel

1. Build the component in [030-controls/README.md](030-controls/README.md) or [040-misc/README.md](040-misc/README.md) using React Flow hooks (`useReactFlow`, `useViewport`, `useNodes`).
2. Mount it inside [App.tsx](App.tsx) and add an automated check in [../090-tests/050-navigation-verify.mjs](../090-tests/050-navigation-verify.mjs).

## Navigation

- Parent: [../README.md](../README.md)
- Decisions: [../010-docs/020-decisions.md](../010-docs/020-decisions.md)
- Diagrams & schema: [../030-diagrams/README.md](../030-diagrams/README.md)
