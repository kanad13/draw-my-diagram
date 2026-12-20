# Active Plan

Goal: Author and visually verify both sample diagrams (`030-ticket-management.json` and `040-multi-cloud-deployment.json`) via isolated smaller models, fixing any remaining instruction, schema, or layout friction discovered.
Acceptance: Both sample diagrams pass `npm run layout && npm run verify` with exit 0 and show crisp layout, legible labels, and zero overlaps in `.verify-artifacts/`.
Next action: Run isolated smaller-model authoring trial 1 for `030-diagrams/030-ticket-management.json`, visually inspect the rendered PNG, and repair any surfaced contract or layout issues.
Blockers: none
