# Viewer Application Instructions (`020-app/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/`.

## Scope Guard

- Keep only browser-bundled viewer code here. Never place diagram JSON files, offline `elkjs` layout scripts, or Playwright test scripts inside `020-app/`; link to [../030-diagrams/README.md](../030-diagrams/README.md), [../040-scripts/README.md](../040-scripts/README.md), or [../090-tests/README.md](../090-tests/README.md) instead.

## Local Rules

- **Zero external resources:** Never load anything over HTTP/HTTPS, including CDN fonts and remote images. Every asset stays inlined inside `dist/index.html`. A link that opens only on click is allowed in `AboutPanel`.
- **Creator credit:** Read the credit from `__DMD_ABOUT__`, which [../vite.config.ts](../vite.config.ts) fills from `package.json`. Never type it into a component.
- **One owner for deck and address rules:** Change slide moves and reveals only in [slideNavigation.ts](slideNavigation.ts), and page addresses only in [viewerLocation.ts](viewerLocation.ts).
- **Zero icon packs:** Use pure typography, borders, badges, and minimal CSS shapes only.
- **Keep `types.ts` synced:** Every enum or property change in `types.ts` must match [../030-diagrams/010-schema.json](../030-diagrams/010-schema.json) in the same commit.
- **No runtime layout or export libs:** Never import `elkjs` or `html-to-image` inside `020-app/`.
- **Articulation:** Write for frontend maintainers and zero-context agents in short, direct active sentences (~Fog 10) per root [AGENTS.md](../AGENTS.md).
