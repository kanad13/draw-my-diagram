# Diagrams & Authoring Contract (`030-diagrams/`)

## Purpose

Holds every diagram file, the schema that they follow, and the rules for writing them.

## Start Here

Read [AGENTS.md](AGENTS.md) and [010-schema.json](010-schema.json) before creating or modifying any diagram JSON file.

## Contents

- [AGENTS.md](AGENTS.md): How to choose an outcome, write each field, and check the result.
- [010-schema.json](010-schema.json): Closed JSON Schema validating every diagram file.
- [020-guided-tour.json](020-guided-tour.json): Bundled sample: five-slide tour of the viewer that uses reveal steps and a linked diagram. The viewer opens it first.
- [030-ticket-management.json](030-ticket-management.json): Bundled sample: a support ticket on its way through three support levels, with a link to the incident deck.
- [040-multi-cloud-deployment.json](040-multi-cloud-deployment.json): Bundled sample: an AWS region, its GCP standby, the failover rules between them, and a planned Azure region.
- [050-incident-walkthrough.json](050-incident-walkthrough.json): Bundled sample: a four-slide incident review with text cards, a timeline that reveals step by step, and a root-cause diagram.
- [090-smoke-fixture.json](090-smoke-fixture.json): Reference file with one of every node, port, and edge kind, and a group that opens a diagram. Keep it when you delete the samples.

To delete the samples, follow [Starting a Clean User Workspace](AGENTS.md#starting-a-clean-user-workspace).

## Navigation

- Parent: [../README.md](../README.md)
- Viewer components: [../020-app/README.md](../020-app/README.md)
- Offline layout script: [../040-scripts/README.md](../040-scripts/README.md)
- Verification suite: [../090-tests/README.md](../090-tests/README.md)
