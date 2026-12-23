# Nodes, Utilities, and Handles (`020-app/010-nodes/`)

## Purpose

Implements the typography-first React Flow node utilities, handles, and custom node types with zero icon packs.

## Start Here

Read [index.ts](index.ts) for registered `nodeTypes`, then [nodeUtilities.tsx](nodeUtilities.tsx) and [handles.tsx](handles.tsx).

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for node components.
- [nodeUtilities.tsx](nodeUtilities.tsx) — `BaseNodeFrame`, `StatusIndicator`, `NodeAppendix`, `NodeDiagramLink`, and `NodeTooltip`.
- [handles.tsx](handles.tsx) — `BaseHandle`, `LabeledHandle`, and `ButtonHandle`.
- [BaseCardNode.tsx](BaseCardNode.tsx) — Standard process or service card node.
- [DatabaseSchemaNode.tsx](DatabaseSchemaNode.tsx) — Structured table/entity node with typed rows and per-field handles.
- [PlaceholderNode.tsx](PlaceholderNode.tsx) — Dashed-border card for future or TBD capabilities.
- [LabeledGroupNode.tsx](LabeledGroupNode.tsx) — Container group with pinned corner label.
- [TextCardNode.tsx](TextCardNode.tsx) — Plain-text bulleted card for slide-camera decks and notes.
- [index.ts](index.ts) — Exports `nodeTypes` map for `<ReactFlow />`.

## Navigation

- Parent: [../README.md](../README.md)
- Authoring contract: [../../030-diagrams/AGENTS.md](../../030-diagrams/AGENTS.md)
