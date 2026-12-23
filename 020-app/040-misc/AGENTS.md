# Misc Panels Instructions (`020-app/040-misc/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/040-misc/`.

## Scope Guard

- Keep only supporting overlays (`DevTools`, `DetailDrawer`, `AboutPanel`) here. Never add export-to-image, share, or server persistence logic here.

## Local Rules

- **Safe clipboard handling:** Copy-to-clipboard actions handle `file://` permission failures gracefully with an inline selectable `<textarea>` fallback.
- **Articulation:** Keep UI labels plain and short (~Fog 10) per root [AGENTS.md](../../AGENTS.md).
