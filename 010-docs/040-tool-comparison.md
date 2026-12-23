# Tool Comparison: DrawMyDiagram and Alternatives

Every diagramming tool trades off drawing freedom, interactivity, manual speed, and maintenance cost. This guide states where each option works best and where DrawMyDiagram fits.

## Comparing Each Tool Fairly

Evaluate each tool against the job you need done rather than chasing a single winner.

- **DrawMyDiagram (this repository):**
  - Strength: Gives your AI coding agent a verified JSON format for interactive diagrams and Slide View decks in one offline HTML file.
  - Strength: Adds live search, click drawers, 1-hop hover focus, OS-synced Light/Dark mode, and reduced-motion controls with zero SaaS exposure.
  - Trade-off: Requires local Node.js to rebuild and verify changes after edits.
  - Trade-off: Offers no freehand drawing pen, no sticky notes, no multiplayer editing, and no vendor icon libraries.
  - Best fit: AI-maintained architecture diagrams and walkthrough presentations, not live brainstorming workshops.
- **draw.io (`diagrams.net`):**
  - Strength: Provides thousands of shapes, official cloud vendor icons, full pixel control, multi-page tabs, layer toggles, and SVG connector animation under Apache-2.0.
  - Trade-off: Hand-tuning complex diagrams takes substantial time as systems evolve.
  - Trade-off: AI agents can emit `.drawio` XML, but unverified coordinates often overlap on dense graphs.
  - Trade-off: Lacks React-style node search, dynamic endpoint badges, and slide-in runbook drawers.
  - Best fit: Hand-tuned diagrams that need official cloud vendor icons.
- **Excalidraw:**
  - Strength: Offers the fastest MIT-licensed whiteboard for sketching ideas together, with easy drag-and-drop refinement and plain JSON drafts.
  - Trade-off: Native scenes stay static without live animated connectors, clickable detail drawers, node search, or typed database schemas with column ports.
  - Best fit: Live team brainstorming and rough early-stage sketches.
- **Mermaid and D2:**
  - Strength: Uses concise text syntax that diffs cleanly in Git and renders inside Markdown hosts such as GitHub (Mermaid).
  - Strength: Adds orthogonal routing, tooltips, links, and step animations under MPL-2.0 (D2).
  - Trade-off: Auto-layout limits spatial control for custom multi-cloud groups or cross-tier bypass routes.
  - Trade-off: Markdown hosts strip `<script>` tags from SVGs, blocking search, slide controls, and live `Pause Motion` toggles.
  - Best fit: Compact diagrams embedded directly inside READMEs, pull requests, and runbooks.
- **tldraw:**
  - Strength: Pairs an infinite freeform whiteboard with custom React shapes and strong agent starter kits.
  - Trade-off: Uses a source-available license rather than open source.
  - Trade-off: Commercial production use without a mandatory watermark requires a paid key.
  - Best fit: Non-commercial projects or teams with budget for a commercial whiteboard SDK.

## Side-by-Side Decision Matrix

| Need | DrawMyDiagram | draw.io | Excalidraw | Mermaid / D2 | tldraw |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Free & open source for work** | Yes (MIT) | Yes (Apache-2.0) | Yes (MIT) | Yes (MIT / MPL-2.0) | No (paid / watermark) |
| **AI agent maintains the diagram** | Primary workflow (verified JSON) | Possible via XML (fragile) | Good via JSON draft | Very good via DSL | Very good via SDK |
| **Offline single HTML (`file://`)** | Native output | Exports HTML/SVG | Exports SVG/PNG | Exports static/animated SVG | Needs web app / license |
| **Built-in walkthrough / slide view** | Built in (camera overlay) | Multi-page tabs | Frames (manual) | Step animations (D2) | Custom code |
| **Step-by-step reveal and linked diagrams** | Built in | Partial (layers, page links) | Manual | Step animations and links (D2) | Custom code |
| **Live search, drawer, animated edges** | Built in | Partial (layers / flowAnimation) | Static natively | Tooltips / SVG motion (D2) | Via custom code |
| **OS Light/Dark & reduced motion** | Built in | Theme toggle | Light/Dark | Theme vars | Light/Dark |
| **Instant manual drag-and-drop polish** | Copy Positions → pin | Strongest | Strongest | Auto-layout only | Strongest |
| **Inline inside GitHub Markdown** | No (link HTML) | Image/SVG embed | Image/SVG embed | Strongest (Mermaid) | No |
| **Official icon packs for cloud vendors** | No (text-first) | Huge library | Community libs | Icon URLs (D2) | Custom |

## When to Pick Which Tool

Match your choice to how often your system changes and who maintains the diagram.

- **Choose based on workflow:**
  - Pick DrawMyDiagram when an AI coding agent maintains interactive, consistent diagrams and walkthrough decks inside one private offline HTML file.
  - Pick draw.io when you need vendor cloud icons and prefer hand-tuning exact placement in a desktop or web editor.
  - Pick Excalidraw when you brainstorm live with a team and value sketch speed over drill-down drawers.
  - Pick Mermaid or D2 when you need a small diagram rendered directly inside Markdown on GitHub or Confluence.
  - Pick tldraw when you build a custom whiteboard app and either run non-commercially or budget for a commercial license.
