# DrawMyDiagram User Guide

DrawMyDiagram turns plain-language process descriptions into interactive, moderately animated diagrams compiled into one offline HTML file (`dist/index.html`). You keep all diagram data on your machine with zero web server and zero external network calls.

## 1. Quick Start (60 Seconds)

1. Open `dist/index.html` in any modern browser (double-click from Finder or File Explorer). On a fresh checkout where `dist/index.html` does not exist yet, run `npm install && npm run build` first.
2. Use the top-left **Select diagram** dropdown to switch between bundled diagrams.
3. Click any box, policy pill on a line, or port button inside a box to read full details in the right drawer.

To rebuild `dist/index.html` after changing a diagram, run:

```bash
npm run verify
```

---

## 2. Interactive Viewing Walkthrough

The viewer opens directly onto the full diagram fitted to your browser window.

![Ticket Management & Escalation diagram in DrawMyDiagram](010-assets/010-ticket-management.png)

### Navigate the Canvas

- **Pan and zoom:** Drag the blank canvas to pan, or scroll/pinch to zoom.
- **Zoom controls (bottom-left):** Drag the **Zoom slider** (`-` / `+`) for smooth adjustments, or pick a preset (`50%`–`200%`, or **Fit View**) from the zoom dropdown.
- **MiniMap (bottom-right):** Drag the highlighted frame inside the overview map to jump across wide multi-cloud or escalation flows.
- **Search nodes (top bar):** Type any title, tag, or node ID into **Search nodes...** and pick a match to center that box and open its details. In Slide View, picking a node on another slide automatically switches to that slide (or Overview).
- **Slide View (bottom-center pill, when present):** Decks defining `slides` show **Prev**, the active slide indicator, **Next**, an optional caption, and an **Overview** / **Present Slides** toggle. Use `ArrowLeft` and `ArrowRight` to step through slides (ignored while typing in inputs), or press `Escape` to return to Overview. Non-active nodes and edges dim to `6%` opacity and ignore clicks while presenting.

### Inspect Details Without Clutter

Cards stay compact so diagrams stay scannable. Supporting prose, runbooks, owners, and policy rules live one hover or click away:

- **Hover a card** to view its one-line tooltip above the box.
- **Click a card** to open the right-side detail drawer.
- **Click a pill button on an edge** (such as `mTLS policy` or `failover policy`) to inspect the rule or protocol between two systems.
- **Click a port button inside a card** (such as `auto-tag` or `auto-cutover`) to inspect that specific trigger.

![Detail drawer opened from the mTLS policy edge button](010-assets/030-interactive-drawer.png)

### Pause Animations

Active data streams, live traffic, and escalation paths show moving dots along the line, while active or warning nodes pulse softly. Click **Pause Motion** in the top bar during screen shares or focused reviews to freeze every animation at once; click **Resume Motion** to restart motion.

### Inspect Geometry and Save Manual Tweaks (`DevTools`)

Drag any box to test a layout adjustment in the browser. Because `dist/index.html` runs offline with no backend server, browser drags do not write back to disk automatically.

1. Click **DevTools** in the top bar to open the live viewport and node coordinates table.
2. Click **Copy Positions** inside `DevTools`. On `file://` URLs where browsers restrict clipboard access, a selectable JSON box appears automatically.
3. Paste that JSON into your diagram file (or hand it to your AI agent) with `"pinned": true` to lock those positions across future runs of `npm run layout`.

![NodeSearch filtering and DevTools panel with Copy Positions](010-assets/040-devtools-and-search.png)

---

## 3. Authoring Diagrams with an AI Agent

You do not need to hand-edit JSON coordinates. Open this repository with your AI coding agent and describe the process in plain English.

### Example Prompts

- **Create a new diagram:** *"Add a diagram `050-incident-postmortem.json` showing alert detection, triage, root-cause writeup, action-item tracking schema, and a future automated timeline placeholder."*
- **Update an existing diagram:** *"Update `030-ticket-management` to add a P2 escalation warning note on L2 Engineering and slow down the P1 escalation animation slightly."*
- **Lock a manual tweak:** *"Apply these coordinates from DevTools to `040-multi-cloud-deployment` and re-verify."*

### What Happens Behind the Scenes

1. The agent writes or edits `030-diagrams/<NNN>-<kebab-name>.json` following the rules in [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md) and [../030-diagrams/010-schema.json](../030-diagrams/010-schema.json).
2. The agent indexes the new file inside [../030-diagrams/README.md](../030-diagrams/README.md).
3. The agent runs `npm run layout -- <diagram-id>` to compute deterministic box sizes, corner-label clearance, and starting positions offline using `elkjs`.
4. The agent runs `npm run verify` to check folder rules, JSON contracts, unit regressions, the single-file build, zero network requests, overlap/truncation math, and interactive controls.
5. The agent opens `.verify-artifacts/<diagram-id>.png` visually to check edge-label spacing and readability, fixes any rough edges, and rebuilds `dist/index.html`.

---

## 4. Visual Building Blocks at a Glance

DrawMyDiagram uses clean typography, borders, and semantic colors—with no icon packs—so every diagram reads uniformly across sessions.

| Building Block | Role in a Diagram |
| :--- | :--- |
| **Base Card** | A concrete service, queue, gateway, decision step, or team action. Accepts optional tag, status dot, short metric, outer appendix pill, hover tooltip, and click details. |
| **Database Schema** | A persistent table or record contract with monospace `field` / `type` rows. Lines attach directly to individual columns (for example, `wal_lsn` replicating to a replica table). |
| **Placeholder** | A dashed, muted card for planned or future capabilities so stakeholders separate live systems from roadmap slots at a glance. |
| **Labeled Group** | A soft dashed boundary for cloud regions, VPCs, or support tiers. Supports up to two nested group levels (`outerGroup -> innerGroup -> card`). |
| **Text Card** | A plain-text bulleted card (`1–6` items) for slide-camera decks and contextual notes with zero Markdown dependencies. |
| **Handles (Base, Labeled, Button)** | Connection ports on card sides. Labeled ports name branches cleanly (`ok` / `breach`); button ports open interactive notes when clicked. |
| **Edges (Standard, Animated, Button, Node Data)** | Lines connecting cards. Standard lines show static dependencies; animated lines mark active runtime flow; button lines expose policy details; node-data lines surface endpoint metrics automatically. |

---

## 5. Troubleshooting and Maintenance

- **Diagram does not appear in the dropdown:** Confirm the file lives directly in `030-diagrams/`, ends in `.json`, matches `NNN-<kebab-name>.json`, and passes `npm run check:schema`.
- **A line cuts through a card or badge:** Check that the agent ran `npm run layout -- <diagram-id>`, move cross-tier bypass handles to `"top"` or `"bottom"`, or pin top-level tiers while keeping child cards auto-sized.
- **Browser blocks `dist/index.html` or DevTools clipboard copy:** Copy-to-clipboard falls back to an inline text area automatically. If a strict enterprise browser blocks inline ES modules over `file://`, test in current Chrome/Edge or serve `dist/` locally with `npx vite preview`.
- **Want to add a new node, edge, or control type:** Follow the extension steps in [../020-app/README.md](../020-app/README.md#architecture-and-how-to-extend).
- **Want to refresh guide screenshots after UI changes:** Run `npm run build && npm run capture:docs`.
