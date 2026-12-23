/**
 * Captures the screenshots in `010-docs/010-assets/` from `dist/index.html`.
 *
 * Architectural Purpose:
 *   Keeps every picture in the docs equal to the delivered file, because the
 *   pictures come from that file and not from a development server.
 *
 * Approach & Invariants:
 *   Pauses motion, so a new run changes a picture only when the viewer or a sample
 *   changes. Each picture starts from a fresh page, so no picture depends on the one
 *   before. Files are replaced together after every capture succeeds.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from './030-browser.mjs';
import { DIST_HTML, ROOT, assertFreshBuild, isCommand, listDiagramIds } from './060-project-files.mjs';

const ASSETS_DIR = path.join(ROOT, '010-docs', '010-assets');

const fit = (page) => page.locator('select[aria-label="Zoom preset"]').selectOption('fit');

/** One entry per picture: file name, start address, and the steps that prepare the page. */
const SHOTS = [
  { file: '010-ticket-management.png', address: '030-ticket-management/overview' },
  { file: '020-multi-cloud-deployment.png', address: '040-multi-cloud-deployment/overview' },
  {
    file: '030-interactive-drawer.png',
    address: '040-multi-cloud-deployment/overview',
    prepare: async (page) => {
      await page.locator('[data-dmd-edge-button="e-aws-gw-workers"]').click();
      await page.locator('[data-dmd-detail-drawer="true"]').waitFor();
      await page.waitForTimeout(300);
      await fit(page);
    },
  },
  {
    file: '040-devtools-and-search.png',
    address: '030-ticket-management/overview',
    prepare: async (page) => {
      await page.locator('[data-dmd-devtools]').click();
      await page.locator('aside[aria-label="DevTools panel"]').waitFor();
      await page.waitForTimeout(300);
      await fit(page);
      await page.locator('input[aria-label="Search cards"]').fill('SLA');
      await page.locator('[data-dmd-search-result]').first().waitFor();
    },
  },
  { file: '050-slide-walkthrough.png', address: '050-incident-walkthrough/slide/2/step/3' },
  {
    file: '060-dark-mode.png',
    address: '040-multi-cloud-deployment/overview',
    prepare: async (page) => {
      const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
      for (let press = 0; press < 3 && !(await isDark()); press += 1) await page.locator('[data-dmd-theme]').click();
      if (!(await isDark())) throw new Error('The theme button never reached dark mode.');
    },
  },
  { file: '070-guided-tour.png', address: '020-guided-tour/slide/1' },
  { file: '080-reveal-steps.png', address: '050-incident-walkthrough/slide/2/step/2' },
  {
    file: '090-linked-diagram.png',
    address: '020-guided-tour/slide/4',
    prepare: async (page) => {
      await page.locator('[data-dmd-node="drill-in"] [data-dmd-diagram-link]').click();
      await page.locator('[data-dmd-back="true"]').waitFor();
    },
  },
  {
    file: '100-info-popup.png',
    address: '020-guided-tour/slide/1',
    prepare: async (page) => {
      await page.locator('button[aria-label="Toggle about panel"]').click();
      await page.locator('[data-dmd-about="true"]').waitFor();
    },
  },
  { file: '110-building-blocks.png', address: '090-smoke-fixture/overview' },
];

async function main() {
  assertFreshBuild();
  const available = listDiagramIds();
  const missing = [...new Set(SHOTS.map((shot) => shot.address.split('/')[0]))].filter((id) => !available.includes(id));
  if (missing.length > 0) throw new Error(`The screenshots need the sample diagrams ${missing.join(', ')}.`);

  const draftDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmd-assets-'));
  const browser = await launchChromium();
  try {
    for (const { file, address, prepare } of SHOTS) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 760 },
        deviceScaleFactor: 2,
        colorScheme: 'light',
        reducedMotion: 'reduce',
      });
      const problems = await blockNetwork(context);
      const page = await context.newPage();
      page.on('pageerror', (err) => problems.push(err.message));
      await page.goto(`${pathToFileURL(DIST_HTML)}#/${address}`);
      await page.locator('.react-flow__node').first().waitFor();
      // The viewer frames a new diagram a second time after 120 ms, and nothing on the page marks that.
      await page.waitForTimeout(500);
      await prepare?.(page);
      // A pointer left on a card would fade the rest of the diagram and show a note.
      await page.mouse.move(2, 2);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(draftDir, file) });
      if (problems.length > 0) throw new Error(`${file}: ${problems.join(', ')}`);
      await context.close();
    }
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
    for (const { file } of SHOTS) fs.copyFileSync(path.join(draftDir, file), path.join(ASSETS_DIR, file));
    console.log(`Captured ${SHOTS.length} screenshots in 010-docs/010-assets/.`);
  } finally {
    await browser.close();
    fs.rmSync(draftDir, { recursive: true, force: true });
  }
}

if (isCommand(import.meta.url)) {
  main().catch((err) => {
    console.error(`Capture failed: ${err.message}`);
    process.exit(1);
  });
}
