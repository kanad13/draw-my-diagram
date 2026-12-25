# DrawMyDiagram

**Interactive architecture diagrams and walkthrough decks that your AI coding agent can maintain, in one offline HTML file.**

Diagrams drawn by hand fall behind when a codebase changes quickly. DrawMyDiagram gives your AI coding agent a strict JSON format, a layout script, and automated checks. You describe a change in plain English, and the agent updates the diagram. A walkthrough deck is a set of slides that move across the same diagram, so your presentation and your diagram never differ.

An AI coding agent is a tool such as Claude Code, Codex, or Cursor that reads and edits files in a folder.

![Multi-Cloud Active-Passive Deployment in DrawMyDiagram](010-docs/010-assets/020-multi-cloud-deployment.png)

## What You Get

- **Your agent draws and places the cards:**
  - You describe a system or a change in plain English.
  - A closed schema (a fixed list of allowed fields) rejects invalid diagrams.
  - An offline script calculates every size and position.
  - Automated checks find overlaps, cut-off text, and broken links.
- **Readers explore the diagram:**
  - Select a card or a line to read its details in a side drawer.
  - Search by title, tag, subtitle, or ID.
  - Zoom into any part by dragging a box around it with the right mouse button.
  - Open a more detailed diagram from a card, then go back to the same place.
  - Read in a light or a dark theme, with or without motion.
- **You present from the same canvas:**
  - Slides frame one part of the diagram and dim the rest.
  - A slide can reveal its cards one step at a time.
- **You share one file:**
  - The build writes `dist/index.html`, about 610 KB with all samples.
  - The file opens with a double-click and needs no server.
  - The file never contacts the network.
  - One command exports a deck or a diagram to PDF.

**Your diagrams stay on your computer.** Layout, checks, PDF export, and viewing all run on your machine. You need no website, account, or upload.

## See It Work

Press play on a video. The videos have no sound, and a label names each mouse button and key.

**Zoom into any part:** hold the right mouse button, drag a box, then double right-click to zoom back out.

<!-- video:zoom -->

https://github.com/user-attachments/assets/51caf4fc-a0b9-458a-8d9b-83cafc5a6f10

<!-- /video:zoom -->

**Read the rule behind a line:** select its button to open the detail drawer.

<!-- video:details -->

https://github.com/user-attachments/assets/92301fa0-cb29-4151-83f5-428c6d6b5b65

<!-- /video:details -->

**Present from the same canvas:** each press of the right arrow reveals the next step or slide.

<!-- video:present -->

https://github.com/user-attachments/assets/5b13fb4d-f272-42b7-af89-162b9708aea5

<!-- /video:present -->

**Go one level deeper:** open a detailed diagram from a card, then go back.

<!-- video:linked -->

https://github.com/user-attachments/assets/f6c365ed-fe09-4877-9782-3ad6a65e8c64

<!-- /video:linked -->

## Try It

You need [Node.js 22 or newer](https://nodejs.org), which includes the `npm` command. Clone into a folder whose path has no `#` character, because the build cannot read such a path.

1. Run `npm install`.
2. Run `npm run build`.
3. Double-click `dist/index.html`. The guided tour opens. Press the right arrow to learn the viewer in six slides.

Then open the folder with your AI coding agent and describe your system. For example:

- *"Draw our checkout flow: API, payment retry queue, orders table, and the fraud scoring that we plan to add."*
- *"Make slides that walk new hires through our checkout flow."*
- *"Explain our checkout flow one piece at a time."*

The [user guide](010-docs/030-user-guide.md) covers everything after that, starting with [the kinds of result you can ask for](010-docs/030-user-guide.md#2-choose-your-outcome).

## How It Works

**Diagram: Plain-English prompts turn into one verified offline HTML file in five steps**

```mermaid
---
title: "DrawMyDiagram Authoring and Build Pipeline"
---
flowchart LR
  classDef default fill:#64748B1F,stroke:#64748B,stroke-width:1.5px;
  classDef c1 fill:#2563EB24,stroke:#3B82F6,stroke-width:2px;
  classDef c2 fill:#7C3AED24,stroke:#8B5CF6,stroke-width:1.5px;
  classDef c3 fill:#05966924,stroke:#10B981,stroke-width:1.5px;
  classDef c4 fill:#D9770624,stroke:#F59E0B,stroke-width:1.5px;
  classDef c5 fill:#DC262624,stroke:#EF4444,stroke-width:2px;

  Prompt["1. Describe System<br/>━━━<br/>Plain-English prompt"]:::c1
  Json["2. Edit Diagram JSON<br/>━━━<br/>Closed schema"]:::c2
  Layout["3. Offline Layout<br/>━━━<br/>npm run layout"]:::c3
  Verify["4. Automated Checks<br/>━━━<br/>npm run verify"]:::c4
  Html["5. Open Offline HTML<br/>━━━<br/>dist/index.html"]:::c5

  Prompt -->|"AI edits"| Json
  Json -->|"card content"| Layout
  Layout -->|"positions"| Verify
  Verify -->|"builds and tests"| Html
```

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts a local server that reloads after each edit. |
| `npm run layout -- <id>` | Sizes and places the cards of one diagram. Without `-- <id>`, it handles every diagram. |
| `npm run build` | Checks the viewer's types and writes `dist/index.html`. It does not check diagram files. |
| `npm run setup:browser` | Downloads the browsers that the PDF export and the checks use: Chromium, and WebKit for Safari. Run it once. |
| `npm run verify` | Runs [every check](090-tests/README.md), including a new build. |
| `npm run export:pdf -- <id>` | Builds the viewer and writes `exports/<id>.pdf`. |
| `npm run videos:record` | Records the demo videos into `exports/videos/`. It needs [ffmpeg](https://ffmpeg.org) and uploads nothing. |
| `npm run videos:publish` | Uploads the videos and writes their addresses into this file. It needs the [GitHub CLI](https://cli.github.com) with write access to the repository. |
| `npm run capture:docs` | Takes the screenshots in the docs again. It needs a fresh build and every bundled sample. The checks fail when the viewer is newer than the screenshots. |

The viewer uses React, React Flow (`@xyflow/react`), and Tailwind CSS. Vite bundles it into one file. `elkjs`, a graph layout library, runs only on your machine and never in the browser. Playwright, a browser automation tool, opens the built file and checks it.

## Where to Go Next

- **Use the viewer and create diagrams:** [User guide](010-docs/030-user-guide.md)
- **Compare it with draw.io, Excalidraw, Mermaid, D2, and tldraw:** [Tool comparison](010-docs/040-tool-comparison.md)
- **Read the diagram format:** [Authoring rules](030-diagrams/AGENTS.md) and [schema](030-diagrams/010-schema.json)
- **Change the viewer:** [Repository rules](AGENTS.md), [viewer architecture](020-app/README.md#architecture-and-how-to-extend), and [checks](090-tests/README.md)
- **See what is planned and why it works this way:** [Plan](010-docs/010-plan.md) and [decisions](010-docs/020-decisions.md)

## Scope and Repository Layout

| In scope | Out of scope |
| :--- | :--- |
| One offline HTML file that opens with a double-click | Web hosting, databases, or several people editing at once |
| Text-first cards, ports, lines, and controls | Icon packs, web fonts, or anything loaded from the internet |
| Offline layout that keeps positions you fixed by hand | Automatic layout inside the browser |
| One closed JSON format for every diagram | Freehand drawing, or custom code for one diagram |
| Local checks and PDF export by command | Export or share buttons in the viewer, and PowerPoint export |

| Path | Role |
| :--- | :--- |
| [010-docs/](010-docs/README.md) | User guide, tool comparison, screenshots, plan, and decisions |
| [020-app/](020-app/README.md) | The viewer |
| [030-diagrams/](030-diagrams/README.md) | Diagram files, their schema, and the authoring rules |
| [040-scripts/](040-scripts/README.md) | Layout, PDF export, and screenshot scripts |
| [090-tests/](090-tests/README.md) | Every automated check |

Folder numbers `050-` to `080-` are free for later use.

## Creator and License

[Kunal Pathak](https://www.kunal-pathak.com) created DrawMyDiagram and publishes the source at [github.com/kanad13/draw-my-diagram](https://github.com/kanad13/draw-my-diagram). The code uses the [MIT license](LICENSE), so you can use, change, and share it if you keep the copyright notice.

Every package inside the built file uses the MIT, ISC, or BSD-3-Clause license, and the file carries each license text. The built file and each diagram file credit the tool. That credit does not claim that the tool's creator drew your diagrams. Select **i** in the bottom-left bar to see the credit and the licenses.
