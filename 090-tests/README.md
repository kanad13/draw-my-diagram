# Verification Suite (`090-tests/`)

## Purpose

Defines the executable checks and manual gates that prove repository structure, diagram contracts, offline single-file HTML integrity, zero external network usage, and clean visual layout.

## Start Here

Run the canonical suite from the repository root:

```bash
npm run verify
```

## Workflow Verification Map

| Caller and Start | Action | Expected Result | Evidence & Trigger |
| :--- | :--- | :--- | :--- |
| Maintainer or agent at root | `npm run check:structure` | All directories/curated `.md` files use ten-step numbering, every folder carries `README.md` + `AGENTS.md`, and every relative Markdown link resolves. | `010-structure-check.mjs` exits 0; run after any file move or doc edit. |
| Authoring agent after editing `030-diagrams/*.json` | `npm run check:schema` | Every diagram matches `010-schema.json`, IDs are unique, handles match edges, groups respect depth 2, and coordinates exist. | `020-schema-check.mjs` exits 0; run before building. |
| Maintainer or agent before commit | `npm run build` | `tsc --noEmit` passes and Vite emits one self-contained `dist/index.html` with no split chunks. | Zero TS errors; single file in `dist/`. |
| Reviewer or agent verifying rendered output | `npm run check:visual` | Playwright loads `dist/index.html` via `file://`, blocks any non-`file://` request, asserts zero errors/overlaps/label collisions, exercises controls, and saves PNGs to `.verify-artifacts/`. | `030-visual-verify.mjs` exits 0 and writes `.verify-artifacts/<id>.png`. |

## Manual Verification Gates

- **Two-click cold start:** Starting from root [../README.md](../README.md), a fresh agent reaches [../010-docs/020-decisions.md](../010-docs/020-decisions.md), [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md), and [README.md](README.md) in at most two clicks and runs `npm run verify`.
- **Visual inspection:** Open every generated `.verify-artifacts/<diagram-id>.png` and verify readable contrast, clean edge paths, legible corner labels, and balanced animation density.

## Contents

- [AGENTS.md](AGENTS.md) — Verification rules and completion gate.
- [010-structure-check.mjs](010-structure-check.mjs) — Numbering, paired-file, and relative-link checker.
- [020-schema-check.mjs](020-schema-check.mjs) — Diagram JSON schema, handle integrity, and copy-cap validator.
- [030-visual-verify.mjs](030-visual-verify.mjs) — Playwright `file://` runtime, zero-network, interaction, overlap, and PNG snapshot check.

## Navigation

- Parent: [../README.md](../README.md)
- Governance plan: [../010-docs/010-plan.md](../010-docs/010-plan.md)
- Diagrams: [../030-diagrams/README.md](../030-diagrams/README.md)
