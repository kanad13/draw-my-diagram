# Offline Scripts Instructions (`040-scripts/`)

Extends [../AGENTS.md](../AGENTS.md) for files inside `040-scripts/`.

## Scope Guard

- Keep only dev-time Node.js helper scripts here. Never import these scripts inside `020-app/`, and never place test suites here; verification belongs in [../090-tests/README.md](../090-tests/README.md).

## Local Rules

- **Preserve manual pins:** Never overwrite `position` on any node with `"pinned": true`. Grow a pinned group only when an unpinned child no longer fits.
- **Stable samples:** Re-run `npm run layout` after changing a sizing rule. A regression test fails when any diagram file differs from fresh layout output.
- **Deterministic sizing:** Compute node width and height from node content (handles, schema rows, wrapped `textCard` bullets, appendix clearance, group corner-label padding) before invoking `elkjs`, and lay out disconnected slide roots left-to-right only when no un-slided top-level nodes exist.
- **One browser launcher:** Open Chromium only through `launchChromium` in [030-browser.mjs](030-browser.mjs), so checks, screenshots, and PDF exports use the same engine.
- **Exports stay outside Git:** Write generated files for users to `exports/`, which Git ignores.
- **Zero external network:** Scripts operate strictly on local repository files. The one exception is `npm run setup:browser`, which downloads Chromium.
- **Articulation:** Explain layout spacing constants with brief rationale comments (~Fog 10) per root [AGENTS.md](../AGENTS.md).
