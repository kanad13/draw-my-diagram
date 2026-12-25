# Viewer Controls (`020-app/030-controls/`)

## Purpose

Holds the controls that move the camera and find cards.

## Start Here

Read [index.ts](index.ts) for the exported controls.

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for controls.
- [index.ts](index.ts): Exports every control.
- [NodeSearch.tsx](NodeSearch.tsx): Search box with a list of matching cards.
- [MarqueeZoom.tsx](MarqueeZoom.tsx): Box that a reader draws to zoom into it, and the double right-click that frames the view again. Also hides the browser's right-click menu.
- [ZoomSlider.tsx](ZoomSlider.tsx): Zoom slider with step buttons.
- [ZoomSelect.tsx](ZoomSelect.tsx): Zoom percentages and **Fit View**.
- [SlideControls.tsx](SlideControls.tsx): Slide title at the top, and the bar with **Prev**, slide list, **Next**, and **Overview**.
- [usePointerBlur.ts](usePointerBlur.ts): Gives the slide keys back after a mouse choice.

## Navigation

- Parent: [../README.md](../README.md)
- Misc tools: [../040-misc/README.md](../040-misc/README.md)
