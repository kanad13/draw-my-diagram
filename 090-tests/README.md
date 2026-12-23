# Verification Suite (`090-tests/`)

## Purpose

Owns the repository's testing strategy, executable checks, and manual verification gates proving structure, diagram contracts, layout invariants, offline single-file HTML packaging, zero external network usage, and interactive browser behavior.

## Start Here

Run the full verification suite from the repository root:

```bash
npm run verify
```

Prerequisites: Node.js 20+, installed `node_modules` (`npm install`), and the matching Chromium (`npm run setup:browser`). Without the matching build, checks warn and use an older cached Chromium or installed Chrome.

The [verify workflow](../.github/workflows/verify.yml) runs the same command in GitHub Actions on every pull request and on every push to `main`.

## Workflow Verification Map

| Caller and Start | Action | Expected Result | Boundaries | Evidence & Trigger |
| :--- | :--- | :--- | :--- | :--- |
| Maintainer or agent after moving files or editing docs | `npm run check:structure` | Ten-step numbering holds, every folder has `README.md` + `AGENTS.md`, relative links and `#heading` anchors resolve, every diagram JSON is indexed, and no forbidden banners appear. | Filesystem & Markdown | `010-structure-check.mjs` exits 0; run on every doc/structure edit. |
| Authoring agent after editing `030-diagrams/*.json` | `npm run check:schema` | Closed schema, conditional handle/edge/field rules, `textCard` items, `initialView`/`slides` references, unique IDs, 2-level nesting cap, cycle check, `opensDiagram` targets, `edgeWithNodeData` metadata prerequisites, and raw JSON child bounds all pass. | Diagram JSON contract | `020-schema-check.mjs` exits 0; run before build. |
| Maintainer modifying layout, schema, or structure logic | `npm run check:unit` | All regression tests pass for handle padding, `databaseSchema` header width, `textCard` sizing, disconnected slide-row layout, corner-label min width, pinned preservation, 2-level nesting, `TB` layout, negative schema boundaries, reveal `steps` rules, links between diagrams, structure checker rules, and matching creator credits. | Pure Node.js logic + `elkjs` + temp dirs | `040-regression-tests.mjs` exits 0 (0 failures, 0 skips); run on every logic/contract change. |
| Maintainer or agent before release or commit | `npm run build` | `tsc --noEmit` passes and Vite emits exactly one self-contained `dist/index.html` with no split chunks. | TypeScript & Vite singlefile bundler | Zero TS errors; `dist/` contains only `index.html`. |
| Reviewer verifying the delivered offline artifact | `npm run check:visual` | Playwright opens `dist/index.html` via `file://`, aborts any non-`file://` request, checks zero errors/overlaps/truncations, verifies Slide View boot/zoom/dimming/`ArrowLeft`/`ArrowRight`/`NodeSearch` focus guard/`textCard` non-overflow/top-banner visibility and non-overlap/fixed-button coordinate stability/Overview restore, verifies dual-theme toggling and OS `prefers-color-scheme: dark` + `prefers-reduced-motion: reduce` emulation, checks `Escape` layering, `/` search focus, `?` shortcuts popover, MiniMap toggle, slide-jump picker, and 1-hop hover dimming, and saves light and dark PNGs to `.verify-artifacts/`. | Headless Chromium, `file://` CORS, OS media queries, DOM layout & events | `030-visual-verify.mjs` exits 0 and writes `.verify-artifacts/<id>.png`, `<id>-slide-1.png`, and dark-mode snapshots. |
| Reviewer checking interactive features in the delivered file | `npm run check:navigation` | Each scenario runs on its own `file://` page. Reveal steps move forward and back with a still camera, and upcoming cards stay hidden, unfocusable, and unclickable. A line in `showEdges` waits for its own step. Drill-down opens a linked diagram and Back restores the slide and step. The guided tour runs to its end. Page addresses reopen a position and survive bad input. The info popup shows safe links and licenses and closes by layer, the built HTML carries the credit and every license text, and the bottom bars never overlap while the drawer is open. | Headless Chromium, DOM events, packaged HTML | `050-navigation-verify.mjs` exits 0; run on every UI, build, or diagram change. |
| Reader who wants a printed copy | `npm run check:export` | Every deck and one plain diagram export to real PDF files. Each page holds selectable text, its slide title, and exactly the cards of that slide, with all steps revealed and no controls. | Playwright print & filesystem | `060-export-verify.mjs` exits 0; runs inside `npm run verify`. |

## Cadence and Triggers

- **Fast checks (every edit):** `npm run check:structure`, `npm run check:schema`, and `npm run check:unit`.
- **Delivered-artifact check (every diagram/UI/build change and before commit):** `npm run verify`.
- **Documentation asset refresh (whenever UI visuals or sample diagrams change):** `npm run capture:docs` after `npm run build`.

## Known Limits and Manual Verification Gates

- **Edge-label-on-edge collisions:** `030-visual-verify.mjs` checks node, appendix, group-bound, and header-truncation geometry, not orthogonal edge segments crossing edge labels. Always open `.verify-artifacts/<diagram-id>.png` visually after authoring or layout changes.
- **Two-click cold start:** Starting from root [../README.md](../README.md), a zero-context reader reaches decisions, authoring rules, user guide, tool comparison, and this verification suite in at most two clicks and runs `npm run verify`.

- **Deleted samples:** `check:navigation` drives the bundled samples. It names and skips each scenario whose sample is missing.

## Contents

- [AGENTS.md](AGENTS.md) — Verification rules and completion gate.
- [010-structure-check.mjs](010-structure-check.mjs) — Numbering, paired-file, link, anchor, diagram-index, and banner checker.
- [020-schema-check.mjs](020-schema-check.mjs) — Diagram JSON schema, handle integrity, nesting, bounds, and copy-cap validator.
- [030-visual-verify.mjs](030-visual-verify.mjs) — Playwright `file://` runtime, zero-network, non-truncation, interaction, overlap, and PNG snapshot check.
- [040-regression-tests.mjs](040-regression-tests.mjs) — Built-in `node:test` unit and contract regression suite.
- [050-navigation-verify.mjs](050-navigation-verify.mjs) — Playwright scenarios for interactive features, run on parallel pages.
- [060-export-verify.mjs](060-export-verify.mjs) — Exports real PDF files and checks their pages, cards, and text.

## Navigation

- Parent: [../README.md](../README.md)
- Governance plan: [../010-docs/010-plan.md](../010-docs/010-plan.md)
- Diagrams: [../030-diagrams/README.md](../030-diagrams/README.md)
