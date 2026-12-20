/**
 * Playwright verification runner for the built offline `dist/index.html` artifact.
 *
 * Loads `dist/index.html` directly over `file://`, aborts and fails on any
 * external HTTP/HTTPS request, checks single-file packaging, runs bounding-box
 * overlap and group-containment assertions before interactive click probes,
 * verifies component behavior, and saves PNG snapshots to `.verify-artifacts/`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_HTML = path.join(DIST_DIR, 'index.html');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');
const ARTIFACTS_DIR = path.join(ROOT, '.verify-artifacts');

function assertSingleFileBundle() {
  if (!fs.existsSync(DIST_HTML)) {
    throw new Error('dist/index.html does not exist. Run npm run build first.');
  }
  const entries = fs.readdirSync(DIST_DIR);
  if (entries.length !== 1 || entries[0] !== 'index.html') {
    throw new Error(`Expected only index.html in dist/, found: ${entries.join(', ')}`);
  }
  const html = fs.readFileSync(DIST_HTML, 'utf8');
  if (/https?:\/\//i.test(html.replace(/http:\/\/www\.w3\.org\/[^\s"'<>]+/gi, ''))) {
    // Allow inert React/library license/namespace strings only by checking active resource tags below.
    const externalResourceRe = /<(script|link|img|iframe)[^>]+(src|href)=["']https?:\/\//i;
    if (externalResourceRe.test(html)) {
      throw new Error('dist/index.html references an external HTTP/HTTPS resource tag.');
    }
  }
}

function resolveChromiumLaunchOptions() {
  const defaultExec = chromium.executablePath();
  if (fs.existsSync(defaultExec)) {
    return { headless: true };
  }

  // Fallback to an already-cached local Playwright Chromium or headless shell binary.
  const cacheDir = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  if (fs.existsSync(cacheDir)) {
    const dirs = fs
      .readdirSync(cacheDir)
      .filter((d) => d.startsWith('chromium_headless_shell-') || d.startsWith('chromium-'))
      .sort()
      .reverse();

    for (const d of dirs) {
      const candidates = [
        path.join(cacheDir, d, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
        path.join(cacheDir, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
        path.join(cacheDir, d, 'chrome-linux', 'chrome'),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return { headless: true, executablePath: candidate };
        }
      }
    }
  }

  return { headless: true, channel: 'chrome' };
}

function rectsOverlap(a, b, tolerance = 1) {
  return (
    a.left < b.right - tolerance &&
    a.right > b.left + tolerance &&
    a.top < b.bottom - tolerance &&
    a.bottom > b.top + tolerance
  );
}

async function main() {
  assertSingleFileBundle();
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

  const diagramFiles = fs
    .readdirSync(DIAGRAMS_DIR)
    .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
    .sort();
  const docs = diagramFiles.map((f) => JSON.parse(fs.readFileSync(path.join(DIAGRAMS_DIR, f), 'utf8')));

  const browser = await chromium.launch(resolveChromiumLaunchOptions());
  const errors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    const blockedRequests = [];
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:')) {
        return route.continue();
      }
      blockedRequests.push(url);
      return route.abort();
    });

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(pathToFileURL(DIST_HTML).toString(), { waitUntil: 'load' });
    await page.waitForSelector('.react-flow__viewport', { timeout: 10000 });

    const switcher = page.locator('select[aria-label="Select diagram"]');
    const optionValues = await switcher.locator('option').evaluateAll((opts) => opts.map((o) => o.value));
    if (optionValues.length !== docs.length) {
      errors.push(`Switcher has ${optionValues.length} options, expected ${docs.length}.`);
    }

    for (const doc of docs) {
      await switcher.selectOption(doc.id);
      await page.waitForTimeout(350);

      // Fit view cleanly via ZoomSelect so screenshots and rects use stable geometry.
      const zoomSelect = page.locator('select[aria-label="Zoom preset"]');
      await zoomSelect.selectOption('fit');
      await page.waitForTimeout(350);

      const nodeCount = await page.locator('[data-dmd-node]').count();
      if (nodeCount !== doc.nodes.length) {
        errors.push(`${doc.id}: rendered ${nodeCount} nodes, expected ${doc.nodes.length}`);
      }

      // Capture clean full-canvas screenshot before opening drawers or DevTools.
      const snapPath = path.join(ARTIFACTS_DIR, `${doc.id}.png`);
      await page.screenshot({ path: snapPath, fullPage: false });

      // Geometry check: sibling overlaps (including appendices) and group containment.
      const geom = await page.evaluate((nodesSpec) => {
        const boxMap = {};
        const groupLabelMap = {};
        const appendixRects = [];

        for (const n of nodesSpec) {
          const el = document.querySelector(`[data-dmd-node="${n.id}"]`);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          boxMap[n.id] = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };

          const labelEl = el.querySelector('[data-dmd-group-label="true"]');
          if (labelEl) {
            const lr = labelEl.getBoundingClientRect();
            groupLabelMap[n.id] = { left: lr.left, right: lr.right, top: lr.top, bottom: lr.bottom };
          }

          const appEl = el.querySelector('[data-dmd-appendix="true"]');
          if (appEl) {
            const ar = appEl.getBoundingClientRect();
            appendixRects.push({
              nodeId: n.id,
              parentId: n.parentId ?? null,
              rect: { left: ar.left, right: ar.right, top: ar.top, bottom: ar.bottom },
            });
          }
        }
        return { boxMap, groupLabelMap, appendixRects };
      }, doc.nodes);

      const diagramErrors = [];

      // Sibling overlap check (nodes sharing same parentId).
      for (let i = 0; i < doc.nodes.length; i++) {
        for (let j = i + 1; j < doc.nodes.length; j++) {
          const a = doc.nodes[i];
          const b = doc.nodes[j];
          if ((a.parentId ?? null) !== (b.parentId ?? null)) continue;
          const ra = geom.boxMap[a.id];
          const rb = geom.boxMap[b.id];
          if (!ra || !rb) continue;
          if (rectsOverlap(ra, rb)) {
            diagramErrors.push(`${doc.id}: sibling overlap between "${a.id}" and "${b.id}"`);
          }
        }
      }

      // Appendix overlap check against other nodes.
      for (const ap of geom.appendixRects) {
        for (const other of doc.nodes) {
          if (other.id === ap.nodeId) continue;
          if (other.id === ap.parentId) continue;
          if (other.kind === 'labeledGroup') continue;
          const ro = geom.boxMap[other.id];
          if (ro && rectsOverlap(ap.rect, ro)) {
            diagramErrors.push(`${doc.id}: appendix on "${ap.nodeId}" overlaps node "${other.id}"`);
          }
        }
      }

      // Group containment and corner-label clearance check.
      for (const child of doc.nodes) {
        if (!child.parentId) continue;
        const rc = geom.boxMap[child.id];
        const rp = geom.boxMap[child.parentId];
        if (!rc || !rp) continue;
        if (rc.left < rp.left - 2 || rc.right > rp.right + 2 || rc.top < rp.top - 2 || rc.bottom > rp.bottom + 2) {
          diagramErrors.push(`${doc.id}: child "${child.id}" extends outside group "${child.parentId}"`);
        }
        const rl = geom.groupLabelMap[child.parentId];
        if (rl && rectsOverlap(rc, rl)) {
          diagramErrors.push(`${doc.id}: child "${child.id}" overlaps corner label of group "${child.parentId}"`);
        }
      }

      // Non-truncation check for group corner labels and databaseSchema header titles.
      const truncations = await page.evaluate(() => {
        const found = [];
        const checks = [
          { sel: '[data-dmd-group-title="true"]', label: 'group title' },
          { sel: '[data-dmd-group-subtitle="true"]', label: 'group subtitle' },
          { sel: '[data-dmd-schema-title="true"]', label: 'schema title' },
        ];
        for (const c of checks) {
          for (const el of document.querySelectorAll(c.sel)) {
            if (el.scrollWidth > el.clientWidth + 1) {
              const nodeEl = el.closest('[data-dmd-node]');
              found.push(`${c.label} truncated on "${nodeEl?.getAttribute('data-dmd-node') ?? '?'}": "${el.textContent}"`);
            }
          }
        }
        return found;
      });
      for (const t of truncations) {
        diagramErrors.push(`${doc.id}: ${t}`);
      }

      // Skip click assertions when geometry fails so overlap errors report immediately without 30s timeouts.
      if (diagramErrors.length > 0) {
        errors.push(...diagramErrors);
        console.log(`visual check failed geometry for ${doc.id} -> ${path.relative(ROOT, snapPath)}`);
        continue;
      }

      // NodeTooltip hover check: verify toolbar appears on hover and hides on click selection.
      const tooltipNode = doc.nodes.find((n) => n.kind !== 'labeledGroup' && n.tooltip);
      if (tooltipNode) {
        await page.locator(`[data-dmd-node="${tooltipNode.id}"]`).hover({ position: { x: 40, y: 30 } });
        const toolbar = page.locator('.react-flow__node-toolbar').first();
        await toolbar.waitFor({ state: 'visible', timeout: 3000 });
        const tipText = await toolbar.innerText();
        if (!tipText.includes(tooltipNode.tooltip)) {
          errors.push(`${doc.id}: tooltip mismatch on "${tooltipNode.id}" (got "${tipText}")`);
        }
      }

      // Interactive control checks: click first non-group node to confirm DetailDrawer opens and hides tooltip.
      const firstLeaf = tooltipNode ?? doc.nodes.find((n) => n.kind !== 'labeledGroup');
      if (firstLeaf) {
        await page.locator(`[data-dmd-node="${firstLeaf.id}"]`).click({ position: { x: 40, y: 30 } });
        await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
        if (tooltipNode && (await page.locator('.react-flow__node-toolbar').count()) !== 0) {
          errors.push(`${doc.id}: tooltip remained visible after selecting "${tooltipNode.id}"`);
        }
        await page.locator('button[aria-label="Close detail drawer"]').click();
      }

      // EdgeWithNodeData content check: verify endpoint metadata text renders visibly.
      const dataEdges = page.locator('[data-dmd-edge-data]');
      const dataEdgeCount = await dataEdges.count();
      for (let idx = 0; idx < dataEdgeCount; idx += 1) {
        const text = (await dataEdges.nth(idx).innerText()).trim();
        if (!text) {
          errors.push(`${doc.id}: edgeWithNodeData #${idx} rendered empty text`);
        }
      }

      // Click first EdgeWithButton if present.
      const edgeBtn = page.locator('[data-dmd-edge-button]').first();
      if ((await edgeBtn.count()) > 0) {
        await edgeBtn.click({ force: true });
        await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
        await page.locator('button[aria-label="Close detail drawer"]').click();
      }

      // Click first ButtonHandle if present.
      const handleBtn = page.locator('[data-dmd-button-handle]').first();
      if ((await handleBtn.count()) > 0) {
        await handleBtn.click({ force: true });
        await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
        await page.locator('button[aria-label="Close detail drawer"]').click();
      }

      // Toggle animations off/on if diagram has animatedSvg edges.
      const animDots = page.locator('[data-dmd-animated-dot]');
      if ((await animDots.count()) > 0) {
        await page.locator('button[aria-label="Toggle animations"]').click();
        if ((await animDots.count()) !== 0) {
          errors.push(`${doc.id}: animated SVG dots remained active after Pause Motion`);
        }
        await page.locator('button[aria-label="Toggle animations"]').click();
      }

      console.log(`visual verified ${doc.id} -> ${path.relative(ROOT, snapPath)} (${nodeCount} nodes)`);
    }

    // Exercise ZoomSelect and ZoomSlider controls and confirm displayed zoom changes.
    const zoomSelect = page.locator('select[aria-label="Zoom preset"]');
    await zoomSelect.selectOption('1');
    await page.waitForTimeout(260);
    const pctAtOne = (await zoomSelect.locator('option[value="current"]').innerText()).trim();
    if (pctAtOne !== '100%') {
      errors.push(`ZoomSelect preset "1" showed "${pctAtOne}", expected "100%"`);
    }
    await page.locator('button[aria-label="Zoom in"]').click();
    await page.waitForTimeout(240);
    const pctAfterIn = (await zoomSelect.locator('option[value="current"]').innerText()).trim();
    if (pctAfterIn === pctAtOne) {
      errors.push(`ZoomSlider zoom-in button did not change zoom readout (${pctAfterIn})`);
    }

    // Exercise DevTools toggle and Copy Positions action (clipboard or textarea fallback).
    await page.locator('button[aria-label="Toggle DevTools"]').click();
    const devTools = page.locator('aside[aria-label="DevTools panel"]');
    await devTools.waitFor({ state: 'visible', timeout: 3000 });
    await devTools.getByRole('button', { name: 'Copy Positions' }).click();
    await devTools.getByText(/Copied pinned positions JSON\.|Select and copy/).waitFor({
      state: 'visible',
      timeout: 3000,
    });
    const fallbackBox = devTools.locator('textarea');
    if ((await fallbackBox.count()) > 0) {
      const parsed = JSON.parse(await fallbackBox.inputValue());
      if (!Array.isArray(parsed) || parsed.some((entry) => entry.pinned !== true)) {
        errors.push('DevTools fallback textarea JSON did not contain pinned node entries');
      }
    }
    await page.locator('button[aria-label="Close DevTools"]').click();

    // Exercise NodeSearch filtering and confirm selecting an option opens DetailDrawer.
    const searchTarget = docs[docs.length - 1]?.nodes.find((n) => n.kind !== 'labeledGroup');
    const searchInput = page.locator('input[aria-label="Search nodes"]');
    await searchInput.click();
    if (searchTarget) {
      await searchInput.fill(searchTarget.title);
      await page.locator('ul[role="listbox"] button[role="option"]').first().click();
      await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
      const drawerText = await page.locator('[data-dmd-detail-drawer="true"]').innerText();
      if (!drawerText.includes(searchTarget.title)) {
        errors.push(`NodeSearch did not open DetailDrawer for "${searchTarget.title}"`);
      }
    }

    if (blockedRequests.length > 0) {
      errors.push(`Blocked non-file:// network requests: ${blockedRequests.join(', ')}`);
    }
  } finally {
    await browser.close();
  }

  if (errors.length > 0) {
    console.error('Visual verification failed:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log('Visual verification passed (file://, zero external requests, zero overlaps).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
