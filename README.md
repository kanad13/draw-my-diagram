# DrawMyDiagram

DrawMyDiagram is a local, open-source, AI-authored diagram viewer. You describe a process or system topology, an AI agent writes a strict JSON diagram file, an offline layout script computes positions, and Vite compiles all diagrams into one self-contained offline HTML file (`dist/index.html`).

## Scope Boundaries

| Owned | Out of Scope |
| :--- | :--- |
| Interactive React Flow viewer compiled into one `file://` HTML file (`dist/index.html`) | Web server hosting, backend APIs, or databases |
| Typography-first custom nodes, handles, edges, controls, and dev tools | Icon libraries (`lucide-react`, cloud SVG icon packs) or external CDN assets |
| Offline Node.js `elkjs` layout with pinned-coordinate preservation | Browser-bundled layout engines or Web Workers |
| Closed JSON diagram schema and deterministic authoring playbook | Unconstrained freehand styles or ad-hoc per-diagram React components |
| Local Playwright `file://` rendering, zero-network, and overlap checks | `html-to-image`, in-app PNG/SVG export buttons, or share integrations |

## Start Here

- **Active milestone and next action:** [010-docs/010-plan.md](010-docs/010-plan.md)
- **Project constraints and decisions:** [010-docs/020-decisions.md](010-docs/020-decisions.md)
- **Diagram authoring playbook & schema:** [030-diagrams/AGENTS.md](030-diagrams/AGENTS.md) and [030-diagrams/010-schema.json](030-diagrams/010-schema.json)
- **Verification suite & completion gate:** [090-tests/README.md](090-tests/README.md)

## Repository Map

Directories `050-` through `080-` remain reserved for future expansion.

| Path | Role |
| :--- | :--- |
| [010-docs/README.md](010-docs/README.md) | Governance folder index, active plan, and architectural decisions. |
| [020-app/README.md](020-app/README.md) | Static React Flow viewer, custom nodes, edges, controls, and dev tools. |
| [030-diagrams/README.md](030-diagrams/README.md) | Diagram source JSON files, closed JSON schema, and authoring playbook. |
| [040-scripts/README.md](040-scripts/README.md) | Dev-only offline Node.js scripts (including `elkjs` layout). |
| [090-tests/README.md](090-tests/README.md) | Structure, schema, and Playwright `file://` visual verification suite. |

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
| `npm run verify` | Runs structure, schema, build, and Playwright `file://` visual checks. |

See [090-tests/README.md](090-tests/README.md) for the complete verification workflow and pass criteria.
