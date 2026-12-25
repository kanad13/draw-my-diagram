# Tool Comparison: PresentMyDiagrams and Alternatives

Tools differ in drawing freedom, interactivity, manual speed, and upkeep. The table compares them by need. The sections below it state what each tool does best and where it falls short.

## Side-by-Side Matrix

| Need | PresentMyDiagrams | draw.io | Excalidraw | Mermaid / D2 | tldraw |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Free for work** | Yes (MIT) | Yes (Apache-2.0 code; icon sets have limits) | Yes (MIT) | Yes (MIT / MPL-2.0) | Production use needs a license key |
| **An AI agent maintains it** | Main workflow, with automated checks | Possible through XML | Possible through JSON | Yes, through short text | Yes, through its developer toolkit |
| **Works offline as one file** | Interactive HTML | SVG or PNG; HTML export needs the internet | SVG or PNG | SVG | Needs your own app |
| **Slides** | Built in | Several pages | Frames | Step animations (D2) | Custom code |
| **Step-by-step reveal, linked diagrams** | Built in | Layers and page links | Links between elements | Links; steps (D2) | Custom code |
| **Search** | Built in | Built in | Built in | Browser text search | Custom code |
| **Details on click** | Side drawer | Links and tooltips | Links | Links and tooltips | Custom code |
| **Moving lines** | Built in | Built in | No | Built in | Custom code |
| **Light and dark theme** | Follows the system | Follows the system | Follows the system | Set in the diagram; D2 can follow the system | Built in |
| **Drag and drop by hand** | Drag, copy the positions, and rebuild | Built in | Built in | No | Built in |
| **Shows inside GitHub Markdown** | No (link to the file) | As an image | As an image | Mermaid yes; D2 as an image | No |
| **Cloud vendor icons** | No | Built-in library | Community libraries | Icon links (D2) | Custom code |

## Each Tool

- **PresentMyDiagrams:**
  - Best for diagrams and decks that an AI agent keeps current.
  - Readers get search, a detail drawer, slides, and linked diagrams in one offline file.
  - Every change needs Node.js on your machine and a rebuild.
  - It has no drawing pen, sticky notes, vendor icons, or shared editing.
- **draw.io (`diagrams.net`):**
  - Best for diagrams that you arrange by hand and that need cloud vendor icons.
  - It offers a large shape library, pages, layers, and full control over placement.
  - Its code is Apache-2.0. Its icon sets may not be used in Atlassian products.
  - Hand-placed diagrams take time to update when a system changes.
- **Excalidraw:**
  - Best for live sketching and brainstorming with a team.
  - It is an MIT-licensed whiteboard with plain JSON files, search, and links.
  - It has no moving lines, detail drawer, or table cards with a port for each column.
- **Mermaid and D2:**
  - Best for small diagrams that live next to code as short text.
  - GitHub draws Mermaid inside Markdown. D2 needs an exported image there.
  - Confluence needs a plugin or an exported image for both.
  - Automatic layout limits where you can place boxes. D2 can fix positions with its TALA layout engine.
- **tldraw:**
  - Best for building your own whiteboard product.
  - It offers custom React shapes and starter kits for AI agents.
  - Its source is visible, but the license is not open source.
  - Development is free. Production use needs a trial, a paid commercial license, or a hobby license that tldraw can grant to non-commercial projects.

## Which One to Pick

- **An AI agent maintains your diagrams, and people explore or present them:** PresentMyDiagrams
- **You need vendor icons and exact placement by hand:** draw.io
- **You sketch together in a meeting:** Excalidraw
- **You want a small diagram inside a GitHub page:** Mermaid
- **You build a whiteboard application:** tldraw
