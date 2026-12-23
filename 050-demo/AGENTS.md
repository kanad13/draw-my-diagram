# Demo Instructions (`050-demo/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `050-demo/`.

## Scope Guard

- Keep only diagrams for the separate demo page here. Diagrams for the main page belong in [../030-diagrams/README.md](../030-diagrams/README.md).

## Local Rules

- **Same format:** Follow every authoring rule in [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md).
- **One command:** Run `npm run build:demo` instead of `npm run layout`. `npm run verify` checks only the names, links, and indexes of this folder.
- **Pictures:** Look at every picture in `exports/demo-pictures/` after a change.
- **Links:** Set `opensDiagram` only to another demo diagram, because the demo page contains no others.
- **Articulation:** Write for readers without a science background, and define each technical term in `details`.
