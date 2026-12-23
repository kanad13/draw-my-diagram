# Offline Scripts (`040-scripts/`)

## Purpose

Holds dev-only Node.js automation scripts that run locally outside the browser bundle (`dist/index.html`).

## Start Here

Read [AGENTS.md](AGENTS.md) before running or modifying [010-layout.mjs](010-layout.mjs).

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for offline scripts.
- [010-layout.mjs](010-layout.mjs) — Deterministic offline `elkjs` layout pass that preserves `pinned: true` nodes.
- [020-capture-doc-assets.mjs](020-capture-doc-assets.mjs) — Captures Retina PNG screenshots of `dist/index.html` into `010-docs/010-assets/`.
- [030-browser.mjs](030-browser.mjs) — Shared Chromium launcher and network guard for screenshots, exports, and browser checks.
- [040-credits.mjs](040-credits.mjs) — Creator credit read from `package.json` and stamped into diagram JSON by the layout script.
- [050-export-pdf.mjs](050-export-pdf.mjs) — Prints one diagram or deck to `exports/<id>.pdf`.

## How to Run and Extend

- Run `npm run setup:browser` once after `npm install` to download the Chromium build that Playwright expects.
- Run `npm run layout -- <diagram-id>` to lay out one diagram, or `npm run layout` for all diagrams.
- Run `npm run export:pdf -- <diagram-id>` to rebuild the viewer and write `exports/<diagram-id>.pdf`.
- Import `estimateNodeSize`, `estimateGroupLabelMinWidth`, `getAppendixMargin`, and `computeDiagramLayout` directly from [010-layout.mjs](010-layout.mjs) in unit tests; CLI execution runs only when invoked directly via `node`.
- When adding a new node kind or utility affecting dimensions, update `estimateNodeSize` in [010-layout.mjs](010-layout.mjs) and add a regression test in [../090-tests/040-regression-tests.mjs](../090-tests/040-regression-tests.mjs).

## Navigation

- Parent: [../README.md](../README.md)
- Diagrams: [../030-diagrams/README.md](../030-diagrams/README.md)
- Decisions: [../010-docs/020-decisions.md](../010-docs/020-decisions.md)
