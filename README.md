# DrawMyDiagram

**Interactive architecture diagrams and walkthrough decks that your AI coding agent can maintain—delivered in one offline HTML file.**

Manual diagrams in draw.io or Excalidraw fall behind as fast-moving, AI-assisted codebases change. Text-only tools like Mermaid stay easy to diff in Git, but auto-layout limits spatial control and outputs static images. DrawMyDiagram gives your AI coding agent a strict, layout-verified JSON format to build and update interactive diagrams. You also get step-by-step walkthrough decks on the same canvas, so your presentation stays tied to the live diagram.

![Multi-Cloud Active-Passive Deployment in DrawMyDiagram](010-docs/010-assets/020-multi-cloud-deployment.png)

## What You Get

Every diagram compiles into one local HTML file you can open, inspect, and present without a server.

- **AI-maintained without manual box-nudging:**
  - Describe a system change in plain English, and your AI coding agent edits the diagram JSON file.
  - A closed JSON schema rejects invalid fields, bad handle names, and missing policy details before you view the file.
  - An offline layout script calculates box sizes and positions, so agents do not guess pixel coordinates.
  - Automated browser checks catch overlaps, clipped headers, and broken links before you share the result.
- **Interactive diagrams without visual clutter:**
  - Cards stay compact and text-first so complex architectures remain readable at a glance.
  - Click any card, edge policy button, or port button to read runbooks, owners, and limits in a side drawer.
  - Hover a card in Overview mode to dim unrelated boxes and highlight direct neighbors.
  - Search by title, tag, subtitle, or ID with `/` or `Cmd/Ctrl+K` to jump straight to any component.
  - Switch between `System`, `Light`, and `Dark` themes at any time.
  - Zoom with the slider or a preset, press `0` to fit everything, and select **Map** for a small overview of wide diagrams.
  - Press `?` to list every keyboard shortcut.
  - Pause motion during reviews or screen shares.
- **Built-in walkthrough presentations:**
  - Say what you want in plain words. Your agent picks a diagram, a deck, a step-by-step reveal, or linked diagrams.
  - Add camera stops to any diagram to step through a story without maintaining a separate slide deck.
  - Open a detailed diagram from a card, then go back to the same slide and step.
  - Reveal cards one step at a time while the camera stays still.
  - Pair plain-text bullet cards with live sub-diagrams on the same canvas.
  - Dim inactive nodes and edges to 6% opacity so viewers focus on the active slide.
  - Step through slides with `Prev`, `Next`, the slide-jump picker, or keyboard arrows.
- **Private, local, one-file delivery:**
  - Build output is a single offline `dist/index.html` file (about 605 KB with all bundled diagrams).
  - Double-click the file to open every diagram behind one switcher dropdown with zero web server.
  - Export any deck or diagram to a PDF with selectable text through one command.
  - Zero diagram data leaves your machine.
  - The viewer makes zero external network requests.
  - Every package inside the file uses a free license (MIT, ISC, or BSD-3-Clause), and the file carries each license text.

![Incident Walkthrough Deck in Slide View](010-docs/010-assets/050-slide-walkthrough.png)

## Try It in 60 Seconds

You need two things: [Node.js 20 or newer](https://nodejs.org), which includes the `npm` command, and an AI coding agent. An AI coding agent is a tool such as Claude Code, Codex, or Cursor that reads and edits files in a folder.

- **Run on a fresh clone:**
  - Run `npm install` to download the local packages.
  - Run `npm run build` to compile `dist/index.html`.
  - Double-click `dist/index.html` to open the guided tour. Press the right arrow to learn the viewer in five slides.
  - Run `npm run setup:browser` once before you export a PDF or run the checks. It downloads the browser that both use.
  - Run `npm run dev` if you prefer live reload during local editing.
- **Use for your own project:**
  - Create a new Git branch to keep `main` clean for upstream updates.
  - Ask your agent to delete the bundled samples after you add your first diagram. See [the cleanup steps](030-diagrams/AGENTS.md#starting-a-clean-user-workspace).
  - Every build overwrites `dist/index.html` from `030-diagrams/`, so manual HTML deletion is optional.
  - Open the repository with your AI coding agent and describe your system.
  - Commit the updated diagram JSON to Git.
  - Share `dist/index.html` with teammates who only need a browser.
- **Example prompts to try:**
  - Diagram: *"Draw our checkout flow: API ingress, payment retry queue, orders table, and fraud scoring that we plan to add."*
  - Deck: *"Make slides that walk new hires through our checkout flow."*
  - Revealing deck: *"Explain our checkout flow one piece at a time."*
  - Linked diagrams: *"Start with a simple overview, and let people click into payments for detail."*
  - See [Choose Your Outcome](010-docs/030-user-guide.md#2-choose-your-outcome) for what each request produces and which sample shows it.

## How It Works

DrawMyDiagram separates diagram authoring from rendering and layout so results stay consistent across AI sessions.

**Diagram: Plain-English prompts turn into one verified offline HTML file in five steps**

```mermaid
---
title: "DrawMyDiagram Authoring and Build Pipeline"
---
flowchart LR
  classDef default fill:#64748B1F,stroke:#64748B,stroke-width:1.5px;
  classDef c1 fill:#2563EB24,stroke:#3B82F6,stroke-width:2px;
  classDef c2 fill:#7C3AED24,stroke:#8B5CF6,stroke-width:1.5px;
  classDef c3 fill:#05966924,stroke:#10B981,stroke-width:1.5px;
  classDef c4 fill:#D9770624,stroke:#F59E0B,stroke-width:1.5px;
  classDef c5 fill:#DC262624,stroke:#EF4444,stroke-width:2px;

  Prompt["1. Describe System<br/>━━━<br/>Plain-English prompt"]:::c1
  Json["2. Edit Diagram JSON<br/>━━━<br/>Closed schema"]:::c2
  Layout["3. Offline Layout<br/>━━━<br/>npm run layout"]:::c3
  Verify["4. Automated Checks<br/>━━━<br/>npm run verify"]:::c4
  Html["5. Open Offline HTML<br/>━━━<br/>dist/index.html"]:::c5

  Prompt -->|"AI edits"| Json
  Json -->|"elkjs sizes"| Layout
  Layout -->|"tests & builds"| Verify
  Verify -->|"bundles"| Html
```

- **Commands:**

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts the local Vite dev server for interactive inspection. |
| `npm run layout -- <id>` | Runs offline `elkjs` layout on one diagram (omit `-- <id>` for all diagrams). |
| `npm run build` | Type-checks with TypeScript and compiles `dist/index.html`. |
| `npm run capture:docs` | Refreshes the Retina screenshots in `010-docs/010-assets/` from `dist/index.html`. |
| `npm run export:pdf -- <id>` | Rebuilds the viewer and writes `exports/<id>.pdf` with one page per slide. |
| `npm run setup:browser` | Downloads the Chromium browser that PDF export and `npm run verify` use. Run it once. |
| `npm run verify` | Runs structure, schema, unit regression, build, visual, navigation, and PDF export checks. |

- **Under the hood:**
  - The viewer runs on React, `@xyflow/react`, Tailwind CSS, Vite, and `vite-plugin-singlefile`.
  - Diagrams load at build time via `import.meta.glob`, so the browser never calls `fetch()` over `file://`.
  - Layout runs offline in Node.js with `elkjs`, a graph layout library, and preserves coordinates on nodes marked `"pinned": true`.
  - Playwright, a browser automation tool, opens `dist/index.html` over `file://`, aborts external requests, checks geometry, and writes PNG snapshots.
  - Visual components use typography, borders, and inline SVG paths without icon packs or external fonts.

## Where to Go Next

Pick the document that matches what you want to do.

- **Use the viewer and author diagrams:**
  - Read [010-docs/030-user-guide.md](010-docs/030-user-guide.md) for the illustrated walkthrough and AI prompting guide.
  - Read [010-docs/040-tool-comparison.md](010-docs/040-tool-comparison.md) to compare DrawMyDiagram with draw.io, Excalidraw, Mermaid/D2, and tldraw.
- **Author or validate diagram JSON:**
  - Read [030-diagrams/AGENTS.md](030-diagrams/AGENTS.md) for the exact authoring rules and copy caps.
  - Inspect [030-diagrams/010-schema.json](030-diagrams/010-schema.json) for the closed schema definition.
- **Extend the viewer or check tests:**
  - Read [020-app/README.md](020-app/README.md#architecture-and-how-to-extend) to add a node, edge, or control.
  - Read [090-tests/README.md](090-tests/README.md) for the verification suite and pass criteria.
  - Read [010-docs/010-plan.md](010-docs/010-plan.md) and [010-docs/020-decisions.md](010-docs/020-decisions.md) for the active plan and architectural decisions.

## Scope and Repository Layout

Directories `050-` through `080-` remain reserved for future expansion.

| Owned | Out of Scope |
| :--- | :--- |
| Interactive React Flow viewer compiled into one `file://` HTML file (`dist/index.html`) | Web server hosting, backend APIs, databases, or multiplayer editing |
| Typography-first custom nodes, handles, edges, controls, and dev tools | Icon libraries (`lucide-react`, SVG icon packs for cloud vendors) or external CDN assets |
| Offline Node.js `elkjs` layout with pinned-coordinate preservation | Browser-bundled layout engines or Web Workers |
| Closed JSON diagram schema and deterministic authoring contract | Freehand drawing pens or ad-hoc per-diagram React components |
| Local Playwright `file://` rendering, zero-network, and overlap checks | In-app export buttons, PowerPoint export, or third-party share integrations |

| Path | Role |
| :--- | :--- |
| [010-docs/README.md](010-docs/README.md) | User guide, local screenshots, tool comparison, active plan, and design decisions. |
| [020-app/README.md](020-app/README.md) | Static React Flow viewer, component library, architecture, and extension steps. |
| [030-diagrams/README.md](030-diagrams/README.md) | JSON source files for diagrams, closed schema, and authoring playbook. |
| [040-scripts/README.md](040-scripts/README.md) | Offline Node.js scripts (`elkjs` layout, PDF export, and documentation screenshots). |
| [090-tests/README.md](090-tests/README.md) | Structure, schema, unit regression, and Playwright `file://` visual verification suite. |

## Creator and License

[Kunal Pathak](https://www.kunal-pathak.com) created DrawMyDiagram and publishes the source at [github.com/kanad13/draw-my-diagram](https://github.com/kanad13/draw-my-diagram). The code uses the [MIT license](LICENSE), so you can use, change, and share it if you keep the copyright notice.

Each built HTML file and diagram JSON file credits the tool. That credit does not claim authorship of your diagrams. Click **i** in the bottom-left bar to see the credit, source link, version, and license texts.
