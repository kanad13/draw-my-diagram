# Diagram Authoring Contract (`030-diagrams/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `030-diagrams/`.

## Scope Guard

- Keep only diagram JSON files (`NNN-<kebab-name>.json`), [010-schema.json](010-schema.json), and this folder's `README.md`/`AGENTS.md` here. Never add `.tsx` components, icon files, or custom CSS per diagram.

## Starting a Clean User Workspace

- [README.md](README.md) marks each **bundled sample** that ships with this repository. Index your own diagrams there without that label. The viewer opens the file with the lowest number first. `090-smoke-fixture.json` also serves as the compact reference that uses every primitive.
- `dist/index.html` is gitignored and rebuilt from scratch from `030-diagrams/*.json` on every `npm run build` or `npm run verify`. Deleting `dist/` manually is safe but not required.
- When a user clones this repository to author their own project's diagrams, confirm whether they want to:
  1. Create a new Git branch first so `main` stays clean for upstream updates.
  2. Delete the bundled samples, once at least one custom diagram exists.
- When you delete a sample:
  - Remove its entry from [README.md](README.md) and every link to it in this file, so `npm run check:structure` passes.
  - Remove any `opensDiagram` that names it from the remaining files.
  - Expect `npm run check:navigation` to skip the scenarios that need it and name them in its output.
  - Do not run `npm run capture:docs`. That script needs every bundled sample.

## Choose the Outcome

Decide what to build from the user's own words before you write any JSON. Users describe a goal and rarely name a feature.

| The user says something like | Build | JSON to write |
| :--- | :--- | :--- |
| "draw", "map", "document", "reference", "how it fits together" | **Diagram** | No `slides` |
| "a diagram I can also present", "for the wiki and the meeting" | **Diagram plus deck** | `slides`, and leave out `initialView` |
| "present", "slides", "deck", "walk them through" | **Deck** | `slides` and `"initialView": "slides"` |
| "one piece at a time", "build it up", "step by step", "don't show it all at once" | **Revealing deck** | A deck whose slides use [`steps`](#reveal-steps) |
| "click for detail", "zoom into", "start simple, then go deeper" | **Linked diagrams** | One file per level, joined by [`opensDiagram`](#links-between-diagrams) |

- **Do not add extras:** Use `steps` or `opensDiagram` only when the user's words ask for them. An ordinary deck shows each slide complete.
- **Default:** Without a hint, build a **Diagram** and offer a deck in your closing message. Edit this line to change the default for your repository.
- **Decide, then say so:** State the choice and the reason in one line before you build. For example: "Building a revealing deck, because you said 'one piece at a time'."
- **Ask only when it matters:** Ask one question when the words fit two outcomes that look clearly different. Otherwise decide, because the user can redirect you after your one-line statement.
- **Combine outcomes:** A request can need several rows. "Present it step by step and let people click into payments" needs a revealing deck plus a linked diagram.
- **PDF requests:** Build the diagram or deck first, then run `npm run export:pdf -- <diagram-id>` and give the user the path `exports/<diagram-id>.pdf`.
- **Follow the strongest words:** An explicit request, such as "no slides", overrides every row.

## Deterministic Authoring Workflow

Choose the outcome above, then follow these five steps in order for every new or edited diagram:

1. Create or edit `030-diagrams/<NNN>-<kebab-name>.json` (increments of ten; `id` must match the filename stem, pattern `^[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*$`).
2. Add or update the diagram's one-line entry in [README.md](README.md).
3. Run `npm run layout -- <diagram-id>` (e.g., `npm run layout -- 030-ticket-management`) to compute deterministic `(x, y)` coordinates, node sizes, and `labeledGroup` bounding boxes for only that diagram via offline `elkjs`. Run bare `npm run layout` only when intentionally re-laying out every diagram.
4. Run `npm run verify` to check structure, schema, single-file `vite build`, zero external requests, zero overlaps, and group containment.
5. Open `.verify-artifacts/<diagram-id>.png` visually (read the image) and check readability, edge-label-on-edge collisions, group corner-label truncation, and edge balance. Automated geometry checks catch node, appendix, and group-bound overlaps—not edge-label collisions—so visual inspection is mandatory. Fix issues in JSON, then re-run steps 3–4 until clean.

## Identifiers and Top-Level Fields

- **Document `id`:** Required, unique, matches filename stem (`^[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*$`, e.g., `030-ticket-management`).
- **Document `madeWith`:** Optional credit for the tool. `npm run layout` writes it; never type or edit it by hand.
- **Document `title`:** Required, 2–64 characters.
- **Document `subtitle`:** Optional, ≤120 characters (shown next to the dropdown switcher).
- **Document `direction`:** Required, `"LR"` (left-to-right pipelines, escalation tiers, failover flows) or `"TB"` (top-down hierarchies).
- **Document `initialView`:** Optional, `"overview"` (default, fits the whole canvas) or `"slides"` (opens directly on Slide 1; requires `slides`).
- **Document `slides`:** Optional non-empty array of `{ id, title, targetIds, caption?, steps? }` camera stops for step-by-step presentations. Every `targetId` must match a node ID in `nodes`; targeting a `labeledGroup` automatically includes all descendants. In Slide View, non-active nodes and edges dim to `opacity: 0.06` and ignore clicks.
- **Slide `steps`:** Optional array of 2 or more `{ show, caption? }` entries that reveal the slide's nodes one step at a time. See [Reveal Steps](#reveal-steps).
- **Node `id`, `parentId`, edge `id`:** Required lowercase kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`). Node IDs and edge IDs must each be unique inside the diagram.

## Node Selection Matrix

| Node `kind` | Use When | Required Fields | Do Not Use For |
| :--- | :--- | :--- | :--- |
| `baseCard` | Concrete system, service, team step, queue, gateway, or decision point. | `id`, `kind`, `title` | Data table schemas, unbuilt future items, or outer containers. |
| `databaseSchema` | Persistent record, table, or payload contract whose fields connect to workflow steps. | `id`, `kind`, `title`, `fields` (`[{ name, type, handle? }]`) | Plain service boxes without typed fields. |
| `placeholder` | Planned, deferred, or future TBD capability (dashed border, muted style). | `id`, `kind`, `title` | Active production steps. |
| `labeledGroup` | Outer boundary grouping related nodes (cloud region, VPC, support tier, team lane). | `id`, `kind`, `title` | Leaf steps or cards that carry edges directly. |
| `textCard` | Plain-text bulleted card for slide-camera decks or concise contextual notes. | `id`, `kind`, `title`, `items` (`1–6` strings, `≤120` chars each) | Prose essays, Markdown tables, or code blocks. |

### Group Rules (`labeledGroup`)

- Assign child nodes using `"parentId": "<group-id>"`.
- Maximum **2 nested group levels**: `outerGroup -> innerGroup -> leaf` is valid; a third nested group (`g3 -> g2 -> g1`) or any cycle fails `020-schema-check.mjs`.
- Never connect an edge directly to a `labeledGroup`; always connect to concrete child nodes inside the group.
- Optional `"labelPosition"`: `"top-left"` (default), `"top-right"`, `"bottom-left"`, or `"bottom-right"`.

### Utility Support by Node Kind

Not every node kind renders every optional utility. Use only supported fields to avoid dead metadata:

| Field | `baseCard` | `databaseSchema` | `placeholder` | `labeledGroup` | `textCard` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `subtitle`, `tag`, `tone`, `details` | Renders | Renders | Renders | Renders | Renders |
| `status` | Renders | Renders | Ignored on card | Ignored on card | Renders |
| `appendix` | Renders | Renders | Renders | Ignored on card | Renders |
| `tooltip` | Renders (hover) | Renders (hover) | Renders (hover) | Ignored on card | Renders (hover) |
| `metric` | Renders | Used by `edgeWithNodeData` & drawer (not shown on table card) | Ignored on card | Ignored on card | Used by `edgeWithNodeData` & drawer |
| `handles` | Renders (defaults to `in`/`out`) | Prefer field `handle` flags (`overflow-hidden` clips outside handle chrome) | Renders (defaults to `in`/`out`) | Ignored | Renders (defaults to `in`/`out`) |
| `items` | Ignored | Ignored | Ignored | Ignored | Required (`1–6` bullets) |
| `fields` | Ignored | Required | Ignored | Ignored | Ignored |
| `labelPosition` | Ignored | Ignored | Ignored | Renders | Ignored |

## Copy Guidelines and Schema Hard Caps

Keep diagrams scannable by aiming for the **recommended target**; `010-schema.json` and `020-schema-check.mjs` reject values exceeding the **enforced hard cap**.

| Field | Recommended Target | Enforced Hard Cap |
| :--- | :--- | :--- |
| `doc.title` | 2–5 words | 2–64 chars |
| `doc.subtitle` | ≤12 words | ≤120 chars |
| `node.title` | ≤5 words | 1–64 chars; ≤8 words on non-group nodes |
| `node.subtitle` | ≤8 words | ≤80 chars |
| `node.tag` | 1–2 uppercase words (`AWS`, `L1`) | ≤16 chars |
| `appendix.text` | ≤3 words (`SLA 15m`, `RPO < 1m`) | 1–40 chars |
| `tooltip` | 1 short sentence | ≤160 chars |
| `metric` | 1 short value (`p99 42ms`, `SLA 4h`) | ≤24 chars |
| `handle.id` | Short slug (`ok`, `breach`) | 1–40 chars, unique per node |
| `handle.label` | ≤8–12 chars (keeps cards compact; viewer dynamically expands side padding up to the 18-char cap) | ≤18 chars (required on `labeled` handles) |
| `handle.actionNote` | 1–2 sentences | ≤400 chars (required on `button` handles) |
| `schemaField.name` / `type` | Snake-case column / short type | `name` 1–32 chars (unique per node); `type` 1–24 chars |
| `edge.label` | 1–3 words | ≤28 chars |
| `edge.buttonLabel` | ≤18 chars | ≤24 chars (`edgeWithButton` requires `buttonLabel` or `label`, plus `details`) |
| `edge.durationSec` | `1.6`–`4.0` | `0.6`–`10` |
| `textCard.items` | 2–4 concise bullets | 1–6 items, each 1–120 chars |
| `slide.title` / `slide.caption` | Short title / 1 sentence | `title` 1–64 chars; `caption` 1–180 chars |
| `step.caption` | 1 sentence on what the new nodes add | 1–180 chars |

## Reveal Steps

Add `steps` to a slide to build its picture one part at a time:

```json
{
  "id": "request-path",
  "title": "Request Path",
  "targetIds": ["web-app", "api", "orders-db"],
  "steps": [
    { "show": ["web-app"], "caption": "A customer submits an order." },
    { "show": ["api"], "caption": "The API checks and prices the order." },
    { "show": ["orders-db"], "caption": "The database stores the order." }
  ]
}
```

- **Opening state:** The slide opens on step 1. A target that no step lists shows from the start.
- **List each node once:** Revealed nodes stay visible, so each step names only the nodes it adds.
- **Targets first:** Every node in `show` must also be in the slide's `targetIds`, directly or through a targeted group.
- **Lines follow cards:** An edge appears when both of its nodes are visible. List only the edges that must wait.
- **Late lines:** Add `showEdges` with edge IDs when a line must appear after its cards, such as a reply. A step can hold only `showEdges`: `{ "showEdges": ["reply"], "caption": "The bank approves the payment." }`.
- **Groups:** Listing a `labeledGroup` reveals its cards too. Never list a card in an earlier step than its group. To show an empty frame first, list the group in an early step and its cards in later steps.
- **Captions:** A step caption replaces the slide caption during that step.
- **Size:** Target about 6 nodes or fewer per slide, because the camera frames all targets from the first step.
- **Shape:** Keep a single row to 3 or 4 cards. A longer row shrinks the text, so pin the cards in two rows or split the slide.

[050-incident-walkthrough.json](050-incident-walkthrough.json) uses `steps` on its second slide. The last slide of [020-guided-tour.json](020-guided-tour.json) uses `showEdges`.

## Links Between Diagrams

Set `opensDiagram` on a node to open another diagram file when a reader wants more detail:

```json
{ "id": "payments", "kind": "baseCard", "title": "Payments", "opensDiagram": "040-payments-detail" }
```

- **Target:** Use the `id` of another file in this folder. Create that file in the same change, because the schema check rejects a missing target.
- **Every node kind** accepts `opensDiagram`, including `labeledGroup`.
- **No return link needed:** The viewer shows a `Back to` button and restores the reader's slide and step.
- **Overview first:** Keep the parent diagram readable on its own. Move extra detail into the linked file instead of repeating it.
- **When to use `details` instead:** Put a few sentences about one node in `details`. Use `opensDiagram` when the detail needs its own nodes and lines.

[030-ticket-management.json](030-ticket-management.json) links its `l3-sre-oncall` card to [050-incident-walkthrough.json](050-incident-walkthrough.json).

## Utility Guidance

- **`status`:** Closed enum `none`, `idle`, `active`, `loading`, `success`, `warning`, `error`. Use it only when a card shows the state of a running system. Omit it on business slides, process steps, and plans, because the card prints labels such as `IDLE` and `HEALTHY`. Keep pulsing states (`active`, `warning`, `error`) to roughly 40% of nodes or fewer so motion stays calm.
- **`appendix`:** External pill attached outside `{ position, text }`. Prefer `"bottom"` for cards inside a `labeledGroup` (to clear top corner labels), `"top"` or `"bottom"` for `textCard` slides (Slide View caps auto-zoom at `1.75` so both clear the `top-center` banner and compact `bottom-center` bar), and `"top"` or `"bottom"` on ungrouped `LR` cards (to clear horizontal edges).
- **`tooltip`:** One-sentence hover note.
- **`details`:** Non-empty string or non-empty string array rendered in the click drawer. Put runbooks, owners, SLAs, and failover criteria here instead of crowding card titles.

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

Each entry in `handles` is an object:

```json
{ "id": "ok", "type": "source", "position": "right", "kind": "labeled", "label": "resolved" }
```

- Required keys: `id` (unique per node), `type` (`"source"` | `"target"`), `position` (`"left"` | `"right"` | `"top"` | `"bottom"`).
- Optional keys: `kind` (`"base"` default | `"labeled"` | `"button"`), `label`, `actionNote`.
- If a `baseCard`, `placeholder`, or `textCard` omits `handles`, the viewer creates default `in` (`target`) and `out` (`source`) handles matching `direction` (`LR`: left/right; `TB`: top/bottom).

| Handle `kind` | Use When | Mandatory Rule |
| :--- | :--- | :--- |
| `base` | Single linear input or output port. | Default choice for pass-through links. |
| `labeled` | Node has 2+ outgoing or incoming branches (`ok`/`breach`, `read`/`write`). | `label` required; rendered inside the card edge. |
| `button` | Port triggers a notable policy, handoff, or escalation worth inspecting directly. | `actionNote` required; optional short `label` (defaults to `+`). |

### Handle ID Matching (Strict)

- Every `sourceHandle` on an edge must match a `source` handle `id` on the source node (or `<field.name>-out` for a `databaseSchema` field with `handle: "source"` or `"both"`, or the default `"out"` described above).
- Every `targetHandle` on an edge must match a `target` handle `id` on the target node (or `<field.name>-in` for a `databaseSchema` field with `handle: "target"` or `"both"`, or the default `"in"` described above).

### Replies and Return Paths

An `LR` line that runs back to an earlier card starts on the right and crosses other lines. Give each reply its own ports on the bottom of both cards:

```json
{
  "nodes": [
    {
      "id": "shop",
      "kind": "baseCard",
      "title": "Shop",
      "handles": [
        { "id": "out", "type": "source", "position": "right" },
        { "id": "reply-in", "type": "target", "position": "bottom" }
      ]
    },
    {
      "id": "bank",
      "kind": "baseCard",
      "title": "Bank",
      "handles": [
        { "id": "in", "type": "target", "position": "left" },
        { "id": "reply-out", "type": "source", "position": "bottom" }
      ]
    }
  ],
  "edges": [
    { "id": "ask", "source": "shop", "sourceHandle": "out", "target": "bank", "targetHandle": "in", "label": "charge card" },
    { "id": "reply", "source": "bank", "sourceHandle": "reply-out", "target": "shop", "targetHandle": "reply-in", "label": "approved", "dashed": true }
  ]
}
```

- **Order nodes as people read them:** The layout keeps the first node in `nodes` first when a reply forms a loop.
- **List every port you use:** `handles` replaces the default `in` and `out` ports.
- **Use `"left"` and `"right"` in `TB` diagrams** for replies instead of `"bottom"`.
- **One line per pair of ports:** The schema check rejects a second edge between the same two ports, because one line would hide the other.

## Edge Selection Matrix

All edges accept optional `tone` (closed tone enum), `dashed` (`boolean`), `label`, and `details`.

| Edge `kind` | Use When | Restraint & Enforced Rule |
| :--- | :--- | :--- |
| `standard` | Static dependency, ownership, fallback, or simple progression. | Default choice; add concise `label` when direction alone is unclear. |
| `animatedSvg` | Live runtime traffic, active replication, or active escalation path. | Keep roughly 20–45% of edges animated so motion stays meaningful; never animate every edge. |
| `edgeWithButton` | Connection carries an important rule, protocol, SLA, or failover policy. | **Enforced:** requires `details` and at least one of `buttonLabel` or `label`. |
| `edgeWithNodeData` | Reader benefits from seeing live endpoint handoff values (`metric` or `status`). | **Enforced:** both `source` and `target` nodes must define `metric` or non-`none` `status`. |

## Layout and Pinning Rules

- Leave `position`, `width`, and `height` unset when adding new nodes, then run `npm run layout -- <diagram-id>` so `elkjs` assigns deterministic spacing.
- On multi-tier escalation or active-passive failover graphs where pure unpinned `elkjs` creates long horizontal chains or cross-tier crossings, pinning **top-level** node/group `(x, y)` coordinates (`"pinned": true`) while leaving `width`/`height` and inner children unpinned for `010-layout.mjs` to size is the recommended pattern.
- For single-node `labeledGroup` containers, keep corner `subtitle` concise (≤3 words) so headers stay balanced.
- For a cross-tier branch that would otherwise pass behind middle cards (like a policy bypass from an intake node to a far-right node), route its `sourceHandle` on `"bottom"` or `"top"` rather than `"right"`.
- Never place a child outside its parent `labeledGroup` box (`020-schema-check.mjs` checks raw JSON child bounds).

## Valid Reference Fixture

See [090-smoke-fixture.json](090-smoke-fixture.json) for a compact working example exercising every node kind, utility, handle kind, and edge kind.

## Articulation

- **Articulation:** Write diagram titles, labels, tooltips, and drawer `details` in crisp, active present-tense engineering English (~Fog 10; everyday words over jargon) per root [AGENTS.md](../AGENTS.md).
