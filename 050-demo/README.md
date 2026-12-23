# Demo Diagrams (`050-demo/`)

## Purpose

Holds two science diagrams that build into their own page, `exports/demo.html`. The main page, `dist/index.html`, does not contain them.

## Start Here

1. Run `npm run build:demo` from the repository root. It needs the same setup as [the full suite](../090-tests/README.md#start-here).
2. Double-click `exports/demo.html`. The water cycle opens first.
3. Use the list at the top left to switch to photosynthesis. Select **Present Slides** to start a deck.

The command lays out and checks the demo diagrams before it writes the page. It also saves a picture of every view in `exports/demo-pictures/`.

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for demo diagrams.
- [010-water-cycle.json](010-water-cycle.json): How water moves between sea, sky, and land, with a three-slide deck.
- [020-photosynthesis.json](020-photosynthesis.json): How a leaf turns light, water, and carbon dioxide into sugar, with a two-slide deck.

## Navigation

- Parent: [../README.md](../README.md)
- Diagram authoring rules: [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md)
- Build script: [../040-scripts/070-build-demo.mjs](../040-scripts/070-build-demo.mjs)
