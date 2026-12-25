---
slug: diagram-to-pdf
order: 6
title: Export Interactive Diagrams & Slides to PDF — PresentMyDiagrams
description: Print architecture diagrams and step-by-step walkthrough decks to crisp landscape PDFs locally using Playwright with zero cloud uploads or watermarks.
eyebrow: Export · Local PDF
h1: Export interactive diagrams and slide decks to crisp PDFs
lead: When stakeholders need a static attachment for email or archival, run one command to print every diagram or slide deck directly from the live viewer into a landscape PDF with zero cloud uploads.
faq:
  - q: Does PDF export reveal every step of a walkthrough slide?
    a: Yes. When exporting a diagram with slides, PresentMyDiagrams prints one landscape page per slide with all reveal steps visible so nothing is hidden on paper.
  - q: Why is there no Export PDF button inside dist/index.html?
    a: Browser print dialogs vary widely across operating systems and fonts. Running npm run export:pdf -- <id> through local Playwright produces consistent margins, vector text, and reproducible page counts.
  - q: Are my diagrams uploaded anywhere during PDF export?
    a: No. The export script opens your local dist/index.html over file:// in headless Chromium with network requests blocked and writes directly to exports/<id>.pdf.
---

## One viewer, one print pipeline

Many diagram tools add a second export renderer that drifts from what you see on screen: clipped labels, shifted arrows, or blurry rasterized text. PresentMyDiagrams prints the exact same React Flow canvas that you present live.

- **One page per slide:** Decks export each slide onto its own landscape page with all reveal steps shown.
- **Single-page overview:** Diagrams without slides print cleanly fitted to one page.
- **Vector text and crisp borders:** Headings, labels, and schema columns remain selectable and sharp at any zoom level.
- **Zero watermarks or cloud calls:** Export runs completely offline inside `exports/<id>.pdf`.

## How to export a PDF

1. Run `npm run setup:browser` once to install the local Chromium binary.
2. Run `npm run export:pdf -- 020-start-here-pizza-order` (replace the ID with any diagram file in `030-diagrams/`).
3. Open `exports/020-start-here-pizza-order.pdf`.

## Automated export verification

`npm run check:export` verifies that every bundled diagram exports cleanly to a PDF with the expected page count, visible card text, and zero console or network errors. If an export fails, no partial PDF is left behind.

Explore the sample decks in the [live interactive demo](https://presentmydiagrams.com/demo/), or read how single-file delivery works in [offline HTML diagrams](https://presentmydiagrams.com/offline-html-diagrams/).
