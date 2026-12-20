# Diagram Authoring Contract (`030-diagrams/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `030-diagrams/`.

## Scope Guard

- Keep only diagram JSON files (`NNN-<kebab-name>.json`), [010-schema.json](010-schema.json), and this folder's `README.md`/`AGENTS.md` here. Never add `.tsx` components, icon files, or custom CSS per diagram.

## Deterministic Authoring Workflow

Follow these five steps in order for every new or edited diagram:

1. Create or edit `030-diagrams/<NNN>-<kebab-name>.json` (increments of ten; `id` matches the filename stem, e.g., `030-ticket-management`).
2. Add or update the diagram's one-line entry in [README.md](README.md).
3. Run `npm run layout` to compute deterministic `(x, y)` coordinates, node sizes, and `labeledGroup` bounding boxes via offline `elkjs`.
4. Run `npm run verify` to check structure, schema, single-file `vite build`, zero external requests, zero overlaps, and group containment.
5. Open `.verify-artifacts/<diagram-id>.png` visually (read the image) and check readability, label collisions, and edge balance. Fix cramped labels or awkward branches in JSON, then re-run steps 3–4 until clean.

## Node Selection Matrix

| Node `kind` | Use When | Required Fields | Do Not Use For |
| :--- | :--- | :--- | :--- |
| `baseCard` | Concrete system, service, team step, queue, gateway, or decision point. | `id`, `kind`, `title` | Data table schemas, unbuilt future items, or outer containers. |
| `databaseSchema` | Persistent record, table, or payload contract whose fields connect to workflow steps. | `id`, `kind`, `title`, `fields` (`[{ name, type, handle? }]`) | Plain service boxes without typed fields. |
| `placeholder` | Planned, deferred, or future TBD capability (dashed border, muted style). | `id`, `kind`, `title` | Active production steps. |
| `labeledGroup` | Outer boundary grouping related nodes (cloud region, VPC, support tier, team lane). | `id`, `kind`, `title` | Leaf steps or cards that carry edges directly. |

### Group Rules (`labeledGroup`)

- Assign child nodes using `"parentId": "<group-id>"`.
- Never exceed nesting depth 2 (no group inside a group inside a group).
- Never connect an edge directly to a `labeledGroup`; always connect to concrete child nodes inside the group.
- Use `"labelPosition": "top-left"` unless a visual conflict requires another corner.

## Node Utility Rules

| Field | Use When | Length & Restraint Cap |
| :--- | :--- | :--- |
| `status` | Node runtime/health state matters (`idle`, `active`, `loading`, `success`, `warning`, `error`). | Omit or `"none"` on neutral conceptual boxes. Reserve pulsing states (`active`, `warning`, `error`) for at most 40% of nodes. |
| `appendix` | Short external callout pill attached outside one edge (`{ position, text }`, e.g., `"SLA 15m"`, `"RPO < 1m"`). | Max 20 characters (≤3 words). Prefer `top` or `bottom` positions in `LR` diagrams so pills never collide with horizontal edges. |
| `tooltip` | Quick hover context explaining role or trigger without opening the drawer. | One concise sentence (≤120 characters). |
| `metric` | Single quantitative badge on the card (`"p99 42ms"`, `"SLA 4h"`, `"99.95%"`). Also read automatically by `edgeWithNodeData`. | Max 20 characters. |
| `details` | Full operational prose, SLAs, runbooks, owners, or failover criteria shown in the click drawer. | String or bullet array; put all long prose here instead of crowding `title` or `subtitle`. |

### Card Copy Caps

- `title`: Max 5 words (hard cap: 8 words enforced by `020-schema-check.mjs`).
- `subtitle`: Max 8 words.
- `tag`: Short uppercase monospace token (1–2 words, e.g., `AWS`, `L1`, `SCHEMA`, `FUTURE`).

## Semantic Tone Palette

Choose only from the closed `tone` enum (`neutral`, `blue`, `emerald`, `amber`, `rose`, `violet`):

| Tone | Meaning |
| :--- | :--- |
| `neutral` | Default, supporting infra, placeholders, or metadata records. |
| `blue` | Primary ingress, active compute, API/gateway, or core workflow path. |
| `emerald` | Healthy, resolved, standby-ready, or successful completion states. |
| `amber` | Queued, degraded, warning, SLA-risk, or retry/handoff states. |
| `rose` | Critical failure, P1 escalation, breach, or failover trigger. |
| `violet` | Data schemas, state stores, or governance/policy nodes. |

## Handle Rules

If a `baseCard` or `placeholder` omits `handles`, the viewer automatically renders one default `target` (`in`) and one default `source` (`out`) matching the diagram's `direction` (`LR`: left/right; `TB`: top/bottom).

| Handle `kind` | Use When | Mandatory Rule |
| :--- | :--- | :--- |
| `base` | Single linear input or output port. | Default choice for simple pass-through connections. |
| `labeled` | Node has 2+ outgoing or incoming branches (e.g., `ok`/`breach`, `read`/`write`, `yes`/`no`). | Mandatory when branching semantics differ; include short `label` (`<= 12` chars). |
| `button` | Port triggers a notable policy, handoff, or escalation worth inspecting directly. | Always provide `actionNote` so clicking the button shows meaningful detail. |

### Handle ID Matching (Strict)

- Every `sourceHandle` on an edge must match an existing `id` in the source node's `handles` (or `<field.name>-out` for a `databaseSchema` field with `handle: "source"` or `"both"`, or `"out"` if the source omits `handles`).
- Every `targetHandle` on an edge must match an existing `id` in the target node's `handles` (or `<field.name>-in` for a `databaseSchema` field with `handle: "target"` or `"both"`, or `"in"` if the target omits `handles`).
- When a `databaseSchema` connects to other nodes, declare `handle: "target"`, `"source"`, or `"both"` on the specific field rows and reference `<field.name>-in` / `<field.name>-out` on the edge.

## Edge Selection Matrix

| Edge `kind` | Use When | Restraint & Required Rule |
| :--- | :--- | :--- |
| `standard` | Static dependency, ownership, fallback, or simple progression. | Default choice; add concise `label` when direction alone is unclear. |
| `animatedSvg` | Live runtime traffic, active replication, or active escalation path. | Animate 20–45% of edges only—never every edge. Set `durationSec` between `1.6` and `4.0`. |
| `edgeWithButton` | Connection carries an important rule, protocol, SLA, or failover policy. | Provide short `buttonLabel` (≤18 chars) plus concrete `details` explaining the rule. |
| `edgeWithNodeData` | Reader benefits from seeing live endpoint handoff values (e.g., `metric` or `status`). | Use only when **both** source and target nodes define `metric` or non-`none` `status`. |

## Layout and Pinning Rules

- Set `direction: "LR"` for left-to-right pipelines, escalation tiers, and multi-cloud failover flows; set `direction: "TB"` for top-down hierarchies.
- Leave `position`, `width`, and `height` unset when adding new nodes, then run `npm run layout` so `elkjs` assigns deterministic spacing.
- Set `"pinned": true` only when intentionally locking a manual coordinate tweak captured from `DevTools` → `Copy Positions`.
- Never hand-edit overlapping coordinates to bypass `npm run layout`; adjust `handles`, `appendix.position`, or `direction` first.

## Valid Reference Fixture

See [020-smoke-fixture.json](020-smoke-fixture.json) for a compact working example using every node kind, utility, handle kind, and edge kind.

## Articulation

- **Articulation:** Write diagram titles, labels, tooltips, and drawer `details` in crisp, active present-tense engineering English (~Fog 10; everyday words over jargon) per root [AGENTS.md](../AGENTS.md).
