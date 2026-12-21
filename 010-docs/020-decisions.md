# Context and Architectural Decisions

## Project Context

- **Privacy and locality:** All diagram data stays on the local machine. The runtime HTML executes zero network requests and avoids hosted Model Context Protocol (MCP) servers.
- **Licensing:** Every runtime and development dependency uses a free, open-source license (MIT, Apache-2.0, ISC, or EPL-2.0). Commercial-restricted libraries (such as `tldraw` or React Flow Pro templates) remain excluded.
- **Delivery format:** One self-contained offline HTML file (`dist/index.html`) holds all diagrams behind an in-app switcher dropdown and opens directly via `file://` with no web server.
- **Visual style:** Diagrams use crisp typography, borders, semantic tones, and simple CSS shapes only—no icon packs or external SVG libraries.
- **Authoring model:** AI agents (including smaller, narrower models) author and revise diagram JSON files from natural-language prompts using the repository contract and visual verification loop.

**Revisit context when:** Diagrams must be served over HTTP to multiple editors concurrently, or organizational policy approves external assets or commercial diagramming tools.

---

## ADR-010 - All-in-one single-file HTML viewer on React Flow and Vite

### Selected approach

Build the viewer with React, `@xyflow/react` (MIT), Tailwind CSS (MIT), Vite (MIT), and `vite-plugin-singlefile` (MIT). Bundle all diagram JSON files from `030-diagrams/*.json` (excluding `010-schema.json`) eagerly via `import.meta.glob` so `npm run build` outputs a single self-contained `dist/index.html` with a diagram switcher dropdown. Set `base: './'`, `cssCodeSplit: false`, and inline all assets so the file opens via `file://` with zero runtime `fetch()` calls.

### Rejected approaches

- `tldraw`: Source-available license requires a paid commercial key or mandatory watermark in production business use.
- `Excalidraw`: Native canvas lacks interactive React UI inside nodes, clickable detail panels, and built-in animated connectors.
- `Next.js` or multi-file `dist/`: Adds server assumptions or external chunk files that break double-click `file://` opening.
- `Per-diagram HTML builds`: Duplicates viewer bundles across files and prevents switching between related diagrams in one artifact.

### Revisit when

- Combined diagram JSON plus viewer bundle exceeds 5 MB and noticeably slows `file://` load times, or Chromium blocks inlined `<script type="module">` under `file://` in a target environment (switch to `vite-plugin-singlefile-offline` or classic IIFE bundling).

---

## ADR-020 - Offline Node.js `elkjs` layout with pinned-coordinate preservation

### Selected approach

Run `elkjs` (EPL-2.0) strictly offline inside `040-scripts/010-layout.mjs` during authoring rather than bundling it into the browser viewer. Compute deterministic node dimensions before calling ELK—covering `baseCard` per-side handle padding, `databaseSchema` header tag and status width, `placeholder` custom handles, `appendix` margins, `labeledGroup` corner-label minimum width, and up to two nested `labeledGroup` levels (`outerGroup -> innerGroup -> leaf`). Write computed `position`, `width`, and `height` back into diagram JSON files while leaving any node with `"pinned": true` at its authored coordinates and size.

### Rejected approaches

- `Browser-bundled elkjs`: Adds 1–2 MB to `dist/index.html`, risks freezing the main thread, and introduces Web Worker bundling failures under `vite-plugin-singlefile` + `file://`.
- `Dagre`: Weak compound-container support causes overlaps inside nested multi-cloud regions and team groups.
- `Manual AI coordinate guessing`: Fails on dense graphs with nested groups and multiple handles per side.

### Revisit when

- Interactive end-user re-layout inside `dist/index.html` becomes a hard requirement, or `elkjs` layered routing produces systematic overlaps that cannot be resolved by pre-sizing and padding constants.

---

## ADR-030 - Closed JSON schema and deterministic authoring contract

### Selected approach

Represent every diagram as data validated against `030-diagrams/010-schema.json`. Restrict visual choices to closed enums (`kind`, `tone`, `status`, `labelPosition`, handle `kind`/`position`/`type`, edge `kind`), enforce strict handle-ID matching between edges and nodes, and document exact component-selection and restraint rules in `030-diagrams/AGENTS.md`. Prohibit per-diagram custom React components for ordinary authoring requests.

### Rejected approaches

- `Prose-only authoring guidelines`: Allows models to invent inconsistent colors, spacing, field names, and styling across sessions.
- `Per-diagram TSX files`: Multiplies build risk, breaks schema validation, and lets diagrams drift visually.

### Revisit when

- Repeated authoring tasks require a genuinely new reusable primitive that cannot be expressed cleanly via the existing node, handle, or edge kinds.

---

## ADR-040 - Typography-first React Flow UI component library with zero icon packs

### Selected approach

Implement the full set of React Flow UI primitives locally in `020-app/` using pure React, Tailwind CSS, and inline SVG edge paths—zero icon libraries and zero external fonts. Organize components into four subfolders matching their roles:
- `010-nodes/`: Node utilities (`BaseNodeFrame`, `StatusIndicator`, `NodeAppendix`, `NodeTooltip`), handles (`BaseHandle`, `LabeledHandle`, `ButtonHandle`), and custom nodes (`baseCard`, `databaseSchema`, `placeholder`, `labeledGroup`, `textCard`).
- `020-edges/`: `standard`, `edgeWithButton`, `edgeWithNodeData`, and `animatedSvg`.
- `030-controls/`: `NodeSearch`, `ZoomSlider`, `ZoomSelect`, and `SlideControls`.
- `040-misc/`: `DevTools` (viewport readout, node coordinates table, copy-pinned-positions helper) and `DetailDrawer`.

### Rejected approaches

- `Icon libraries (lucide-react, cloud SVG packs)`: Conflicts with the user preference for clean, icon-free typography and increases bundle weight.
- `React Flow Pro templates`: Requires a paid subscription and ships execution-runner boilerplate unrelated to presentation diagrams.
- `Minimal single default node only`: Cannot express typed database schemas, branch port labels, status indicators, appendices, tooltips, or future placeholders consistently.

### Revisit when

- A user explicitly requests visual glyphs or domain icons for a specific diagram family.

---

## ADR-050 - Playwright `file://` verification without in-app export UI

### Selected approach

Use local Playwright (Apache-2.0) in `090-tests/030-visual-verify.mjs` as the sole visual check and snapshot generator. Launch headless Chromium against the built `file://` path of `dist/index.html`, abort and fail on any non-`file://` network request, assert zero console or page errors, run bounding-box overlap, non-truncation, and group-containment checks across every diagram, exercise interactive controls, and write PNGs to `.verify-artifacts/`. Exclude `html-to-image` and all in-app export or share UI from the application.

### Rejected approaches

- `html-to-image`: Triggers CORS/tainted-canvas blank outputs under `file://`, clips SVG overflow outside the viewport, drops custom markers or animations, and suffers upstream patch regressions.
- `In-app export/share buttons`: Adds premature UI complexity and edge cases outside the current authoring and viewing stage.
- `Checking localhost dev server only`: Masks bundling and CORS bugs that only appear when opening `dist/index.html` directly via `file://`.

### Revisit when

- Stakeholders require one-click image downloads directly from `dist/index.html` without running Playwright locally.

---

## ADR-060 - Slide-camera presentation overlay and plain-text `textCard` node

### Selected approach

Support step-by-step presentations inside the existing single-file React Flow viewer as an optional camera overlay over the same graph rather than a separate rendering engine or branch. Add two optional top-level document fields (`initialView: "overview" | "slides"` defaulting to `"overview"`, and `slides: [{ id, title, targetIds, caption? }]`), plus one plain-text node kind (`textCard`) accepting `items: string[]` (1–6 plain strings, ≤120 chars each) rendered with pure Tailwind CSS and zero extra npm dependencies. In Slide View, frame the active slide's `targetIds` (plus descendants of targeted `labeledGroup` containers) with `fitView` and dim non-active nodes and edges to `opacity: 0.06` with `pointer-events: none` so neighboring slides stay spatially quiet and non-clickable. Drive navigation with `SlideControls` buttons (`Prev`, `Next`, `Overview` / `Present Slides`) and a `window` `keydown` listener (`ArrowLeft`, `ArrowRight`, `Escape` to Overview) that ignores focused form controls.

### Rejected approaches

- `Separate Git branch for slides`: Splits viewer fixes across branches, breaks single-file `dist/index.html` delivery, and drifts docs and tests.
- `Unified mode with 1920x1080 Markdown slides inside 030-diagrams/`: Empirically triggers mixed-scale layouts on smaller models and pulls a heavy Markdown runtime (`react-remark`) into `dist/index.html`.
- `PDF export and embedded nested React Flow instances`: Adds premature tooling complexity, fights wheel/zoom events, and violates the offline zero-dependency baseline.
- `Emulating slides without textCard or dimming`: Forces 15-node hacks, hides prose inside click drawers, and leaves adjacent slides peeking into the viewport.

### Revisit when

- Authors require rich formatted prose (tables, code blocks, or headings) inside slides that plain `textCard` bullets cannot express cleanly, or stakeholders request static PDF deck exports generated offline via Playwright.
