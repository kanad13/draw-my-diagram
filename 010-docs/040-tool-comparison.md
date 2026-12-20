# Tool Comparison: DrawMyDiagram and Alternatives

Every diagramming tool optimizes for a different trade-off between **drawing freedom**, **interactivity**, **manual speed**, and **maintenance cost**. This guide describes where each open-source (or popular) option genuinely shines and where DrawMyDiagram fits best.

---

## Steelmanning Each Tool

### DrawMyDiagram (This Repository)

- **Best argument for it:** Turns plain-language prompts into consistent, interactive, moderately animated diagrams compiled into one offline `file://` HTML file (`dist/index.html`). Uses a closed JSON contract, offline `elkjs` layout, and automated Playwright overlap/truncation checks so AI agents produce predictable results with zero SaaS data exposure and zero icon clutter.
- **Honest limitations:** Requires Node.js locally to build and verify changes. Offers no freehand drawing pen, no sticky notes, no real-time multiplayer editing, and intentionally omits icon libraries. It is optimized for **AI-authored presentation and process diagrams**, not spontaneous live workshops.

### draw.io (`diagrams.net`)

- **Best argument for it:** Unmatched breadth for manual diagramming under an Apache-2.0 license. Ships thousands of ready-made shapes and official cloud vendor icons, full pixel-level control, multi-page tabs, interactive layer toggles, and built-in connector flow animation (`flowAnimation=1`) that persists in SVG exports.
- **Where it trades off:** Hand-polishing complex process maps consumes significant time. While AI agents can emit raw `.drawio` XML, unverified XML coordinates frequently overlap or drift on dense graphs, and draw.io does not give viewers React-style search, dynamic node-data badges, or slide-in runbook drawers.

### Excalidraw

- **Best argument for it:** The fastest MIT-licensed digital whiteboard for sketching ideas together. Its hand-drawn aesthetic encourages rough early-stage feedback, its plain JSON format is easy for AI tools to draft, and manual drag-and-drop refinement takes seconds.
- **Where it trades off:** Native Excalidraw scenes are static. They do not support live animated connectors, clickable detail drawers, node search, or embedded typed table schemas with per-column connectors inside the diagram itself.

### Mermaid and D2

- **Best argument for them:** Concise text syntax that diffs cleanly in Git and renders directly inside Markdown hosts (Mermaid works natively on GitHub; D2 plus its open-source TALA engine adds whiteboard-style orthogonal routing, tooltips, clickable links, and step-based SVG animations under MPL-2.0). For simple inline docs diagrams, nothing beats writing 10 lines of text right inside a `.md` file.
- **Where they trade off:** Auto-layout algorithms limit spatial control when you want custom multi-cloud region grouping, pinned cross-tier bypasses, or interactive side drawers. Markdown hosts also strip `<script>` tags from SVGs, blocking richer client-side interactions like search and live `Pause Motion` controls.

### tldraw

- **Best argument for it:** Combines the best of both worlds technically—an infinite freeform whiteboard canvas plus custom React shapes (`ShapeUtil`) that can hold rich interactive UI right inside drawn objects, alongside strong agent starter kits.
- **Where it trades off:** Unlike the MIT/Apache/MPL tools above, tldraw is **source-available, not open source**. Commercial production use inside a company without a mandatory watermark requires a paid license.

---

## Side-by-Side Decision Matrix

| Need | DrawMyDiagram | draw.io | Excalidraw | Mermaid / D2 | tldraw |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Free & open source for work** | Yes (MIT / Apache / EPL) | Yes (Apache-2.0) | Yes (MIT) | Yes (MIT / MPL-2.0) | No (paid/watermark) |
| **AI agent does the heavy lifting** | Primary workflow | Possible via XML (fragile) | Good via JSON draft | Very good via DSL | Very good via SDK |
| **Offline single HTML (`file://`)** | Native output | Exports HTML/SVG | Exports SVG/PNG | Exports static/animated SVG | Needs web app/license |
| **Live search, drawer, animated edges** | Built in | Partial (layers / flowAnimation) | Static natively | Tooltips / SVG motion (D2) | Via custom code |
| **Instant manual drag-and-drop polish** | Copy Positions → pin | Best in class | Best in class | Auto-layout only | Best in class |
| **Inline inside GitHub/Confluence Markdown** | No (link HTML) | Image/SVG embed | Image/SVG embed | Best in class (Mermaid) | No |
| **Official cloud vendor icon packs** | No (text-first) | Huge library | Community libs | Icon URLs (D2) | Custom |

---

## When to Pick Which Tool

- **Pick DrawMyDiagram** when you want an AI agent to build and maintain **interactive, moderately animated, consistent** process or multi-cloud diagrams delivered as **one private offline HTML file** with clean typography instead of icons.
- **Pick draw.io** when you want **vendor cloud icons** and enjoy **hand-tuning exact visual placement** inside a classic desktop/web editor.
- **Pick Excalidraw** when you are **brainstorming live with a team** and want rough sketch energy over structured drill-down panels.
- **Pick Mermaid or D2** when you need a **small diagram living directly inside Markdown** (READMEs, PRs, runbooks) with minimal tooling.
- **Pick tldraw** when you are building a **personal non-commercial app** (or have commercial license budget) that needs both freehand drawing and custom React widgets.
