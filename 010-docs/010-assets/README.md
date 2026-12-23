# Documentation Assets (`010-docs/010-assets/`)

## Purpose

Stores local, offline PNG screenshots embedded in the root README and user guide.

## Start Here

Run `npm run build && npm run capture:docs` after the viewer or a bundled sample changes. The script needs every bundled sample, so skip it after you delete one.

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for documentation images.
- [010-ticket-management.png](010-ticket-management.png): Light-mode overview of the Ticket Management & Escalation diagram.
- [020-multi-cloud-deployment.png](020-multi-cloud-deployment.png): Light-mode overview of the Multi-Cloud Active-Passive Deployment diagram.
- [030-interactive-drawer.png](030-interactive-drawer.png): Multi-Cloud view with the detail drawer opened from a policy edge button.
- [040-devtools-and-search.png](040-devtools-and-search.png): Ticket Management view with `NodeSearch` results and the `DevTools` panel open.
- [050-slide-walkthrough.png](050-slide-walkthrough.png): Slide View on Slide 2 of the Incident Walkthrough Deck showing a `textCard` beside the fully revealed timeline.
- [060-dark-mode.png](060-dark-mode.png): Dark-mode overview of the Multi-Cloud Active-Passive Deployment diagram.
- [070-guided-tour.png](070-guided-tour.png): First slide of the Guided Tour, which the viewer opens by default.
- [080-reveal-steps.png](080-reveal-steps.png): Slide 2 of the Incident Walkthrough Deck at step 2 of 3, with the third card still hidden.
- [090-linked-diagram.png](090-linked-diagram.png): Ticket Management opened from the Guided Tour, with the `Back to` button.
- [100-info-popup.png](100-info-popup.png): Info popup with the creator, website, source, version, and license button.
- [110-building-blocks.png](110-building-blocks.png): Overview of the Building Block Samples diagram.

## Navigation

- Parent: [../README.md](../README.md)
- User guide: [../030-user-guide.md](../030-user-guide.md)
- Capture script: [../../040-scripts/020-capture-doc-assets.mjs](../../040-scripts/020-capture-doc-assets.mjs)
