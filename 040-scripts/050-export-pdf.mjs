/**
 * Exports one diagram or deck from `dist/index.html` to a PDF file.
 *
 * Architectural Purpose:
 *   Gives readers a printable copy without adding an export button or a PDF
 *   library to the viewer. The browser that already runs the checks prints it.
 *
 * Approach & Invariants:
 *   Copies the rendered canvas of each slide into one printable page, so text
 *   stays selectable and lines stay sharp. A deck gives one page per slide with
 *   every reveal step shown. A diagram without slides gives one page. Controls
 *   and the MiniMap are left out, and every page uses the light theme.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from './030-browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_HTML = path.join(ROOT, 'dist', 'index.html');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');
const SCREEN = { width: 1440, height: 900 };

/**
 * Builds print styles for pages with the exact size of the viewer's canvas.
 *
 * @param {{ width: number, height: number }} size Canvas size in pixels.
 * @returns {string} CSS for the printable document.
 */
const buildPrintCss = (size) => `
  @page { size: ${size.width}px ${size.height}px; margin: 0; }
  html, body { height: auto !important; overflow: visible !important; }
  .pdf-page { width: ${size.width}px; height: ${size.height}px; position: relative; overflow: hidden; break-after: page; }
  .pdf-page:last-child { break-after: auto; }
`;

/**
 * Lists the addresses that become PDF pages.
 *
 * @param {object} doc Parsed diagram JSON.
 * @returns {string[]} One address per slide, or the Overview address without slides.
 */
export function listPageAddresses(doc) {
  if (!doc.slides?.length) return [`#/${doc.id}/overview`];
  // The viewer uses the last valid step for a large number, so each page shows every card.
  return doc.slides.map((_, index) => `#/${doc.id}/slide/${index + 1}/step/999`);
}

/**
 * Writes one diagram to a PDF file.
 *
 * @param {import('playwright').Browser} browser Running browser.
 * @param {string} diagramId Diagram ID, such as `050-incident-walkthrough`.
 * @param {string} outFile Path of the PDF to write.
 * @returns {Promise<{ text: string, cards: string[] }[]>} Visible text and card IDs of each page.
 * @throws {Error} When the diagram or the built viewer is missing, or a page requests the network.
 */
export async function exportPdf(browser, diagramId, outFile) {
  const jsonFile = path.join(DIAGRAMS_DIR, `${diagramId}.json`);
  if (!fs.existsSync(jsonFile)) {
    const names = fs
      .readdirSync(DIAGRAMS_DIR)
      .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
      .map((f) => f.replace('.json', ''))
      .sort();
    throw new Error(`No diagram "${diagramId}" in 030-diagrams/. Available: ${names.join(', ') || 'none'}`);
  }
  if (!fs.existsSync(DIST_HTML)) throw new Error('No dist/index.html. Run "npm run build" first.');
  const doc = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));

  // Reduced motion makes camera moves instant and stops the moving dots.
  const context = await browser.newContext({ viewport: SCREEN, colorScheme: 'light', reducedMotion: 'reduce' });
  try {
    const viewer = await context.newPage();
    const blocked = await blockNetwork(viewer);
    const canvases = [];
    let css = '';
    let size = SCREEN;
    for (const address of listPageAddresses(doc)) {
      // A blank page between slides forces a full load, so no slide inherits the last camera.
      await viewer.goto('about:blank');
      await viewer.goto(`${pathToFileURL(DIST_HTML)}${address}`);
      await viewer.locator('.react-flow__node').first().waitFor({ state: 'attached' });
      await viewer.waitForTimeout(500);
      const shown = await viewer.evaluate(() => window.location.hash);
      if (!shown.startsWith(`#/${doc.id}/`)) {
        throw new Error(`dist/index.html does not contain "${doc.id}". Run "npm run build" again.`);
      }
      const page = await viewer.evaluate(() => {
        const live = document.querySelector('.react-flow');
        const size = { width: live.clientWidth, height: live.clientHeight };
        // Slide View keeps other slides faintly visible. On paper they look like printing errors.
        for (const element of live.querySelectorAll('.react-flow__viewport *')) {
          if (Number(getComputedStyle(element).opacity) <= 0.1) element.dataset.pdfSkip = 'true';
        }
        const canvas = live.cloneNode(true);
        canvas
          .querySelectorAll(
            '.react-flow__panel:not([data-dmd-slide-title-banner]), [data-dmd-slide-step], [data-dmd-diagram-link], [data-pdf-skip]'
          )
          .forEach((element) => element.remove());
        const styles = [...document.querySelectorAll('style')].map((style) => style.textContent);
        return { html: canvas.outerHTML, css: styles.join('\n'), size };
      });
      canvases.push(page.html);
      ({ css, size } = page);
    }

    const printer = await context.newPage();
    await printer.setContent(
      `<title>${doc.title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title><style>${css}</style><style>${buildPrintCss(size)}</style>` +
        canvases.map((html) => `<div class="pdf-page">${html}</div>`).join('')
    );
    await printer.emulateMedia({ media: 'screen' });
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await printer.pdf({
      path: outFile,
      width: `${size.width}px`,
      height: `${size.height}px`,
      printBackground: true,
    });
    if (blocked.length > 0) throw new Error(`The viewer requested the network: ${blocked.join(', ')}`);
    return await printer.locator('.pdf-page').evaluateAll((pages) =>
      pages.map((page) => ({
        text: page.innerText,
        cards: [...page.querySelectorAll('.react-flow__node')].map((card) => card.dataset.id),
      }))
    );
  } finally {
    await context.close();
  }
}

async function main() {
  const diagramId = process.argv[2]?.replace(/\.json$/, '');
  if (!diagramId) throw new Error('Name one diagram: npm run export:pdf -- 050-incident-walkthrough');
  const outFile = path.join(ROOT, 'exports', `${diagramId}.pdf`);
  const browser = await launchChromium();
  try {
    const pages = await exportPdf(browser, diagramId, outFile);
    console.log(`Wrote ${path.relative(ROOT, outFile)} (${pages.length} page${pages.length === 1 ? '' : 's'}).`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`PDF export failed: ${err.message}`);
    process.exit(1);
  });
}
