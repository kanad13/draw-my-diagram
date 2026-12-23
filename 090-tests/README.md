# Verification Suite (`090-tests/`)

## Purpose

Holds every automated check, and names the few points that a person or agent must check by eye.

## Start Here

Run the full suite from the repository root:

```bash
npm run verify
```

It needs Node.js 22 or newer, `npm install`, and one run of `npm run setup:browser`. On Linux, run `npx playwright install --with-deps chromium` instead. Without the matching Chromium, the checks print a warning and use an older download or an installed Chrome.

The [verify workflow](../.github/workflows/verify.yml) runs the same command on GitHub for every pull request and every push to `main`.

## What Each Check Proves

| Command | Run it after | It proves that |
| :--- | :--- | :--- |
| `npm run check:structure` | Moving a file or editing a document | Names and numbers follow the rules, every folder has its two files, each README lists its folder, links and heading links work, and no document has a banner such as `Status: Draft` or `Last updated:`. |
| `npm run check:schema` | Editing a diagram | Every diagram follows the schema, and every reference between nodes, ports, edges, slides, steps, and files is valid. |
| `npm run check:unit` | Changing a script, a rule, or a checker | The layout, deck rules, page addresses, and both checkers give the right result, also for broken input. |
| `npm run build` | Changing the viewer | The viewer code in `020-app/` has no type errors, and the build works. |
| `npm run check:visual` | Changing a diagram or the viewer | In every diagram, slide, and step, everything in the file appears, no text is hidden or cut off, and nothing overlaps. |
| `npm run check:navigation` | Changing the viewer | The controls, shortcuts, and page addresses of the viewer work, and the file carries its credit and licenses. |
| `npm run check:export` | Changing the viewer or the export | Each diagram prints to a PDF with the right pages, cards, lines, and text. A failed export writes no file. |

- The last three commands need a current build, and stop when the build is older than its sources.
- They open the built file over `file://` and fail on any network request.
- `npm run verify` runs all seven in this order.

## When to Run

- **While you work:** Run the checks that the table names for your change.
- **Before you complete any change:** Run `npm run verify`, also for a change to documents only.
- **After the viewer or a sample changes:** Refresh the screenshots as [../010-docs/010-assets/README.md](../010-docs/010-assets/README.md) describes.

## What the Checks Cannot See

- **Label and line:** A label can sit closer to another line than to its own. Look at the pictures in `.verify-artifacts/` after every diagram change.
- **Words in the guide:** No check compares a button name in the user guide with the viewer. Search the guide when you rename a control.
- **Other browsers:** The checks run in Chromium only.
- **Deleted samples:** `check:navigation` uses the bundled samples. It skips a scenario whose sample is missing, and prints how many it skipped.
- **Scripts and tests:** TypeScript checks only `020-app/`.

## Contents

- [AGENTS.md](AGENTS.md): Scope guard and rules for checks.
- [010-structure-check.mjs](010-structure-check.mjs): Names, required files, indexes, links, and banners.
- [020-schema-check.mjs](020-schema-check.mjs): Schema evaluation and references inside and between diagrams.
- [030-visual-verify.mjs](030-visual-verify.mjs): Rendered result of every diagram, slide, and step.
- [040-unit-tests.mjs](040-unit-tests.mjs): Layout, deck rules, page addresses, and shared helpers.
- [050-navigation-verify.mjs](050-navigation-verify.mjs): Controls, shortcuts, addresses, and licenses.
- [060-export-verify.mjs](060-export-verify.mjs): PDF export and its failure cases.
- [070-contract-tests.mjs](070-contract-tests.mjs): Accepted and rejected input for both checkers.

## Navigation

- Parent: [../README.md](../README.md)
- Governance plan: [../010-docs/010-plan.md](../010-docs/010-plan.md)
- Diagrams: [../030-diagrams/README.md](../030-diagrams/README.md)
