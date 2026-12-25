---
slug: offline-html-diagrams
order: 5
title: Single-File Offline Interactive HTML Diagrams — PresentMyDiagrams
description: Ship interactive architecture diagrams and slide decks in one self-contained HTML file that opens over file:// with zero servers, CDN requests, or cloud lock-in.
eyebrow: Delivery · Privacy & Offline
h1: Single-file offline interactive HTML diagrams with zero cloud lock-in
lead: PresentMyDiagrams compiles React Flow, styles, every diagram, and all open-source license texts into one dist/index.html file. Send it over email, Slack, or USB and open it offline in any modern desktop browser.
faq:
  - q: Does dist/index.html make any network requests when opened?
    a: No. Every script, stylesheet, SVG mark, and diagram JSON file is inlined at build time. The automated test suite opens dist/index.html over file:// and fails on any network request.
  - q: How large is the offline HTML bundle?
    a: The bundled viewer with all five sample diagrams is roughly 600 KB uncompressed (under 200 KB gzipped), because elkjs stays out of the browser and no icon libraries are shipped.
  - q: Can I put multiple diagrams and decks inside one file?
    a: Yes. Every JSON file in 030-diagrams/ is bundled into the same dist/index.html behind the top-left Diagrams dropdown, and linked cards jump between them seamlessly.
---

## Built for restricted and air-gapped teams

Cloud diagramming tools require logins, SaaS seats, and uploading internal system topologies to third-party servers. PresentMyDiagrams eliminates that dependency at the architecture level.

- **Opens over `file://`:** Built with Vite and `vite-plugin-singlefile` using `base: './'` and `cssCodeSplit: false`, so double-clicking `dist/index.html` works without a local server.
- **Zero runtime `fetch()`:** All diagrams in `030-diagrams/` are bundled directly via `import.meta.glob`.
- **Zero external fonts or CDNs:** Every control uses system fonts, Tailwind CSS, and inline SVG paths.
- **Self-contained license notices:** The HTML file embeds the full license text of every bundled MIT, ISC, or BSD-3-Clause package inside the **`i`** info popup.
- **Verified offline behavior:** `npm run check:visual`, `npm run check:navigation`, and `npm run check:export` all run against `file://.../dist/index.html` with network requests blocked.

## What ships inside `dist/index.html`

| Included in `dist/index.html` | Kept out of the browser bundle |
| :--- | :--- |
| React 19 + `@xyflow/react` viewer | `elkjs` layout engine (runs offline in Node.js) |
| Light and dark CSS themes | Playwright and Chromium test browsers |
| Every diagram, deck, and drill-down link | External font files and icon packs |
| Search, box zoom, detail drawer, Edit Layout | Tracking scripts, cookies, and analytics |
| Embedded MIT / ISC / BSD-3-Clause notices | Paid license keys or cloud SDKs |

## Local authoring, flexible sharing

Your own architecture diagrams stay on your computer under Git. When you want to share a snapshot with a colleague or reviewer, attach `dist/index.html` or export a printable PDF with `npm run export:pdf -- <id>`.

Test the exact same single-file bundle in the [live demo](https://presentmydiagrams.com/demo/), or explore how [AI coding agents maintain diagrams](https://presentmydiagrams.com/ai-agent-diagrams/) and [turn diagrams into slides](https://presentmydiagrams.com/diagram-to-slides/).
