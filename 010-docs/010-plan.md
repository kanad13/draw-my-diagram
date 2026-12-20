# Active Plan

Goal: Deliver DrawMyDiagram with its full typography-first React Flow component library, closed authoring contract, offline `elkjs` layout script, Playwright `file://` verification suite, and two sample diagrams authored and validated by smaller models.
Acceptance: `npm run layout && npm run verify` exits 0 across `020-smoke-fixture.json`, `030-ticket-management.json`, and `040-multi-cloud-deployment.json`; `dist/index.html` is a single self-contained offline file with zero external network requests; cold-audit checks pass; all PNG snapshots in `.verify-artifacts/` show zero overlaps and clean readability.
Next action: Install project dependencies (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`) and implement `020-app/`, `030-diagrams/010-schema.json`, `040-scripts/010-layout.mjs`, and `090-tests/`.
Blockers: none
