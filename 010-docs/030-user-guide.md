# DrawMyDiagram User Guide

DrawMyDiagram helps you keep architecture diagrams and walkthrough decks current as your systems change. Your AI coding agent edits strict JSON files, automated checks verify the layout, and the viewer compiles into one offline `dist/index.html` file.

- **Find your topic:**
  - [Install and open the viewer](#1-install-and-open-the-viewer)
  - [Choose a diagram, deck, reveal, or linked diagrams](#2-choose-your-outcome)
  - [Zoom, search, share a position, and use shortcuts](#5-explore-and-inspect-diagrams)
  - [Move cards and keep their positions](#6-adjust-and-pin-layouts-with-devtools)
  - [See every building block and a sample of each](#7-visual-building-blocks)
  - [Fix a problem](#8-troubleshooting)

## 1. Install and Open the Viewer

Build the viewer once on a fresh clone, then open the single HTML file in any modern browser.

- **Build from a fresh clone:**
  - Install dependencies with `npm install` (requires [Node.js](https://nodejs.org) 20 or newer, which includes `npm`).
  - Compile the offline viewer with `npm run build`.
  - Double-click `dist/index.html` in Finder or File Explorer to open the viewer with no server.
  - Run `npm run dev` if you want a local dev server with live reload while editing.
- **Switch between diagrams:**
  - Use the top-left **Select diagram** dropdown to switch between bundled diagrams.
  - The viewer opens the diagram with the lowest file number first. In a fresh clone, that is the **Guided Tour**.
  - Standard diagrams open in Overview mode fitted to your browser window.
  - Diagrams configured as slide decks open directly on Slide 1 with inactive elements dimmed.
  - Rebuild after any diagram change by running `npm run verify`.

![Ticket Management & Escalation diagram in DrawMyDiagram](010-assets/010-ticket-management.png)

![First slide of the Guided Tour](010-assets/070-guided-tour.png)

## 2. Choose Your Outcome

Tell your AI agent what you want in your own words. You never need to name a feature or a file format. The agent picks an outcome from your words and states the choice in one line before it builds.

| Outcome | What to say | What you get | How to use it | Sample to try |
| :--- | :--- | :--- | :--- | :--- |
| **Diagram** | *"Draw how our order system fits together."* | One interactive canvas | Pan, zoom, search, and select cards | Multi-Cloud Active-Passive Deployment |
| **Diagram plus deck** | *"Draw our order system. I also want to present it."* | A canvas that opens in full, with slides ready | Select **Present Slides** | Any deck sample, after you select **Overview** |
| **Deck** | *"Make slides that walk the team through the outage."* | A presentation that opens on slide 1 | Press **Next** or `ArrowRight` | Incident Walkthrough Deck |
| **Revealing deck** | *"Explain the outage one piece at a time."* | Slides that show cards step by step | Press **Next** to reveal, **Prev** to undo | Incident Walkthrough Deck, slide 2 |
| **Linked diagrams** | *"Start simple, and let people click into payments for detail."* | A card that opens a second diagram | Select **Open**, then **Back to** | Ticket Management & Escalation, L3 SRE On-Call card |

- **Add a printed copy:**
  - Ask for a PDF of any outcome: *"Export it as a PDF."*
- **Combine outcomes:**
  - Ask for several at once: *"Present checkout step by step, and let people click into payments."*
- **Correct the choice:**
  - Reply in plain words, such as *"no slides, just the diagram"*.
- **Change the default:**
  - Without a hint, the agent builds a diagram and offers a deck.
  - Edit the **Default** line in [the authoring rules](../030-diagrams/AGENTS.md#choose-the-outcome) to change this for your repository.
- **Learn by doing:**
  - Open the viewer and follow the **Guided Tour**. It uses a reveal and a linked diagram.

## 3. Create and Update Diagrams with an AI Agent

You do not need to hand-edit JSON coordinates. Open this repository with your AI coding agent and describe the system or change in plain English.

- **Start a clean workspace for your project:**
  - Create a new Git branch to keep `main` clean for upstream updates.
  - Bundled samples in `030-diagrams/` show every feature in a working file.
  - Ask your agent to delete the samples after you add your first diagram. The [cleanup steps](../030-diagrams/AGENTS.md#starting-a-clean-user-workspace) cover the links to them.
  - Every build overwrites `dist/index.html` from `030-diagrams/`, so manual HTML deletion is optional.
- **Example prompts:**
  - Create a diagram: *"Draw our incident process: alert detection, triage, root cause, an action-item table, and a timeline we plan to add later."*
  - Sync after a code change: *"Update `030-ticket-management` to add a P2 escalation warning on L2 Engineering and slow down the P1 animation."*
  - Add a deck: *"Let me present the multi-cloud diagram in four slides: ingress, AWS primary, GCP standby, and future Azure DR."*
  - Add a reveal: *"On the AWS slide, show one card at a time."*
  - Delay a reply: *"Show the bank's answer only after the request."*
  - Add a link: *"Let people click the database card to see its replication setup."*
  - Lock a manual adjustment: *"Apply these coordinates from DevTools to `040-multi-cloud-deployment` and re-verify."*
- **What happens behind the scenes:**
  - The agent edits `030-diagrams/<NNN>-<kebab-name>.json` using the rules in [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md) and [../030-diagrams/010-schema.json](../030-diagrams/010-schema.json).
  - The agent indexes the new file in [../030-diagrams/README.md](../030-diagrams/README.md).
  - The agent runs `npm run layout -- <diagram-id>` to compute box sizes and positions offline with `elkjs`.
  - The agent runs `npm run verify` to check structure, schema, unit tests, packaging, network isolation, and overlaps.
  - The agent opens the verification snapshot in `.verify-artifacts/` to check edge-label spacing and rebuilds `dist/index.html`.

## 4. Present Walkthroughs with Slide View

Slide View turns any diagram into a camera-guided presentation on the same canvas. You explain a system step by step without building a separate slide deck that goes stale.

- **Navigate a deck:**
  - Decks with `slides` show a fixed-width bottom-center bar with **Prev**, the `1 / N` slide counter, **Next**, and **Overview** / **Present Slides**.
  - Click the `1 / N` button to open the slide-jump picker and jump straight to any slide.
  - Read the active slide title and optional one-sentence caption in the top-center banner while presenting.
  - Press `ArrowLeft` or `ArrowRight` to step through slides.
  - Press `Home` or `End` to jump to the first or last slide.
  - Press `Escape` to leave Slide View and return to the full Overview canvas.
- **Reveal cards step by step:**
  - Some slides build up in steps. The top banner shows **Step 1 of N**.
  - Press **Next** or `ArrowRight` to reveal the next cards and their lines.
  - Press **Prev** or `ArrowLeft` to undo the last step.
  - The camera stays still until the slide changes.
  - The MiniMap shows every card at all times, so presenters can see what comes next.
  - Try slide 2 of the **Incident Walkthrough Deck** sample.

![Incident timeline at step 2 of 3, with the third card still hidden](010-assets/080-reveal-steps.png)

- **How Slide View focuses attention:**
  - The camera zooms to frame each slide's target cards or groups, including all child nodes inside a targeted group.
  - Pair plain-text bullet cards with live sub-diagrams on the same slide.
  - Non-active nodes, edges, labels, and dots dim to 6% opacity and ignore clicks during playback.

![Incident Walkthrough Deck in Slide View](010-assets/050-slide-walkthrough.png)

- **Export a deck to PDF:**
  - Ask your agent: *"Export the incident deck as a PDF."*
  - Or run `npm run export:pdf -- 050-incident-walkthrough` yourself, then open `exports/050-incident-walkthrough.pdf`.
  - Run `npm run setup:browser` once first. It downloads the browser that writes the PDF.
  - Each slide becomes one page with every step revealed. A diagram without slides becomes one page.
  - You can select and search the text.

## 5. Explore and Inspect Diagrams

Cards stay compact so diagrams stay scannable. Supporting prose, runbooks, owners, and policy rules live one hover or click away.

- **Move around the canvas:**
  - Drag the blank canvas to pan.
  - Scroll or pinch to zoom.
  - Drag the **Zoom slider** (`-` / `+`) in the bottom-left bar for smooth zoom adjustments. The slider hides when the canvas is narrow.
  - Pick a preset (`50%`–`200%` or **Fit View**) from the zoom dropdown, or press `0` to fit the full diagram.
  - Click **Map** in the bottom-left bar to toggle the MiniMap (collapsed automatically on narrow screens).
  - Drag the highlighted frame inside the MiniMap to jump across wide diagrams.
- **Focus and search nodes:**
  - Hover a card in Overview mode to highlight its direct neighbors and dim unrelated elements.
  - Type a title, tag, subtitle, or node ID into **Search nodes... (/)** in the top bar (shortcut `/` or `Cmd/Ctrl+K`).
  - Pick a search match to center that card and open its details in the right drawer.
  - Press `Escape` while searching to close and blur the search box without leaving Slide View.
- **Open a linked diagram:**
  - A card with an **Open** button links to a more detailed diagram.
  - Select **Open** on the card, or **Open diagram** in the detail drawer.
  - Select **Back to** in the top-left corner, or press your browser's Back button, to return to the same slide and step.
  - Try the **L3 SRE On-Call** card in the **Ticket Management & Escalation** sample.

![Linked diagram with the Back to button in the top-left corner](010-assets/090-linked-diagram.png)

- **Share or bookmark a position:**
  - The page address records the diagram, view, slide, and step.
  - Copy the address to reopen the same position. Another person needs their own copy of the file or a hosted version.
- **Read attached details:**
  - Hover a card to read its one-line tooltip above the box. The **Guided Tour** has a card to try.
  - Click a card to open the right-side detail drawer.
  - Click a pill button on an edge (such as `mTLS policy`, meaning mutual TLS) to inspect the rule between two systems. Try it in the **Multi-Cloud** sample.
  - Click a port button inside a card (such as `auto-tag` in the **Ticket Management** sample) to inspect that trigger.

![Detail drawer opened from the mTLS policy edge button](010-assets/030-interactive-drawer.png)

- **Switch color themes:**
  - DrawMyDiagram defaults to your operating system appearance (`Theme: System`).
  - Click the theme button in the top bar to cycle `System`, `Light`, and `Dark`.
  - Theme preferences persist locally when your browser permits storage writes on `file://` URLs.

![Multi-Cloud Active-Passive Deployment in Dark Mode](010-assets/060-dark-mode.png)

- **Control motion and accessibility:**
  - Active traffic and escalation paths animate moving dots along the line.
  - Active and warning nodes pulse softly to signal live state.
  - DrawMyDiagram starts paused when your operating system enables **Reduce Motion** (`prefers-reduced-motion: reduce`).
  - Camera transitions switch to instant jumps while motion is paused.
  - Click **Pause Motion** or **Resume Motion** in the top bar to override motion during reviews or screen shares.
- **Keyboard shortcuts:**

| Key | Action |
| :--- | :--- |
| `/` or `Cmd/Ctrl+K` | Focus the node search box. |
| `0` | Fit the full diagram in view. |
| `ArrowLeft` / `ArrowRight` | Step to the previous or next reveal step or slide (ignored while typing in inputs). |
| `Home` / `End` | Jump to the first or last slide (ignored while typing in inputs). |
| `?` | Toggle the keyboard shortcuts popover. |
| `Escape` | Close the topmost layer in order: shortcuts or info popup → detail drawer → DevTools → Slide View. |

- **Find the creator, source, and licenses:**
  - Click **i** in the bottom-left bar to open the info popup.
  - Follow the links to the creator's website and the source repository.
  - Click **Show licenses** to read the license text of every package inside the file.

![Info popup with creator, source, version, and licenses](010-assets/100-info-popup.png)

## 6. Adjust and Pin Layouts with DevTools

Drag any box to test a layout adjustment in the browser. Browser drags do not save to disk automatically because `dist/index.html` runs offline with no backend.

- **Save manual positions:**
  - Click **DevTools** in the top bar to open the viewport and node-coordinates table.
  - Click **Copy Positions** inside `DevTools` to generate JSON with `"pinned": true`.
  - Copy from the automatic selectable text box if your browser blocks clipboard access on `file://`.
  - Paste that JSON to your agent and ask it to apply the positions. To edit by hand, copy `position` and `pinned` into the node with the same `id`.
  - Later layout runs keep every pinned position.

![Search results and DevTools panel with Copy Positions](010-assets/040-devtools-and-search.png)

## 7. Visual Building Blocks

DrawMyDiagram uses clean typography, borders, and six semantic tones—with zero icon packs—so every diagram reads uniformly across sessions. The **Ticket Management** and **Multi-Cloud** samples show most blocks. The **Component Smoke Fixture**, last in the dropdown, shows one of every card, port, and line kind, plus a group inside another group.

| Building Block | Role in a Diagram |
| :--- | :--- |
| **Base Card** | A concrete service, queue, gateway, decision step, or team action. Accepts optional tag, status dot, metric, appendix pill, tooltip, and drawer details. |
| **Database Schema** | A table or record contract with monospace `field` / `type` rows. Edges attach directly to individual columns (for example, `wal_lsn`, the write-ahead log position). |
| **Placeholder** | A dashed, muted card for planned or future capabilities so readers separate live systems from roadmap items. |
| **Labeled Group** | A soft dashed boundary for cloud regions, virtual private clouds (VPCs), or support tiers. Supports up to two nested group levels (`outerGroup -> innerGroup -> card`). |
| **Text Card** | A plain-text bulleted card (1–6 items) for slide-camera decks and concise notes with zero Markdown dependencies. |
| **Handles (Base, Labeled, Button)** | Connection ports on card sides. Labeled ports name branches (`ok` / `breach`); button ports open interactive notes when clicked. |
| **Edges (Standard, Animated, Button, Node Data)** | Lines connecting cards. Standard lines show static links; animated lines mark live flow; button lines expose policy details; node-data lines surface endpoint metrics. |

## 8. Troubleshooting

Check these fixes when a diagram looks off or a browser restricts `file://` behavior.

- **Diagram missing from the dropdown:**
  - Confirm the file lives directly in `030-diagrams/`, ends in `.json`, and matches `NNN-<kebab-name>.json`.
  - Run `npm run check:schema` to catch contract errors before rebuilding `dist/index.html`.
- **Line cuts through a card or badge:**
  - Confirm the agent ran `npm run layout -- <diagram-id>`.
  - Route a connection that jumps across middle cards from `"top"` or `"bottom"` instead of `"right"`.
  - Pin top-level groups while letting `npm run layout` size child cards automatically.
- **Browser blocks clipboard or inline modules on `file://`:**
  - Use the inline text area that appears automatically when clipboard copy fails in `DevTools`.
  - Test in current Chrome or Edge, or run `npx vite preview` if enterprise policy blocks inline modules on `file://`.
- **Extend the viewer or refresh screenshots:**
  - Follow [../020-app/README.md](../020-app/README.md#architecture-and-how-to-extend) to add a node, edge, or control type.
  - Run `npm run build && npm run capture:docs` to refresh screenshots after UI or sample diagram changes.
