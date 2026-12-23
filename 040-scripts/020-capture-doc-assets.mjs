/**
 * Captures crisp Retina PNG documentation screenshots from `dist/index.html`.
 *
 * Launches local Playwright Chromium against `file://` so every screenshot in
 * `010-docs/010-assets/` reflects the exact delivered offline artifact without
 * running a web server or calling external URLs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from './030-browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_HTML = path.join(ROOT, 'dist', 'index.html');
const ASSETS_DIR = path.join(ROOT, '010-docs', '010-assets');

/**
 * Frames the whole diagram in the space that open panels leave free.
 *
 * @param {import('playwright').Page} page Page that shows the viewer.
 */
async function fitCanvas(page) {
  // A pointer left on a card would fade the rest of the diagram and show a tooltip.
  await page.mouse.move(5, 5);
  // An opening drawer narrows the canvas a moment later, and an early fit would use the old width.
  await page.waitForTimeout(250);
  await page.locator('select[aria-label="Zoom preset"]').selectOption('fit');
  await page.waitForTimeout(350);
}

/**
 * Opens a slide by address and waits for the camera to stop.
 *
 * @param {import('playwright').Page} page Page that shows the viewer.
 * @param {string} hash Address such as `#/050-incident-walkthrough/slide/2`.
 */
async function openAddress(page, hash) {
  await page.evaluate((next) => {
    window.location.hash = next;
  }, hash);
  await page.waitForTimeout(800);
}

async function main() {
  if (!fs.existsSync(DIST_HTML)) {
    throw new Error('dist/index.html missing. Run npm run build first.');
  }
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const browser = await launchChromium();
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 760 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    await blockNetwork(page);

    await page.goto(pathToFileURL(DIST_HTML).toString(), { waitUntil: 'load' });
    await page.waitForSelector('.react-flow__viewport', { timeout: 10000 });

    const switcher = page.locator('select[aria-label="Select diagram"]');

    // 1. Clean Ticket Management overview.
    await switcher.selectOption('030-ticket-management');
    await fitCanvas(page);
    await page.screenshot({ path: path.join(ASSETS_DIR, '010-ticket-management.png') });

    // 2. Clean Multi-Cloud Deployment overview.
    await switcher.selectOption('040-multi-cloud-deployment');
    await fitCanvas(page);
    await page.screenshot({ path: path.join(ASSETS_DIR, '020-multi-cloud-deployment.png') });

    // 3. Interactive DetailDrawer triggered from an edge policy button.
    const mtlsBtn = page.locator('[data-dmd-edge-button="e-aws-gw-workers"]');
    if ((await mtlsBtn.count()) > 0) {
      await mtlsBtn.click({ force: true });
    } else {
      await page.locator('[data-dmd-edge-button]').first().click({ force: true });
    }
    await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
    await fitCanvas(page);
    await page.screenshot({ path: path.join(ASSETS_DIR, '030-interactive-drawer.png') });
    await page.locator('button[aria-label="Close detail drawer"]').click();

    // 4. DevTools panel + NodeSearch open on Ticket Management.
    await switcher.selectOption('030-ticket-management');
    await fitCanvas(page);
    await page.locator('button[aria-label="Toggle DevTools"]').click();
    await page.locator('aside[aria-label="DevTools panel"]').waitFor({ state: 'visible', timeout: 3000 });
    const search = page.locator('input[aria-label="Search nodes"]');
    await search.click();
    await search.fill('SLA');
    await page.locator('ul[role="listbox"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(ASSETS_DIR, '040-devtools-and-search.png') });

    // Close DevTools and clear search before capturing Slide View and Dark Mode.
    await page.locator('button[aria-label="Close DevTools"]').click();
    await search.fill('');
    await search.blur();

    // 5. Slide View walkthrough on 050-incident-walkthrough (Slide 2: textCard + live timeline).
    await switcher.selectOption('050-incident-walkthrough');
    await page.locator('[data-dmd-slide-controls="true"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.waitForTimeout(300);
    await openAddress(page, '#/050-incident-walkthrough/slide/2/step/3');
    await page.screenshot({ path: path.join(ASSETS_DIR, '050-slide-walkthrough.png') });

    // 6. First slide of the guided tour, which the viewer opens by default.
    await openAddress(page, '#/020-guided-tour/slide/1');
    await page.screenshot({ path: path.join(ASSETS_DIR, '070-guided-tour.png') });

    // 7. Reveal in progress: two of three timeline cards are visible.
    await openAddress(page, '#/050-incident-walkthrough/slide/2/step/2');
    await page.screenshot({ path: path.join(ASSETS_DIR, '080-reveal-steps.png') });

    // 8. Linked diagram opened from a card, with the button that returns to it.
    await openAddress(page, '#/020-guided-tour/slide/4');
    await page.locator('[data-dmd-diagram-link]').click();
    await page.locator('[data-dmd-back="true"]').waitFor({ state: 'visible', timeout: 3000 });
    await fitCanvas(page);
    await page.screenshot({ path: path.join(ASSETS_DIR, '090-linked-diagram.png') });

    // 9. Info popup with creator, source, and licenses.
    await page.locator('button[aria-label="Toggle about panel"]').click();
    await page.locator('[data-dmd-about="true"]').waitFor({ state: 'visible', timeout: 3000 });
    await page.screenshot({ path: path.join(ASSETS_DIR, '100-info-popup.png') });
    await page.keyboard.press('Escape');

    // 10. Dark Mode view of Multi-Cloud Active-Passive Deployment.
    await switcher.selectOption('040-multi-cloud-deployment');
    await fitCanvas(page);
    const themeBtn = page.locator('button[aria-label="Cycle color theme"]');
    await themeBtn.click();
    await themeBtn.click();
    await page.waitForFunction(() => document.documentElement.classList.contains('dark'), {
      timeout: 3000,
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ASSETS_DIR, '060-dark-mode.png') });

    console.log('Captured 10 documentation assets in 010-docs/010-assets/.');
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
