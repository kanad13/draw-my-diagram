# Diagrams & Authoring Contract (`030-diagrams/`)

## Purpose

Holds every diagram file, the schema that they follow, and the rules for writing them.

## Start Here

Read [AGENTS.md](AGENTS.md) and [010-schema.json](010-schema.json) before creating or modifying any diagram JSON file.

## Contents

- [AGENTS.md](AGENTS.md): How to choose an outcome, write each field, and check the result.
- [010-schema.json](010-schema.json): Closed JSON Schema validating every diagram file.
- [020-start-here-pizza-order.json](020-start-here-pizza-order.json): Bundled sample: five-slide real-world flow showcase in a compact 2-row grid covering reveal steps, details, linked diagrams, zoom, search, nested groups, and every building block. The viewer opens it first.
- [030-orders-data-model.json](030-orders-data-model.json): Bundled sample: entity-relationship schema (`customers`, `orders`, `order_items`, `payments`) opened from the `orders` table in `Start Here: Pizza Order`.
- [040-multi-cloud-deployment.json](040-multi-cloud-deployment.json): Bundled sample: an AWS region, its GCP standby, the failover rules between them, and a planned Azure region.
- [050-incident-walkthrough.json](050-incident-walkthrough.json): Bundled sample: a four-slide incident review with text cards, a timeline that reveals step by step, and a root-cause diagram.
- [090-smoke-fixture.json](090-smoke-fixture.json): Reference file for AI agents with one of every node, port, and edge kind, and a group that opens a diagram. Keep it when you delete the samples.

To delete the samples, follow [Starting a Clean User Workspace](AGENTS.md#starting-a-clean-user-workspace).

## Navigation

- Parent: [../README.md](../README.md)
- Viewer components: [../020-app/README.md](../020-app/README.md)
- Offline layout script: [../040-scripts/README.md](../040-scripts/README.md)
- Verification suite: [../090-tests/README.md](../090-tests/README.md)
