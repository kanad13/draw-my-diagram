# Edge Components Instructions (`020-app/020-edges/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/020-edges/`.

## Scope Guard

- Keep only custom edge components here. Never place node, control, or devtools components here.

## Local Rules

- **Respect global animation toggle:** `AnimatedSvgEdge` must read `animationsEnabled` from `useInteraction()` and stop SVG `<animateMotion>` when paused.
- **No external markers:** Define edge arrow markers inline or through React Flow's `markerEnd` configuration using closed palette hex values from `../tones.ts`.
- **Interactive labels:** Set `data-dmd-edge-button={id}` on clickable edge buttons so Playwright checks can target them reliably.
- **Slide View dimming:** Honor `style.opacity < 1` on custom edge paths, `<EdgeLabelRenderer>` portals, and animated dots; disable pointer events and set `tabIndex={-1}` on dimmed edge buttons.
- **Articulation:** Keep code comments focused on non-obvious SVG/routing rationale (~Fog 10) per root [AGENTS.md](../../AGENTS.md).
