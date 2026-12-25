# Panels Instructions (`020-app/040-misc/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/040-misc/`.

## Scope Guard

- Keep only panels and popups that open over the canvas here. Controls that stay visible belong in [../030-controls/README.md](../030-controls/README.md).

## Local Rules

- **Clipboard:** Show the text in a selectable `<textarea>` when the browser blocks the clipboard.
- **Escape:** Add a new panel to the `Escape` order in [../App.tsx](../App.tsx), and to the shortcut table in the user guide.
- **Shortcut list:** Change [ShortcutsPanel.tsx](ShortcutsPanel.tsx) together with the key handler in [../App.tsx](../App.tsx) and the gestures in [MarqueeZoom.tsx](../030-controls/MarqueeZoom.tsx).
- **Articulation:** Write labels for readers who have never seen the diagram file. Use no internal names.
