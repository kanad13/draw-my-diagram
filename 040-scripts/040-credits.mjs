/**
 * Creator credit read from `package.json` for builds, layout, and tests.
 *
 * Architectural Purpose:
 *   Keeps the creator name, website, and repository in one file, so the HTML
 *   metadata, the info popup, and every diagram JSON always show the same credit.
 *
 * Approach & Invariants:
 *   `MADE_WITH` credits the tool, never the author of a diagram. It must equal
 *   the `madeWith` constant in `030-diagrams/010-schema.json`; a regression test
 *   fails when the two differ.
 */
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/** Credit stamped into diagram JSON files. */
export const MADE_WITH = Object.freeze({
  tool: 'DrawMyDiagram',
  creator: pkg.author.name,
  website: pkg.author.url,
  repository: pkg.homepage,
});

/** Tool version and license shown beside the credit in the viewer. */
export const TOOL_VERSION = pkg.version;
export const TOOL_LICENSE = pkg.license;

/**
 * Returns a copy of a diagram with the current tool credit near the top of the file.
 *
 * @param {object} doc Parsed diagram document.
 * @returns {object} Diagram whose `madeWith` field follows `id`.
 */
export function stampCredit(doc) {
  const { id, madeWith: _replaced, ...rest } = doc;
  return { id, madeWith: { ...MADE_WITH }, ...rest };
}
