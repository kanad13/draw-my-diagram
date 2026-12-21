# Edge Components Instructions (`020-app/020-edges/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/020-edges/`.

## Scope Guard

- Keep only custom edge components here. Never place node, control, or devtools components here.

## Local Rules

- **Respect global animation toggle:** `AnimatedSvgEdge` must read `animationsEnabled` from `useInteraction()` and stop SVG `<animateMotion>` when paused.
- **No external markers:** Define edge arrow markers inline or through React Flow's `markerEnd` configuration using closed palette CSS custom properties (`var(--dmd-tone-*-stroke)`) from `../tones.ts`.
- **Interactive labels:** Set `data-dmd-edge-button={id}` on clickable edge buttons so Playwright checks can target them reliably.
- **Slide View dimming vs. hover softening:** Hide animated dots, disable pointer events, and set `tabIndex={-1}` only when `opacity <= 0.1` (Slide View isolation), so Overview 1-hop hover softening (`0.35`) keeps live dots and policy buttons interactive.
- **Articulation:** Keep code comments focused on non-obvious SVG/routing rationale (~Fog 10) per root [AGENTS.md](../../AGENTS.md).
