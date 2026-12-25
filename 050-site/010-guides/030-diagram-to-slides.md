---
slug: diagram-to-slides
order: 3
title: Turn Architecture Diagrams into Interactive Slides — PresentMyDiagrams
description: Present live architecture diagrams as step-by-step walkthrough slides with delayed reply lines, smooth camera glides, and instant Overview mode in one offline HTML file.
eyebrow: Workflow · Walkthrough Presentations
h1: Turn live architecture diagrams into step-by-step walkthrough slides
lead: Stop pasting cropped screenshots into PowerPoint. PresentMyDiagrams turns a single interactive diagram into a guided slide deck with smooth camera glides, progressive reveals, and instant Overview mode.
faq:
  - q: Do slides duplicate the diagram data?
    a: No. Slides live inside the same diagram JSON file as a camera target list over the live nodes and edges. When you update a card once, every slide referencing it reflects the change automatically.
  - q: Can I zoom or click cards during a presentation?
    a: Yes. Click any card, line button, or port button to open the Detail Drawer, right-drag a box to zoom in smoothly, or press Esc / 0 to toggle Overview and explore the whole canvas.
  - q: How do I export a deck to PDF for email or archival?
    a: Run npm run export:pdf -- <diagram-id>. Playwright prints one landscape page per slide with all steps revealed using the viewer's own canvas.
---

## Why screenshot decks fail during design reviews

When someone asks "how does the payment retry flow actually work?", a static slide deck breaks down. You exit presentation mode, dig through another file, zoom into a blurry PNG, and lose your place.

PresentMyDiagrams replaces static slide images with a camera over the live graph.

## Four presentation mechanics built in

- **Focus without cropping:** Each slide frames its target cards and dims everything else to `6%` opacity so the audience sees where each component sits in the broader system.
- **Step-by-step reveals:** Add `steps[]` to a slide so cards appear one beat at a time while the camera stays completely still. Upcoming cards stay hidden until their turn.
- **Delayed reply lines:** Show a request arrow first and reveal the response arrow on the next step using `showEdges` so cause and effect read cleanly.
- **Instant Overview and drill-downs:** Switch between **Slide View** and **Overview** with `Esc` or `0`, or click **Open** on a linked card to jump into a deeper diagram and return to the exact slide and step.

## Prompt examples for your AI agent

Ask in plain English inside any coding agent (Claude Code, Codex, or Cursor):

- *"Make slides that walk new hires through our checkout flow."*
- *"On slide 1, reveal Customer, Order App, and Payment one step at a time."*
- *"Show the receipt reply arrow only after the charge card request."*
- *"Let presenters click the orders table to open the database schema diagram."*

## Controls during a live walkthrough

| Action | Control |
| :--- | :--- |
| Next step or slide | `→` (`ArrowRight`) or **Next** |
| Previous step or slide | `←` (`ArrowLeft`) or **Prev** |
| Jump to any slide | Click the **Slide X / Y** counter |
| Toggle full canvas | `Esc` / `0` or **Overview / Present Slides** |
| Zoom into any detail | Right-drag a box; double right-click to reset |
| Find any card | `/` or `Cmd/Ctrl+K` |
| Print to PDF | `npm run export:pdf -- <id>` |

Try it live in the [interactive demo](https://presentmydiagrams.com/demo/), or learn how offline single-file delivery works in [offline HTML diagrams](https://presentmydiagrams.com/offline-html-diagrams/).
