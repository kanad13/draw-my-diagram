# Governance Folder Instructions (`010-docs/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `010-docs/`.

## Scope Guard

- Keep only cross-repository governance records here (`010-plan.md`, `020-decisions.md`, and cross-repo governance docs). Never place domain content, source code, or test suites in `010-docs/`.

## Rules for `010-plan.md`

- Keep `010-plan.md` strictly forward-looking: record only `Goal`, `Acceptance`, `Next action`, and `Blockers`.
- Delete completed tasks and migration notes once done; Git history holds completed work.
- `Acceptance` lists observable checks, and `Next action` is runnable with zero prior context.

## Rules for `020-decisions.md`

- Separate factual baseline constraints (`Project Context`, with a `Revisit context when` trigger) from active architectural or policy rules (`ADR-010`, `ADR-020`, … in increments of ten).
- Write every entry in **active present tense** as a live rule—never past-tense changelogs.
- Omit `Status: Accepted` flags and superseded tombstones; every record in this file is active. Edit a rule in place when refining it, and replace or remove it in place when retired (Git preserves prior decisions).
- Structure every ADR with exactly three subsections: `Selected approach`, `Rejected approaches`, and `Revisit when`.
- Do not repeat formatting or directory conventions already owned by `AGENTS.md`.
- **Articulation:** Write for maintainers and zero-context agents in short, direct active sentences (~Fog 10; everyday words over jargon) per root [AGENTS.md](../AGENTS.md).
