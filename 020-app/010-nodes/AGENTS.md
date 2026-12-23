# Node Components Instructions (`020-app/010-nodes/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/010-nodes/`.

## Scope Guard

- Keep only node utilities, handle primitives, and custom node renderers here. Never place edge, control, or devtools components here; link to [../020-edges/README.md](../020-edges/README.md), [../030-controls/README.md](../030-controls/README.md), or [../040-misc/README.md](../040-misc/README.md).

## Local Rules

- **Deterministic sizing:** Respect `style.width` and `style.height` passed by `App.tsx` so Playwright bounding-box overlap checks match rendered output exactly.
- **Appendix data attribute:** Render `NodeAppendix` elements with `data-dmd-appendix="true"` so `090-tests/030-visual-verify.mjs` includes appendix boxes in overlap checks.
- **Diagram links:** Render `NodeDiagramLink` in every node kind, because `opensDiagram` is valid on all of them.
- **Group label clearance:** Render `LabeledGroupNode` corner labels inside the reserved top/bottom padding (`<= 32px` height) so child nodes never collide with group headers.
- **Text overflow attribute:** Mark `TextCardNode` bullet containers with `data-dmd-text-body="true"` so `090-tests/030-visual-verify.mjs` verifies `scrollHeight <= clientHeight`.
- **Articulation:** Write component comments that explain non-obvious invariants (~Fog 10) per root [AGENTS.md](../../AGENTS.md).
