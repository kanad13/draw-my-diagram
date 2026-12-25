---
slug: ai-agent-diagrams
order: 4
title: Architecture Diagrams Maintained by AI Coding Agents — PresentMyDiagrams
description: Use Claude Code, Cursor, or Codex to create and maintain interactive architecture diagrams and walkthrough decks backed by closed JSON schema and automated browser checks.
eyebrow: Workflow · AI-Native Authoring
h1: Architecture diagrams maintained by Claude Code, Cursor, and Codex
lead: Point your AI coding agent at PresentMyDiagrams and describe your system in plain English. Repository rules, a closed JSON schema, offline layout, and automated browser checks keep even smaller models accurate.
faq:
  - q: Which AI coding agents work with PresentMyDiagrams?
    a: Any agent that can read repository files and run terminal commands, including Claude Code, Cursor, and Codex. The repo includes AGENTS.md authoring rules that guide every step.
  - q: How does PresentMyDiagrams stop AI agents from breaking layouts or inventing fields?
    a: The schema rejects unknown properties and invalid references, elkjs computes deterministic coordinates offline, and Playwright checks every rendered card, edge, slide, and step for truncation and overlaps.
  - q: Does PresentMyDiagrams send my architecture diagrams to a server?
    a: No. The scripts and built dist/index.html perform zero network requests. A cloud AI agent still sends what it reads to its model provider under that provider's terms.
---

## Why agents struggle with freeform diagrams

Most AI agents fail at diagramming for two reasons: they guess X/Y coordinates blindly, and they invent undocumented visual styles. That produces overlapping text, clipped boxes, and unmaintainable XML diffs.

PresentMyDiagrams solves both problems with strict separation of concerns:

1. **Agents write content, not coordinates:** Diagram files hold structured JSON describing cards, ports, edges, detail notes, slides, and reveal steps.
2. **Closed JSON schema:** `030-diagrams/010-schema.json` enforces character limits, valid tones, and reference integrity. `npm run check:schema` rejects bad edits immediately.
3. **Deterministic offline layout:** `npm run layout` sizes every card from its real content using shared viewer metrics and runs `elkjs` to place boxes without overlapping neighbors or pinned cards.
4. **Automated browser verification:** `npm run verify` opens the built `dist/index.html` over `file://` in Chromium and WebKit, failing on any console error, network request, overlap, or truncated label.

## Typical agent prompt loop

```text
"Draw our checkout flow: Customer, Order API, Payment retry queue,
Orders table, and the fraud scoring service we plan to add.
Add walkthrough slides that reveal each step one at a time,
and let readers click Orders to open its ER schema."
```

From that single prompt, the agent:

- Chooses the right outcome (diagram, deck, step-by-step reveal, or linked diagrams) using `030-diagrams/AGENTS.md`.
- Edits the diagram JSON in `030-diagrams/`.
- Runs `npm run layout` to compute clean positions without moving pinned cards.
- Runs `npm run verify` and inspects the captured screenshots in `.verify-artifacts/`.
- Hands you a fresh `dist/index.html` ready to double-click.

## Keeping diagrams in sync with code

Because diagrams live in the same Git workflow as your engineering docs, updating them after a pull request takes one sentence: *"Update the checkout diagram to add a Loyalty Program card connected to Order App."* The agent updates the JSON, re-runs layout, verifies zero overlaps, and leaves a clean, reviewable diff.

See the result in the [live interactive demo](https://presentmydiagrams.com/demo/), compare with [Mermaid](https://presentmydiagrams.com/vs-mermaid/), or read about [offline HTML delivery](https://presentmydiagrams.com/offline-html-diagrams/).
