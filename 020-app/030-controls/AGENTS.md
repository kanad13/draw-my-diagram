# Controls Instructions (`020-app/030-controls/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `020-app/030-controls/`.

## Scope Guard

- Keep only canvas navigation and search controls here. Never place node renderers, edge renderers, or developer inspection panels here.

## Local Rules

- **React Flow context:** Controls use React Flow hooks (`useReactFlow`, `useViewport`) or `<Panel>` inside `<ReactFlowProvider>` without external state libraries.
- **Stable selectors:** Provide descriptive `aria-label` attributes on inputs and selects so Playwright checks can drive controls without brittle CSS selectors.
- **Articulation:** Write brief, direct comments explaining non-obvious viewport behavior (~Fog 10) per root [AGENTS.md](../../AGENTS.md).
