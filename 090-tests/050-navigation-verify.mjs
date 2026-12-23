/**
 * Browser checks for the info popup and creator credit in the built `dist/index.html`.
 *
 * Architectural Purpose:
 *   Covers interactive features that `030-visual-verify.mjs` does not, so that
 *   file stays an unchanged guard for existing geometry, dimming, and themes.
 *
 * Approach & Invariants:
 *   Runs each scenario on its own page over `file://`, several at a time. Every
 *   scenario fails on a page error, a console error, or any network request.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MADE_WITH } from '../040-scripts/040-credits.mjs';
import { blockNetwork, launchChromium } from '../040-scripts/030-browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_HTML = path.join(ROOT, 'dist', 'index.html');
const VIEWER_URL = pathToFileURL(DIST_HTML).toString();
// Four pages keep the run short without starving camera timing on small CI machines.
const PARALLEL_PAGES = 4;

const button = (page, label) => page.locator(`button[aria-label="${label}"]`);
const about = (page) => page.locator('[data-dmd-about="true"]');
const shortcuts = (page) => page.locator('[data-dmd-shortcuts-popover="true"]');

const SCENARIOS = {
  'built HTML carries the credit and license notices': async () => {
    const html = fs.readFileSync(DIST_HTML, 'utf8');
    const banner = html.slice(0, html.indexOf('<html'));
    for (const value of [MADE_WITH.creator, MADE_WITH.website, MADE_WITH.repository]) {
      assert.ok(banner.includes(value), `HTML banner misses ${value}`);
      assert.ok(html.includes(`content="${value}"`), `HTML metadata misses ${value}`);
    }
    const notices = html.slice(html.indexOf('id="dmd-licenses"'));
    for (const pkg of ['react', 'react-dom', 'scheduler', '@xyflow/react', '@xyflow/system', 'zustand', 'd3-ease', 'tailwindcss']) {
      assert.match(notices, new RegExp(`(^|\\n|>)${pkg} \\d+\\.\\d+`), `license notices miss ${pkg}`);
    }
  },

  'info popup shows safe links and licenses, and closes by layer': async (page) => {
    await button(page, 'Toggle about panel').click();
    const text = await about(page).innerText();
    assert.ok(text.includes(MADE_WITH.creator) && text.includes('MIT license'));
    const links = await about(page).locator('a').evaluateAll((els) =>
      els.map((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel }))
    );
    assert.deepEqual(links.map((l) => l.href), [MADE_WITH.website, MADE_WITH.repository]);
    assert.ok(links.every((l) => l.target === '_blank' && l.rel.includes('noopener')));
    await about(page).getByRole('button', { name: 'Show licenses' }).click();
    assert.match(await about(page).locator('[data-dmd-licenses="true"]').innerText(), /Permission is hereby granted/);

    await page.locator('.react-flow__pane').click({ position: { x: 700, y: 20 } });
    assert.equal(await about(page).count(), 0, 'canvas click left the popup open');
    await button(page, 'Toggle about panel').click();
    await page.keyboard.press('?');
    assert.equal(await about(page).count(), 0, 'shortcuts popup opened over the info popup');
    assert.equal(await shortcuts(page).count(), 1);
    await button(page, 'Toggle about panel').click();
    assert.equal(await shortcuts(page).count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await about(page).count(), 0, 'Escape left the info popup open');
  },

  'bottom bars never overlap while the detail drawer narrows the canvas': async (page) => {
    await page.locator('select[aria-label="Select diagram"]').selectOption('050-incident-walkthrough');
    for (const width of [1440, 1280, 1180]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(500);
      await page.locator('[data-dmd-node="exec-summary"]').click({ position: { x: 40, y: 30 } });
      await page.locator('[data-dmd-detail-drawer="true"]').waitFor();
      const gap = await page.evaluate(() => {
        const left = document.querySelector('.react-flow__panel.bottom.left').getBoundingClientRect();
        const center = document.querySelector('[data-dmd-slide-controls="true"]').getBoundingClientRect();
        return center.left - left.right;
      });
      assert.ok(gap >= 0, `bottom bars overlap by ${-gap}px at ${width}px`);
      await page.keyboard.press('Escape');
    }
  },
};

/**
 * Runs one scenario on a fresh page and returns its failure message, if any.
 *
 * @param {import('playwright').Browser} browser Running browser.
 * @param {string} name Scenario name for the report.
 * @returns {Promise<string | null>} Failure message, or `null` on success.
 */
async function runScenario(browser, name) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const problems = [];
  try {
    const page = await context.newPage();
    const blocked = await blockNetwork(page);
    page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`);
    });
    await page.goto(VIEWER_URL);
    await page.locator('.react-flow__node').first().waitFor();
    await SCENARIOS[name](page);
    if (blocked.length > 0) problems.push(`network requests: ${blocked.join(', ')}`);
  } catch (err) {
    problems.push(err.message);
  } finally {
    await context.close();
  }
  return problems.length > 0 ? `${name}: ${problems.join('; ')}` : null;
}

async function main() {
  const names = Object.keys(SCENARIOS);
  const queue = [...names];
  const failures = [];
  const browser = await launchChromium();
  try {
    await Promise.all(
      Array.from({ length: PARALLEL_PAGES }, async () => {
        while (queue.length > 0) {
          const failure = await runScenario(browser, queue.shift());
          if (failure) failures.push(failure);
        }
      })
    );
  } finally {
    await browser.close();
  }
  if (failures.length > 0) {
    console.error('Navigation verification failed:');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(`Navigation verification passed (${names.length} scenarios).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
