# Node Components Instructions (`020-app/010-nodes/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/010-nodes/`.

## Scope Guard

- Keep only cards, groups, ports, and their shared parts here. Lines belong in [../020-edges/README.md](../020-edges/README.md), and controls in [../030-controls/README.md](../030-controls/README.md).

## Local Rules

- **Fixed size:** Fill the width and height that the diagram file gives. Never let content change the size of a card.
- **Room for port labels:** Take the inner padding from `getPillPadding` in [../cardMetrics.mjs](../cardMetrics.mjs). The layout script reserves the same space.
- **Text area:** Mark the area that holds the card's text with `data-pmd-card-body`. The visual check fails when text overflows it or a label covers it.
- **Text:** Never cut off text with an ellipsis. The visual check rejects it. Mark text outside the card's text area with `data-pmd-no-truncate="<name>"`, so the check covers it too.
- **Links:** Render `NodeDiagramLink` in every node kind, because `opensDiagram` is valid on all of them.
- **Articulation:** Write comments for maintainers who change one component without reading the others.
