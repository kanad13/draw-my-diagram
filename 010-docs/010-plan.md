# Active Plan

Goal: Author new interactive process diagrams and slide-camera walkthrough decks in `030-diagrams/` on demand using the verified single-HTML DrawMyDiagram baseline.
Acceptance: Every new diagram or deck follows [../030-diagrams/AGENTS.md](../030-diagrams/AGENTS.md), passes `npm run layout -- <diagram-id> && npm run verify` with exit 0, and passes visual inspection of `.verify-artifacts/<diagram-id>.png` (plus `<diagram-id>-slide-1.png` for `initialView: "slides"` decks).
Next action: Wait for the next diagram or walkthrough prompt, create `030-diagrams/<NNN>-<kebab-name>.json`, index it in `030-diagrams/README.md`, run `npm run layout -- <diagram-id> && npm run verify`, and visually inspect the resulting PNG artifacts.
Blockers: none
