# Active Plan

Goal: Validate DrawMyDiagram with a cold audit and author both sample diagrams (`030-ticket-management.json` and `040-multi-cloud-deployment.json`) via isolated smaller models, fixing any instruction, schema, or layout defects surfaced along the way.
Acceptance: All cold-audit checks pass or have confirmed defects repaired; both sample diagrams pass `npm run layout && npm run verify` and visual PNG inspection with zero overlaps, clean readability, and balanced edge routing.
Next action: Run `/cold-audit` on `HEAD` using isolated worktrees for cold-start navigation, fault-injection test integrity, and offline `file://` component fidelity checks.
Blockers: none
