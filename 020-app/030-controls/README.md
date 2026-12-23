# Viewer Controls (`020-app/030-controls/`)

## Purpose

Implements navigation controls for React Flow: `NodeSearch`, `ZoomSlider`, `ZoomSelect`, and `SlideControls`.

## Start Here

Read [index.ts](index.ts) for exported controls.

## Contents

- [AGENTS.md](AGENTS.md) — Scope guard and rules for control components.
- [NodeSearch.tsx](NodeSearch.tsx) — Live search box that focuses the selected node and opens its detail drawer.
- [ZoomSlider.tsx](ZoomSlider.tsx) — Continuous zoom slider synced with the React Flow viewport.
- [ZoomSelect.tsx](ZoomSelect.tsx) — Preset zoom selector with a `Fit View` action.
- [SlideControls.tsx](SlideControls.tsx) — `top-center` banner with slide title, caption, and reveal step (shown in Slide View) paired with a fixed-width `bottom-center` bar containing `Prev`, a `1 / N` slide-jump picker, `Next`, and an `Overview` / `Present Slides` toggle.
- [index.ts](index.ts) — Re-exports all controls.

## Navigation

- Parent: [../README.md](../README.md)
- Misc tools: [../040-misc/README.md](../040-misc/README.md)
