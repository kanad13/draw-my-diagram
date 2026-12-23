# Nodes, Utilities, and Handles (`020-app/010-nodes/`)

## Purpose

Draws every card, group, and port.

## Start Here

Read [index.ts](index.ts) for the registered node kinds, then [nodeUtilities.tsx](nodeUtilities.tsx) and [handles.tsx](handles.tsx).

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for node components.
- [index.ts](index.ts): Maps each node kind to its component.
- [nodeUtilities.tsx](nodeUtilities.tsx): Shared parts: frame, status dot, outside note, link button, and hover note.
- [handles.tsx](handles.tsx): Ports: plain, labeled, and button.
- [BaseCardNode.tsx](BaseCardNode.tsx): Card for a service, queue, or step.
- [DatabaseSchemaNode.tsx](DatabaseSchemaNode.tsx): Table card with one row and optional ports per field.
- [PlaceholderNode.tsx](PlaceholderNode.tsx): Dashed card for a planned item.
- [LabeledGroupNode.tsx](LabeledGroupNode.tsx): Frame around related cards, with a corner label.
- [TextCardNode.tsx](TextCardNode.tsx): Card with bullet points for slides and notes.

## Navigation

- Parent: [../README.md](../README.md)
- Authoring contract: [../../030-diagrams/AGENTS.md](../../030-diagrams/AGENTS.md)
