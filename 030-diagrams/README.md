# Diagrams & Authoring Contract (`030-diagrams/`)

## Purpose

Holds all diagram source JSON files, the closed JSON schema, and the deterministic authoring playbook that governs how AI agents draw and revise diagrams.

## Start Here

Read [AGENTS.md](AGENTS.md) and [010-schema.json](010-schema.json) before creating or modifying any diagram JSON file.

## Contents

- [AGENTS.md](AGENTS.md) — Deterministic component-selection matrix, handle rules, animation restraint rules, and authoring workflow.
- [010-schema.json](010-schema.json) — Closed JSON Schema validating every diagram file.
- [020-guided-tour.json](020-guided-tour.json) — Bundled sample: five-slide tour of the viewer that uses reveal steps and a linked diagram. The viewer opens it first.
- [030-ticket-management.json](030-ticket-management.json) — Bundled sample: ticket intake, schema, tiered L1–L3 support groups, SLA breach escalation, resolution, and future Auto-Triage.
- [040-multi-cloud-deployment.json](040-multi-cloud-deployment.json) — Bundled sample: global Edge DNS failover, AWS primary region, GCP standby replica, mTLS/failover policies, and future Azure DR.
- [050-incident-walkthrough.json](050-incident-walkthrough.json) — Bundled sample: slide-camera walkthrough pairing plain-text `textCard` slides with a hybrid timeline and root-cause sub-diagram.
- [090-smoke-fixture.json](090-smoke-fixture.json) — Bundled sample and minimal reference fixture exercising every node, utility, handle, and edge kind.

To replace the samples with your own diagrams, follow [Starting a Clean User Workspace](AGENTS.md#starting-a-clean-user-workspace).

## Navigation

- Parent: [../README.md](../README.md)
- Viewer components: [../020-app/README.md](../020-app/README.md)
- Offline layout script: [../040-scripts/README.md](../040-scripts/README.md)
- Verification suite: [../090-tests/README.md](../090-tests/README.md)
