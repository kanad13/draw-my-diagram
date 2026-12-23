/**
 * Checks the PDF files that `040-scripts/050-export-pdf.mjs` writes.
 *
 * Architectural Purpose:
 *   Proves that a real exported file has the right pages and real text, because
 *   a successful print call alone says nothing about the content.
 *
 * Approach & Invariants:
 *   Exports every deck and one plain diagram to a temporary folder. Each deck
 *   page must contain its slide title and exactly the cards that the slide targets.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChromium } from '../040-scripts/030-browser.mjs';
import { exportPdf } from '../040-scripts/050-export-pdf.mjs';

const DIAGRAMS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '030-diagrams');

/**
 * Finds the cards that one slide must print, including cards inside targeted groups.
 *
 * @param {object} doc Parsed diagram JSON.
 * @param {object} slide Slide from the same diagram.
 * @returns {object[]} Targeted nodes.
 */
function listTargets(doc, slide) {
  const parentOf = new Map(doc.nodes.map((node) => [node.id, node.parentId]));
  const isTargeted = (id) => Boolean(id) && (slide.targetIds.includes(id) || isTargeted(parentOf.get(id)));
  return doc.nodes.filter((node) => isTargeted(node.id));
}

async function main() {
  const docs = fs
    .readdirSync(DIAGRAMS_DIR)
    .filter((file) => file.endsWith('.json') && file !== '010-schema.json')
    .map((file) => JSON.parse(fs.readFileSync(path.join(DIAGRAMS_DIR, file), 'utf8')));
  const decks = docs.filter((doc) => doc.slides?.length);
  const plain = docs.filter((doc) => !doc.slides?.length).slice(0, 1);
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmd-export-'));
  const browser = await launchChromium();
  try {
    for (const doc of [...decks, ...plain]) {
      const file = path.join(outDir, `${doc.id}.pdf`);
      const pages = await exportPdf(browser, doc.id, file);
      const pdf = fs.readFileSync(file, 'latin1');
      const expected = doc.slides?.length
        ? doc.slides.map((slide) => ({ title: slide.title, nodes: listTargets(doc, slide) }))
        : [{ title: '', nodes: doc.nodes }];

      assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, expected.length, `${doc.id}: wrong page count in the PDF`);
      assert.ok(pdf.includes('/ToUnicode'), `${doc.id}: the PDF has no selectable text`);
      expected.forEach(({ title, nodes }, index) => {
        const { text, cards } = pages[index];
        const label = `${doc.id} page ${index + 1}`;
        assert.deepEqual([...cards].sort(), nodes.map((node) => node.id).sort(), `${label}: wrong cards`);
        for (const wanted of [title, ...nodes.map((node) => node.title)]) {
          assert.ok(text.includes(wanted), `${label}: "${wanted}" is missing`);
        }
        assert.doesNotMatch(text, /Step \d+ of \d+|Open ›/, `${label}: prints a control`);
      });
    }
    await assert.rejects(exportPdf(browser, '999-missing', path.join(outDir, 'x.pdf')), /No diagram "999-missing"/);
    console.log(`Export verification passed (${decks.length + plain.length} PDF files).`);
  } finally {
    await browser.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`Export verification failed: ${err.message}`);
  process.exit(1);
});
