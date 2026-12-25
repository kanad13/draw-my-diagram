# Controls Instructions (`020-app/030-controls/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/030-controls/`.

## Scope Guard

- Keep only search, zoom, and slide controls here. Panels and popups belong in [../040-misc/README.md](../040-misc/README.md).

## Local Rules

- **State:** Read the camera through React Flow hooks, and call workspace actions through `useInteraction()`. Add no state library.
- **Way out:** Give every control that changes the view a control that changes it back.
- **Zoom steps:** Zoom in steps only through `onZoomStep`, so buttons and keys match.
- **Gestures on the canvas:** Keep right-button gestures in [MarqueeZoom.tsx](MarqueeZoom.tsx). React Flow uses left-drag, `Shift`+drag, wheel, and pinch already, and [../App.tsx](../App.tsx) handles the double-click zoom.
- **Names:** Give every input and icon button an `aria-label`. Leave it out when visible text already names the control.
- **Dropdowns and sliders:** Use [usePointerBlur.ts](usePointerBlur.ts), so slide keys work again after a mouse choice.
- **Articulation:** Write comments for maintainers who need the reason behind focus and camera behavior.
