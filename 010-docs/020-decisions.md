# Context and Architectural Decisions

## Project Context

- **Locality:** Diagram data stays on the local machine. The delivered HTML makes zero external network requests.
- **Licensing:** DrawMyDiagram uses the [MIT license](../LICENSE). Every package inside `dist/index.html` uses MIT, ISC, or BSD-3-Clause. Build and test tools also use free licenses, such as Apache-2.0, EPL-2.0, and MPL-2.0. Commercial-restricted tools stay excluded.
- **Delivery:** One self-contained offline file (`dist/index.html`) bundles all diagrams behind a switcher dropdown and opens over `file://` with no web server.
- **Authoring:** AI agents (including smaller, narrower models) author diagram JSON files from plain-language prompts using the closed repository contract and automated checks.

**Revisit context when:** Diagrams require concurrent multi-user hosting over HTTP, or policy approves external assets or commercial tools.

---

## ADR-010 - Single-file React Flow viewer on Vite

### Selected approach

Build the viewer with React, `@xyflow/react` (MIT), Tailwind CSS (MIT), Vite (MIT), and `vite-plugin-singlefile` (MIT). Bundle diagram JSON files from `030-diagrams/` (excluding `010-schema.json`) eagerly at build time with `import.meta.glob`. Configure `base: './'` and `cssCodeSplit: false` so `dist/index.html` opens via `file://` with zero runtime `fetch()` calls.

### Rejected approaches

- `tldraw`: Requires a paid commercial key or mandatory watermark in production use.
- `Excalidraw`: Native canvas lacks interactive React UI inside nodes, click drawers, and animated connectors.
- `Next.js` or multi-file `dist/`: Adds server assumptions or split chunks that break double-click `file://` opening.
- `Per-diagram HTML builds`: Duplicates the viewer bundle and prevents switching between related diagrams in one file.

### Revisit when

- `dist/index.html` exceeds 5 MB and slows `file://` loading, or a target browser blocks inlined `<script type="module">` over `file://`.

---

## ADR-020 - Offline Node.js `elkjs` layout with pinned-coordinate preservation

### Selected approach

Run `elkjs` (EPL-2.0) strictly offline inside [040-scripts/010-layout.mjs](../040-scripts/010-layout.mjs). Compute node dimensions before calling ELK, support up to two nested `labeledGroup` levels (`outerGroup -> innerGroup -> leaf`), keep the first node in the file first when a reply forms a loop, and place disconnected top-level slide roots left-to-right around pinned nodes when every top-level node belongs to a slide. Write computed `position`, `width`, and `height` back to JSON while preserving authored coordinates and sizes on any node marked `"pinned": true`. Grow a pinned group only when an unpinned child no longer fits inside it.

### Rejected approaches

- `Browser-bundled elkjs`: Adds 1–2 MB to `dist/index.html`, risks freezing the main thread, and introduces Web Worker failures under `file://`.
- `Dagre`: Weak compound-container support causes overlaps inside nested regions and groups.
- `Manual AI coordinate guessing`: Fails on dense graphs with nested groups and multiple handles per side.

### Revisit when

- Users require interactive re-layout inside `dist/index.html`, or ELK layered routing produces overlaps that sizing and padding constants cannot fix.

---

## ADR-030 - Closed JSON contract and typography-first local primitives

### Selected approach

Validate every diagram against [030-diagrams/010-schema.json](../030-diagrams/010-schema.json) using closed enums and strict handle-ID matching. Build all visual primitives locally in [020-app/README.md](../020-app/README.md) with pure Tailwind CSS and inline SVG paths—zero icon packs, zero external fonts, and zero per-diagram React components. Keep exact field caps, handle rules, and component-selection guidance in [030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md).

### Rejected approaches

- `Prose-only authoring rules`: Lets models invent inconsistent colors, spacing, and field names across sessions.
- `Per-diagram TSX files`: Multiplies build risk, bypasses schema checks, and causes visual drift.
- `Icon libraries` (`lucide-react`, cloud SVG packs): Breaks typography-first clarity and inflates bundle size.
- `React Flow Pro templates`: Requires a paid subscription and adds unused runner boilerplate.

### Revisit when

- Repeated authoring tasks require a reusable visual primitive that existing node, handle, or edge kinds cannot express, or a user requests domain icons for a specific diagram family.

---

## ADR-040 - Presentations as a camera overlay with plain-text `textCard` nodes

### Selected approach

Support step-by-step walkthroughs inside the single-file viewer on `main` as an optional camera overlay over the existing graph. Add optional top-level `initialView` (`"overview"` or `"slides"`) and `slides[]` stops, plus the plain-text `textCard` node kind rendered in Tailwind CSS with zero new dependencies. In Slide View, frame each slide's target IDs (plus descendants of targeted `labeledGroup` containers) with `fitView` and dim non-active nodes, edges, labels, and dots to `opacity: 0.06` with `pointer-events: none`. Drive navigation with `SlideControls` and keyboard shortcuts (`ArrowLeft`, `ArrowRight`, `Home`, `End`, and the layered `Escape` stack in `ADR-060`) that ignore focused form controls. Let a slide reveal its targets through optional `steps[]`, where each step names the nodes it adds and an optional caption. Show an edge with its nodes by default, and let a step delay one through `showEdges`, so a reply can follow its request. Keep the camera framed on the whole slide, hide upcoming nodes and their edges completely, and treat `Next` and `Prev` as step moves before slide moves. Keep the MiniMap unchanged, so a presenter still sees the full layout. Derive the mode from `initialView`, `slides`, and `steps`; no separate mode field exists. `SlideControls` places the active slide title and optional caption in a `top-center` banner during playback and keeps the `bottom-center` navigation buttons fixed-width so consecutive clicks never chase a shifting target. See [030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md) for authoring caps and appendix placement.

### Rejected approaches

- `Separate Git branch for slides`: Splits viewer fixes across branches, drifts docs and tests, and breaks single-file `dist/index.html` delivery.
- `Unified 1920x1080 Markdown slides inside 030-diagrams/`: Triggers mixed-scale layout bleed on smaller models and pulls heavy Markdown parsers (`react-remark`) into the bundle.
- `Nested React Flow instances inside slides`: Fights wheel, zoom, and pointer events across canvases.
- `One slide per reveal state`: Repeats the growing target list on every slide, moves the camera at each reveal, and still shows upcoming cards at 6% opacity.
- `Fixed-size Markdown slides with directional links` (the React Flow slide show example): Needs a Markdown parser and cannot reveal parts of a live diagram.
- `Emulating slides without textCard or dimming`: Forces oversized group hacks, hides prose in drawers, and leaves adjacent slides peeking into view.

### Revisit when

- Slide authors require rich formatted blocks (tables, code blocks, or headings) that plain `textCard` bullets cannot express.

---

## ADR-050 - Local Playwright `file://` verification and PDF export with no in-app export UI

### Selected approach

Use local Playwright (Apache-2.0) in [090-tests/030-visual-verify.mjs](../090-tests/030-visual-verify.mjs) as the sole runtime verifier and PNG snapshot generator. Open `dist/index.html` over `file://`, abort and fail on any non-`file://` request, assert zero console errors, overlaps, truncations, or `textCard` overflow, exercise interactive controls and Slide View, and write snapshots to `.verify-artifacts/`. Exclude `html-to-image`, in-app export/share buttons, and browser-side PDF generation from `dist/index.html`. Export PDF files with `npm run export:pdf -- <id>`, which prints each slide's rendered canvas through the same Chromium. Keep Playwright a development dependency that never enters `dist/index.html`. Install its matching Chromium with `npm run setup:browser`, launch it only through [040-scripts/030-browser.mjs](../040-scripts/030-browser.mjs), and warn when an older cached browser runs instead. Run the same `npm run verify` command in GitHub Actions on every push. See [090-tests/README.md](../090-tests/README.md) for the complete check matrix.

### Rejected approaches

- `html-to-image`: Produces blank tainted-canvas outputs over `file://`, clips SVG overflow, and drops markers or animations.
- `In-app export, share, or PDF buttons`: Adds UI surface and browser edge cases outside the local authoring workflow.
- `PDF library such as pdf-lib`: Adds a dependency to merge pages that one browser print call already produces.
- `PowerPoint export`: Turns live cards and lines into pictures or shapes that nobody can edit sensibly.
- `Browser binaries committed to the repository`: Adds more than 100 MB that goes stale with every Playwright update.
- `Dev-server-only testing`: Masks bundling and CORS bugs that appear only when opening `dist/index.html` via `file://`.

### Revisit when

- Stakeholders require one-click image or PDF downloads directly from `dist/index.html` without running Playwright locally.

---

## ADR-060 - Dual-theme semantic CSS tokens and accessible canvas ergonomics

### Selected approach

Drive light and dark appearance from one `.dark` class on `<html>` using Tailwind CSS v4 `@custom-variant dark (&:where(.dark, .dark *));`, React Flow v12 `colorMode`, and CSS custom properties (`--dmd-*`) in [020-app/styles.css](../020-app/styles.css). Default to the operating system `prefers-color-scheme` preference with a header switcher cycling `System`, `Light`, and `Dark`, persisted in `localStorage` inside `try/catch` guards for strict `file://` origins. Keep diagram JSON restricted to the six named semantic tones while serving opaque elevated card surfaces in dark mode (`#1e293b` on `#0f172a`), translucent tints on headers, badges, and group containers, and lifted `-400` SVG strokes that meet WCAG 2.2 AA contrast. Sync initial motion state and camera transition durations (`0ms` when paused) with `prefers-reduced-motion`, soften unrelated nodes and edges to `0.35` on 1-hop node hover in Overview mode only, and enforce a deterministic `Escape` stack (`shortcuts` or info popup → `DetailDrawer` → `DevTools` → Slide View exit) alongside `/`, `0`, `Home`/`End`, and `?` shortcuts, a collapsible MiniMap, and a slide-jump picker.

### Rejected approaches

- `Translucent card bodies copied directly from Mermaid themes`: Allows background grid dots and dashed `labeledGroup` fills to bleed behind card typography.
- `Pure #000000 dark canvas`: Eliminates drop-shadow separation and increases optical fatigue against bright connector strokes.
- `New diagram JSON color fields`: Breaks closed-schema uniformity across AI authoring sessions.
- `Hover dimming inside Slide View`: Interferes with the `opacity: 0.06` slide isolation mask.

### Revisit when

- CSS custom properties fail to resolve reliably inside SVG markers in a target browser, or users request additional named palettes beyond light and dark.

---

## ADR-070 - Creator credit and license notices inside every output

### Selected approach

Store the creator name, website, repository, version, and license in [package.json](../package.json), and read them through [040-scripts/040-credits.mjs](../040-scripts/040-credits.mjs). The build writes the credit into an HTML comment, `<meta>` tags, and the `AboutPanel` info popup. It also embeds the license text of every bundled package and fails when a package has none. `npm run layout` writes the same credit into the `madeWith` field of each diagram JSON file. The field names the tool's creator, never the author of a diagram. Links in the info popup open only on click, so the viewer still loads nothing from the network.

### Rejected approaches

- `Author metadata typed by agents`: Varies between sessions and can claim that the tool's creator wrote another person's diagram.
- `Required madeWith field`: Breaks older diagram files and forces a credit that the MIT license does not require in data files.
- `License comments kept by the minifier`: Keep only short headers and omit the full MIT, ISC, and BSD texts.

### Revisit when

- The creator, repository address, or license changes, or a bundled package uses a license outside MIT, ISC, and BSD-3-Clause.

---

## ADR-080 - Linked diagrams with page addresses for drill-down

### Selected approach

Let any node open another diagram through the optional `opensDiagram` field. The card shows an `Open` button, and the detail drawer offers the same link. Record the diagram, view, slide, and reveal step in the `#` part of the page address, such as `#/050-incident-walkthrough/slide/2/step/3`. Opening a diagram adds a browser history entry, and moves inside a diagram replace the current entry. The browser's Back button therefore returns to the exact slide and step. The viewer also shows a `Back to` button after a reader follows a link. An unknown diagram opens the default one, and out-of-range numbers use the nearest valid position. The schema check rejects links to missing files.

### Rejected approaches

- `Popup that shows the linked diagram`: Needs a second React Flow canvas, a second set of controls, and its own keyboard rules.
- `Magnified card in place`: Has no room for new nodes and lines, which are the reason to drill down.
- `Custom history list inside the viewer`: Breaks the browser's own Back button and loses the position on reload.
- `Links to a slide inside another diagram`: Ties one file to the slide order of another file. Linked decks open on their own first position.

### Revisit when

- Readers need to compare the parent and linked diagram side by side.
