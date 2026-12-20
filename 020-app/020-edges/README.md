# Custom Edges (`020-app/020-edges/`)

## Purpose

Implements custom React Flow edge renderers: `EdgeWithButton`, `EdgeWithNodeData`, and `AnimatedSvgEdge`.

## Start Here

Read [index.ts](index.ts) for registered `edgeTypes`.

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for edge components.
- [EdgeWithButton.tsx](EdgeWithButton.tsx) — Smooth-step edge with clickable midpoint button opening the detail drawer.
- [EdgeWithNodeData.tsx](EdgeWithNodeData.tsx) — Smooth-step edge displaying combined data read from connected nodes via `useNodesData`.
- [AnimatedSvgEdge.tsx](AnimatedSvgEdge.tsx) — Smooth-step edge with true SVG `<animateMotion>` packet animation respecting the global pause toggle.
- [index.ts](index.ts) — Exports `edgeTypes` map for `<ReactFlow />`.

## Navigation

- Parent: [../README.md](../README.md)
- Nodes: [../010-nodes/README.md](../010-nodes/README.md)
