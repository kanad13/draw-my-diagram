# DrawMyDiagram

**Local, open-source, AI-authored interactive diagrams compiled into one offline HTML file.**

Most diagram tools force a choice: fight rigid auto-layout text syntaxes (where you cannot control groupings or interactive details), or spend hours nudging boxes by hand in a manual editor. DrawMyDiagram lets you describe a process or multi-cloud topology in plain English, lets an AI agent write a strict JSON diagram file verified by automated layout and browser checks, and ships every diagram inside one self-contained `dist/index.html` file you double-click offline—with zero web server, zero cloud SaaS, and zero icon clutter.

![Multi-Cloud Active-Passive Deployment in DrawMyDiagram](010-docs/010-assets/020-multi-cloud-deployment.png)

## Why People Use It

- **Interactive without a server:** Pan, zoom, follow OS light/dark theme (`System` / `Light` / `Dark`) and reduced-motion settings, highlight 1-hop neighbors on hover, toggle the MiniMap, step through slide-camera walkthroughs (`Prev`/`Next`/slide-jump picker/`Home`/`End`/arrows with non-active dimming), search nodes (`/` or `Cmd/Ctrl+K`), inspect runbooks/SLAs in a slide-in drawer, press `?` for shortcuts, and pause animations—all from one `file://` HTML file.
- **Consistent across AI sessions:** A closed JSON schema, shared semantic tone palette, offline `elkjs` layout script, and Playwright overlap/truncation checks prevent every new prompt from inventing a different visual style.
- **100% local and open source:** Built on MIT, Apache-2.0, and EPL-2.0 packages (`@xyflow/react`, React, Vite, Tailwind CSS, `elkjs`, Playwright). Zero diagram data leaves your machine to any diagramming service.
- **Typography-first clarity:** Clean cards, corner-labeled groups, typed database schemas with per-column connectors, and restrained motion keep complex systems readable without distracting icon packs.

## How It Works

```text
1. Describe process in chat
        │
        ▼
2. AI edits 030-diagrams/<NNN>-name.json  (strict closed schema)
        │
        ▼
3. npm run layout -- <id>                 (offline Node.js elkjs sizing & positions)
        │
        ▼
4. npm run verify                         (structure + schema + unit + build + Playwright file:// PNG)
        │
        ▼
5. Double-click dist/index.html           (all diagrams bundled offline with switcher dropdown)
```

## Start Here

- **Learn how to use the viewer & author diagrams:** [010-docs/030-user-guide.md](010-docs/030-user-guide.md) (illustrated with local screenshots)
- **Compare fairly with draw.io, Excalidraw, Mermaid/D2, and tldraw:** [010-docs/040-tool-comparison.md](010-docs/040-tool-comparison.md)
- **Author a new diagram (agent/human contract):** [030-diagrams/AGENTS.md](030-diagrams/AGENTS.md) and [030-diagrams/010-schema.json](030-diagrams/010-schema.json)
- **Extend the viewer (new node, edge, or control):** [020-app/README.md](020-app/README.md#architecture-and-how-to-extend)
- **Active plan & design decisions:** [010-docs/010-plan.md](010-docs/010-plan.md) and [010-docs/020-decisions.md](010-docs/020-decisions.md)
- **Verification suite & test strategy:** [090-tests/README.md](090-tests/README.md)

## Scope Boundaries

| Owned | Out of Scope |
| :--- | :--- |
| Interactive React Flow viewer compiled into one `file://` HTML file (`dist/index.html`) | Web server hosting, backend APIs, databases, or multiplayer editing |
| Typography-first custom nodes, handles, edges, controls, and dev tools | Icon libraries (`lucide-react`, cloud SVG icon packs) or external CDN assets |
| Offline Node.js `elkjs` layout with pinned-coordinate preservation | Browser-bundled layout engines or Web Workers |
| Closed JSON diagram schema and deterministic authoring contract | Unconstrained freehand styles or ad-hoc per-diagram React components |
| Local Playwright `file://` rendering, zero-network, and overlap checks | `html-to-image`, in-app PNG/SVG export buttons, or share integrations |

## Repository Map

Directories `050-` through `080-` remain reserved for future expansion.

| Path | Role |
| :--- | :--- |
| [010-docs/README.md](010-docs/README.md) | User guide, local screenshots, tool comparison, active plan, and design decisions. |
| [020-app/README.md](020-app/README.md) | Static React Flow viewer, component library, architecture, and extension steps. |
| [030-diagrams/README.md](030-diagrams/README.md) | Diagram source JSON files, closed JSON schema, and authoring playbook. |
| [040-scripts/README.md](040-scripts/README.md) | Offline Node.js scripts (`elkjs` layout and documentation screenshot capture). |
| [090-tests/README.md](090-tests/README.md) | Structure, schema, unit regression, and Playwright `file://` visual verification suite. |

## Setup and Commands

Requires Node.js 20+ and npm. Install dependencies once:

```bash
npm install
```

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts the local Vite dev server for interactive inspection. |
| `npm run layout -- <id>` | Runs offline `elkjs` layout on one diagram (omit `-- <id>` for all diagrams). |
| `npm run build` | Type-checks with TypeScript and compiles `dist/index.html`. |
| `npm run capture:docs` | Refreshes the Retina screenshots inside `010-docs/010-assets/` from `dist/index.html`. |
| `npm run verify` | Runs structure, schema, unit regression, build, and Playwright `file://` visual checks. |

See [090-tests/README.md](090-tests/README.md) for the complete verification workflow and pass criteria.
