/**
 * Playwright verification runner for the built offline `dist/index.html` artifact.
 *
 * Architectural Purpose:
 *   Proves the single-file offline delivery contract in a real Chromium engine
 *   over `file://` without relying on a local web server.
 *
 * Approach & Invariants:
 *   Aborts and fails on any non-`file://` request, checks single-file packaging,
 *   asserts sibling/appendix/group geometry and Slide View invariants (top-banner
 *   visibility, active node/appendix non-overlap, Overview hiding, and `<= 0.5px`
 *   button coordinate stability), exercises interactive controls, and writes
 *   PNG snapshots to `.verify-artifacts/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChromium } from '../040-scripts/030-browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_HTML = path.join(DIST_DIR, 'index.html');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');
const ARTIFACTS_DIR = path.join(ROOT, '.verify-artifacts');

/**
 * Verifies that `dist/` contains exactly one self-contained `index.html` bundle.
 *
 * @throws {Error} When `dist/index.html` is missing, extra files exist, or active
 *   external HTTP/HTTPS resource tags appear in the HTML.
 */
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

/**
 * Checks whether two DOMRect-like boxes overlap beyond the given pixel tolerance.
 *
 * @param a - First bounding box (`left`, `right`, `top`, `bottom`).
 * @param b - Second bounding box (`left`, `right`, `top`, `bottom`).
 * @param tolerance - Allowed edge overlap in pixels (defaults to `1`).
 * @returns `true` when boxes overlap by more than `tolerance` pixels.
 */
function rectsOverlap(a, b, tolerance = 1) {
  return (
    a.left < b.right - tolerance &&
    a.right > b.left + tolerance &&
    a.top < b.bottom - tolerance &&
    a.bottom > b.top + tolerance
  );
}

/**
 * Executes packaging, offline-network, geometry, Slide View, and theme checks.
 *
 * @returns Resolves when all checks pass; exits non-zero on failure.
 */
async function main() {
  assertSingleFileBundle();
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

  const diagramFiles = fs
    .readdirSync(DIAGRAMS_DIR)
    .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
    .sort();
  const docs = diagramFiles.map((f) => JSON.parse(fs.readFileSync(path.join(DIAGRAMS_DIR, f), 'utf8')));

  const browser = await launchChromium();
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

      // Exercise Slide View behavior before switching to Overview for full-canvas geometry checks.
      if (Array.isArray(doc.slides) && doc.slides.length > 0) {
        const slideControls = page.locator('[data-dmd-slide-controls="true"]');
        await slideControls.waitFor({ state: 'visible', timeout: 3000 });

        if (doc.initialView === 'slides') {
          const activeSet = new Set(doc.slides[0].targetIds);
          // Later reveal steps start hidden; 050-navigation-verify.mjs checks them.
          const upcoming = new Set((doc.slides[0].steps ?? []).slice(1).flatMap((s) => s.show));
          const childrenByParent = new Map();
          for (const n of doc.nodes) {
            if (!n.parentId) continue;
            const list = childrenByParent.get(n.parentId) ?? [];
            list.push(n.id);
            childrenByParent.set(n.parentId, list);
          }
          const queue = [...activeSet];
          while (queue.length > 0) {
            const cur = queue.pop();
            for (const childId of childrenByParent.get(cur) ?? []) {
              if (!activeSet.has(childId)) {
                activeSet.add(childId);
                queue.push(childId);
                if (upcoming.has(cur)) upcoming.add(childId);
              }
            }
          }
          const coversWholeDiagram = activeSet.size === doc.nodes.length;
          for (const id of upcoming) activeSet.delete(id);
          const opacityState = await page.evaluate((targetIds) => {
            const targetSet = new Set(targetIds);
            const result = { activeDimmed: [], nonTargetActive: [], total: 0 };
            for (const wrapper of document.querySelectorAll('.react-flow__node')) {
              result.total += 1;
              const id = wrapper.getAttribute('data-id');
              const op = Number(getComputedStyle(wrapper).opacity);
              if (targetSet.has(id) && op < 0.99) result.activeDimmed.push(`${id}:${op}`);
              if (!targetSet.has(id) && op > 0.1) result.nonTargetActive.push(`${id}:${op}`);
            }
            return result;
          }, [...activeSet]);
          if (opacityState.activeDimmed.length > 0) {
            errors.push(`${doc.id}: initial slide active nodes dimmed: ${opacityState.activeDimmed.join(', ')}`);
          }
          if (opacityState.nonTargetActive.length > 0) {
            errors.push(`${doc.id}: non-active nodes were not dimmed to 0.06: ${opacityState.nonTargetActive.join(', ')}`);
          }
          if (!coversWholeDiagram && opacityState.total <= activeSet.size) {
            errors.push(`${doc.id}: slide dimming probe had no non-target nodes`);
          }
          // Confirm custom edge buttons outside the active slide dim and ignore clicks/focus.
          const dimmedEdgeButtonIds = doc.edges
            .filter(
              (e) =>
                e.kind === 'edgeWithButton' &&
                (!activeSet.has(e.source) || !activeSet.has(e.target)) &&
                !upcoming.has(e.source) &&
                !upcoming.has(e.target)
            )
            .map((e) => e.id);
          if (dimmedEdgeButtonIds.length > 0) {
            const edgeBtnState = await page.evaluate((edgeIds) => {
              const bad = [];
              for (const edgeId of edgeIds) {
                const btn = document.querySelector(`[data-dmd-edge-button="${edgeId}"]`);
                const parent = btn?.parentElement;
                if (!btn || !parent) {
                  bad.push(`${edgeId}:missing`);
                  continue;
                }
                const style = getComputedStyle(parent);
                const op = Number(style.opacity);
                if (op > 0.1 || style.pointerEvents !== 'none' || btn.tabIndex !== -1) {
                  bad.push(`${edgeId}:opacity=${op},pe=${style.pointerEvents},tab=${btn.tabIndex}`);
                }
              }
              return bad;
            }, dimmedEdgeButtonIds);
            if (edgeBtnState.length > 0) {
              errors.push(`${doc.id}: dimmed edgeWithButton portals stayed interactive: ${edgeBtnState.join(', ')}`);
            }
          }
          // Confirm Slide 1 zoomed in rather than remaining at Overview zoom. A slide that shows
          // every node cannot zoom past Overview, so it only has to stay readable.
          const minZoom = coversWholeDiagram ? 40 : 60;
          const slide1Zoom = Number(
            (await page.locator('select[aria-label="Zoom preset"] option[value="current"]').innerText())
              .replace('%', '')
              .trim()
          );
          if (!(slide1Zoom > minZoom)) {
            errors.push(
              `${doc.id}: Slide 1 text is too small (zoom ${slide1Zoom}%, needs more than ${minZoom}%); target fewer or closer nodes`
            );
          }
          const firstSlideSnap = path.join(ARTIFACTS_DIR, `${doc.id}-slide-1.png`);
          await page.screenshot({ path: firstSlideSnap, fullPage: false });

          // Typing ArrowRight inside NodeSearch must not advance slides.
          const searchEl = page.locator('input[aria-label="Search nodes"]');
          await searchEl.click();
          await page.keyboard.press('ArrowRight');
          await page.waitForTimeout(150);
          const counterAfterInputArrow = await page
            .locator('button[aria-label="Focus current slide"]')
            .innerText();
          if (!counterAfterInputArrow.includes('1 /')) {
            errors.push(`${doc.id}: ArrowRight inside NodeSearch hijacked slide (${counterAfterInputArrow})`);
          }
          await page.locator('.react-flow__pane').click({ position: { x: 20, y: 20 } });
          await page.waitForTimeout(150);

          // Compare banner bounds only against active nodes (opacity >= 0.99) so dimmed 0.06 nodes stay exempt.
          const nextXs = [];
          const nextYs = [];
          const prevXs = [];
          const prevYs = [];
          for (let sIdx = 0; sIdx < doc.slides.length; sIdx += 1) {
            const label = await page.locator('button[aria-label="Focus current slide"]').innerText();
            if (!label.includes(`${sIdx + 1} / ${doc.slides.length}`)) {
              errors.push(`${doc.id}: expected slide ${sIdx + 1}/${doc.slides.length}, got "${label}"`);
            }
            const bannerCheck = await page.evaluate((expectedTitle) => {
              const banner = document.querySelector('[data-dmd-slide-title-banner="true"]');
              if (!banner) return { ok: false, reason: 'missing' };
              const style = getComputedStyle(banner);
              if (style.display === 'none' || style.visibility === 'hidden') {
                return { ok: false, reason: 'hidden' };
              }
              const text = banner.textContent ?? '';
              return text.includes(expectedTitle)
                ? { ok: true, reason: '' }
                : { ok: false, reason: `title mismatch (got "${text.trim()}")` };
            }, doc.slides[sIdx].title);
            if (!bannerCheck.ok) {
              errors.push(`${doc.id}: slide ${sIdx + 1} title banner invalid: ${bannerCheck.reason}`);
            }
            const bannerHits = await page.evaluate(() => {
              const banner = document.querySelector('[data-dmd-slide-title-banner="true"]');
              if (!banner) return [];
              const br = banner.getBoundingClientRect();
              const overlaps = (a, b, tol = 1) =>
                a.left < b.right - tol &&
                a.right > b.left + tol &&
                a.top < b.bottom - tol &&
                a.bottom > b.top + tol;
              const hits = [];
              for (const node of document.querySelectorAll('.react-flow__node')) {
                if (Number(getComputedStyle(node).opacity) < 0.99) continue;
                const id = node.getAttribute('data-id') ?? '?';
                if (overlaps(br, node.getBoundingClientRect())) {
                  hits.push(`node:${id}`);
                }
                const appendix = node.querySelector('[data-dmd-appendix="true"]');
                if (appendix && overlaps(br, appendix.getBoundingClientRect())) {
                  hits.push(`appendix:${id}`);
                }
              }
              return hits;
            });
            if (bannerHits.length > 0) {
              errors.push(`${doc.id}: slide ${sIdx + 1} title banner overlaps ${bannerHits.join(', ')}`);
            }
            const btnRects = await page.evaluate(() => {
              const next = document.querySelector('button[aria-label="Next slide"]')?.getBoundingClientRect();
              const prev = document.querySelector('button[aria-label="Previous slide"]')?.getBoundingClientRect();
              return {
                next: next ? { x: next.left, y: next.top } : null,
                prev: prev ? { x: prev.left, y: prev.top } : null,
              };
            });
            if (btnRects.next) {
              nextXs.push(btnRects.next.x);
              nextYs.push(btnRects.next.y);
            }
            if (btnRects.prev) {
              prevXs.push(btnRects.prev.x);
              prevYs.push(btnRects.prev.y);
            }
            const clipped = await page.evaluate(() => {
              const found = [];
              for (const body of document.querySelectorAll('[data-dmd-text-body="true"]')) {
                const nodeEl = body.closest('[data-dmd-node]');
                if (body.scrollHeight > body.clientHeight + 1) {
                  found.push(
                    `${nodeEl?.getAttribute('data-dmd-node') ?? '?'} (${body.scrollHeight}px > ${body.clientHeight}px)`
                  );
                }
              }
              return found;
            });
            for (const item of clipped) {
              errors.push(`${doc.id}: textCard overflow on slide ${sIdx + 1}: ${item}`);
            }
            if (sIdx < doc.slides.length - 1) {
              for (let step = 0; step < Math.max(1, doc.slides[sIdx].steps?.length ?? 0); step += 1) {
                await page.locator('button[aria-label="Next slide"]').click();
                await page.waitForTimeout(450);
              }
            }
          }
          // Allow 0.5px tolerance for subpixel layout rounding across Chromium DPR scales.
          if (nextXs.length > 1) {
            const dx = Math.max(...nextXs) - Math.min(...nextXs);
            const dy = Math.max(...nextYs) - Math.min(...nextYs);
            if (dx > 0.5 || dy > 0.5) {
              errors.push(`${doc.id}: Next button shifted across slides (dx=${dx.toFixed(2)}px, dy=${dy.toFixed(2)}px)`);
            }
          }
          if (prevXs.length > 1) {
            const dx = Math.max(...prevXs) - Math.min(...prevXs);
            const dy = Math.max(...prevYs) - Math.min(...prevYs);
            if (dx > 0.5 || dy > 0.5) {
              errors.push(`${doc.id}: Prev button shifted across slides (dx=${dx.toFixed(2)}px, dy=${dy.toFixed(2)}px)`);
            }
          }

          // Return with ArrowLeft and exit to Overview via Toggle button.
          await page.keyboard.press('ArrowLeft');
          await page.waitForTimeout(450);
          const afterLeft = await page.locator('button[aria-label="Focus current slide"]').innerText();
          if (doc.slides.length > 1 && !afterLeft.includes(`${doc.slides.length - 1} / ${doc.slides.length}`)) {
            errors.push(`${doc.id}: ArrowLeft did not step back (got "${afterLeft}")`);
          }
          const nextBeforeToggle = await page.evaluate(
            () => document.querySelector('button[aria-label="Next slide"]')?.getBoundingClientRect().left ?? null
          );
          await page.locator('button[aria-label="Toggle slide overview"]').click();
          await page.waitForTimeout(350);
          const nextAfterToggle = await page.evaluate(
            () => document.querySelector('button[aria-label="Next slide"]')?.getBoundingClientRect().left ?? null
          );
          if (
            nextBeforeToggle !== null &&
            nextAfterToggle !== null &&
            Math.abs(nextAfterToggle - nextBeforeToggle) > 0.5
          ) {
            errors.push(
              `${doc.id}: Next button shifted on Overview toggle (dx=${Math.abs(nextAfterToggle - nextBeforeToggle).toFixed(2)}px)`
            );
          }
          if ((await page.locator('[data-dmd-slide-title-banner="true"]').count()) !== 0) {
            errors.push(`${doc.id}: slide title banner remained visible in Overview mode`);
          }

          const remainingDimmed = await page.evaluate(() => {
            const dimmed = [];
            for (const wrapper of document.querySelectorAll('.react-flow__node')) {
              const op = Number(getComputedStyle(wrapper).opacity);
              if (op < 0.99) dimmed.push(`${wrapper.getAttribute('data-id')}:${op}`);
            }
            return dimmed;
          });
          if (remainingDimmed.length > 0) {
            errors.push(`${doc.id}: nodes remained dimmed in Overview: ${remainingDimmed.join(', ')}`);
          }
        }
      }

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
            diagramErrors.push(`${doc.id}: sibling overlap between "${a.id}" and "${b.id}"; move one farther away if it is pinned, then run npm run layout`);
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
      // Slide View ignores the pointer on other slides, so test only the cards a reader can use now.
      const usableIds = new Set(
        await page.locator('.react-flow__node').evaluateAll((els) =>
          els
            .filter((el) => getComputedStyle(el).pointerEvents !== 'none' && getComputedStyle(el).visibility !== 'hidden')
            .map((el) => el.dataset.id)
        )
      );
      const usableLeaves = doc.nodes.filter((n) => n.kind !== 'labeledGroup' && usableIds.has(n.id));
      const tooltipNode = usableLeaves.find((n) => n.tooltip);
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
      const firstLeaf = tooltipNode ?? usableLeaves[0];
      if (!firstLeaf) {
        errors.push(`${doc.id}: no card reacts to the pointer in the opening view`);
      } else {
        await page.locator(`[data-dmd-node="${firstLeaf.id}"]`).click({ position: { x: 40, y: 30 } });
        await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
        if (tooltipNode && (await page.locator('.react-flow__node-toolbar').count()) !== 0) {
          errors.push(`${doc.id}: tooltip remained visible after selecting "${tooltipNode.id}"`);
        }
        await page.locator('button[aria-label="Close detail drawer"]').click();
      }

      // Overview makes the lines and buttons of every slide available to the next checks.
      const overviewBtn = page.locator('button[aria-label="Toggle slide overview"]');
      if ((await overviewBtn.count()) > 0 && (await overviewBtn.innerText()) === 'Overview') {
        await overviewBtn.click();
        await page.waitForTimeout(450);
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

      // Verify clickable edge buttons open DetailDrawer instead of being blocked by SVG layers.
      const edgeBtn = page.locator('[data-dmd-edge-button]').first();
      if ((await edgeBtn.count()) > 0) {
        await edgeBtn.click({ force: true });
        await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 3000 });
        await page.locator('button[aria-label="Close detail drawer"]').click();
      }

      // Verify interactive port pills open DetailDrawer with their authored actionNote.
      const handleBtn = page.locator('[data-dmd-button-handle]').first();
      if ((await handleBtn.count()) > 0) {
        await handleBtn.click({ force: true });
        const drawer = page.locator('[data-dmd-detail-drawer="true"]');
        await drawer.waitFor({ state: 'visible', timeout: 3000 });
        const drawerText = await drawer.innerText();
        const notes = doc.nodes.flatMap((n) => n.handles ?? []).flatMap((h) => h.actionNote ?? []);
        if (!notes.some((note) => drawerText.includes(note))) {
          errors.push(`${doc.id}: port button drawer does not show its actionNote`);
        }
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
      // Escape closes DetailDrawer before exiting any slide view.
      await page.keyboard.press('Escape');
      if ((await page.locator('[data-dmd-detail-drawer="true"]').count()) !== 0) {
        errors.push('Escape did not close DetailDrawer');
      }
    }

    // Exercise '/' search shortcut, Escape-in-search blur, and '?' shortcuts popover.
    await page.keyboard.press('/');
    const searchFocused = await page.evaluate(
      () => document.activeElement?.getAttribute('aria-label') === 'Search nodes'
    );
    if (!searchFocused) {
      errors.push('Pressing "/" did not focus NodeSearch input');
    }
    await page.keyboard.press('Escape');
    const searchStillFocused = await page.evaluate(
      () => document.activeElement?.getAttribute('aria-label') === 'Search nodes'
    );
    if (searchStillFocused) {
      errors.push('Pressing Escape inside NodeSearch did not blur the input');
    }
    await page.keyboard.press('?');
    await page.locator('[data-dmd-shortcuts-popover="true"]').waitFor({ state: 'visible', timeout: 2000 });
    await page.keyboard.press('Escape');
    if ((await page.locator('[data-dmd-shortcuts-popover="true"]').count()) !== 0) {
      errors.push('Escape did not close keyboard shortcuts popover');
    }

    // Exercise collapsible MiniMap toggle.
    const miniMapBtn = page.locator('button[aria-label="Toggle minimap"]');
    await miniMapBtn.click();
    if ((await page.locator('.react-flow__minimap').count()) !== 0) {
      errors.push('Toggle minimap did not hide .react-flow__minimap');
    }
    await miniMapBtn.click();
    await page.locator('.react-flow__minimap').waitFor({ state: 'visible', timeout: 2000 });

    // Exercise slide-jump picker and Escape-in-search preserving Slide View on slide deck.
    const slideDoc = docs.find((d) => d.initialView === 'slides' && Array.isArray(d.slides) && d.slides.length >= 2);
    if (slideDoc) {
      await switcher.selectOption(slideDoc.id);
      await page.waitForTimeout(300);
      await page.locator('button[aria-label="Focus current slide"]').click();
      const picker = page.locator('[data-dmd-slide-picker="true"]');
      await picker.waitFor({ state: 'visible', timeout: 2000 });
      await picker.locator('button[role="menuitem"]').nth(slideDoc.slides.length - 1).click();
      await page.waitForTimeout(300);
      const jumpedLabel = await page.locator('button[aria-label="Focus current slide"]').innerText();
      if (!jumpedLabel.includes(`${slideDoc.slides.length} / ${slideDoc.slides.length}`)) {
        errors.push(`Slide picker did not jump to last slide (got "${jumpedLabel}")`);
      }
      // Escape inside NodeSearch must not exit Slide View.
      await page.keyboard.press('/');
      await page.keyboard.press('Escape');
      const toggleLabel = await page.locator('button[aria-label="Toggle slide overview"]').innerText();
      if (!toggleLabel.includes('Overview')) {
        errors.push('Escape inside NodeSearch exited Slide View unexpectedly');
      }

      // Layered Escape stack inside Slide View: DetailDrawer -> DevTools -> Slide View exit.
      const activeTargetId = slideDoc.slides[slideDoc.slides.length - 1].targetIds[0];
      await page.locator(`[data-dmd-node="${activeTargetId}"]`).click({ position: { x: 40, y: 30 } });
      await page.locator('[data-dmd-detail-drawer="true"]').waitFor({ state: 'visible', timeout: 2000 });
      await page.locator('button[aria-label="Toggle DevTools"]').click();
      await page.locator('aside[aria-label="DevTools panel"]').waitFor({ state: 'visible', timeout: 2000 });
      await page.keyboard.press('Escape');
      if ((await page.locator('[data-dmd-detail-drawer="true"]').count()) !== 0) {
        errors.push('First Escape in Slide View did not close DetailDrawer');
      }
      if ((await page.locator('aside[aria-label="DevTools panel"]').count()) === 0) {
        errors.push('First Escape closed DevTools before its turn');
      }
      if (!(await page.locator('button[aria-label="Toggle slide overview"]').innerText()).includes('Overview')) {
        errors.push('First Escape exited Slide View while DetailDrawer was open');
      }
      await page.keyboard.press('Escape');
      if ((await page.locator('aside[aria-label="DevTools panel"]').count()) !== 0) {
        errors.push('Second Escape in Slide View did not close DevTools');
      }
      await page.keyboard.press('Escape');
      if (!(await page.locator('button[aria-label="Toggle slide overview"]').innerText()).includes('Present Slides')) {
        errors.push('Third Escape did not exit Slide View to Overview');
      }
    }

    // Exercise 1-hop hover dimming in Overview mode on the smoke fixture, or on the first diagram without it.
    const hoverDoc = docs.find((d) => d.id === '090-smoke-fixture') ?? docs[0];
    await switcher.selectOption(hoverDoc.id);
    await page.waitForTimeout(350);
    await zoomSelect.selectOption('fit');
    await page.waitForTimeout(250);
    const hoverCards = hoverDoc.nodes.filter((n) => n.kind !== 'labeledGroup');
    const linkedTo = (id) =>
      new Set(hoverDoc.edges.flatMap((e) => (e.source === id ? [e.target] : e.target === id ? [e.source] : [])).concat(id));
    const candidates = hoverCards.filter((n) => linkedTo(n.id).size > 1 && linkedTo(n.id).size < hoverCards.length);
    // A card with lines in both directions proves that the highlight follows each direction.
    const hoverCard =
      candidates.find((n) => hoverDoc.edges.some((e) => e.source === n.id) && hoverDoc.edges.some((e) => e.target === n.id)) ??
      candidates[0];
    if (!hoverCard) {
      console.warn(`Warning: hover check skipped; ${hoverDoc.id} has no card with both linked and unlinked cards`);
    } else {
      await page.locator(`[data-dmd-node="${hoverCard.id}"]`).hover({ position: { x: 40, y: 30 } });
      await page.waitForTimeout(300);
      const softened = await page.evaluate(() =>
        [...document.querySelectorAll('.react-flow__node')]
          .filter((w) => Math.abs(Number(getComputedStyle(w).opacity) - 0.35) < 0.05)
          .map((w) => w.getAttribute('data-id'))
      );
      for (const card of hoverCards) {
        const shouldSoften = !linkedTo(hoverCard.id).has(card.id);
        if (softened.includes(card.id) !== shouldSoften) {
          errors.push(`Hovering ${hoverCard.id} should ${shouldSoften ? 'soften' : 'keep'} card ${card.id}`);
        }
      }
      await page.mouse.move(10, 10);
      await page.waitForTimeout(150);
      const afterLeaveDimmed = await page.evaluate(() => {
        const dimmed = [];
        for (const w of document.querySelectorAll('.react-flow__node')) {
          if (Number(getComputedStyle(w).opacity) < 0.99) dimmed.push(w.getAttribute('data-id'));
        }
        return dimmed;
      });
      if (afterLeaveDimmed.length > 0) {
        errors.push(`Nodes remained dimmed after hover leave: ${afterLeaveDimmed.join(', ')}`);
      }
    }

    // Exercise dual-theme toggle (System -> Light -> Dark) and capture dark-mode PNGs.
    const themeBtn = page.locator('button[aria-label="Cycle color theme"]');
    await themeBtn.click(); // System -> Light
    await themeBtn.click(); // Light -> Dark
    await page.waitForTimeout(200);
    const darkState = await page.evaluate(() => ({
      hasDarkClass: document.documentElement.classList.contains('dark'),
      canvasBg: getComputedStyle(document.querySelector('.react-flow')).backgroundColor,
    }));
    if (!darkState.hasDarkClass) {
      errors.push('Cycle color theme to Dark did not add .dark class on <html>');
    }
    if (darkState.canvasBg !== 'rgb(15, 23, 42)') {
      errors.push(`Expected dark canvas background rgb(15, 23, 42), got "${darkState.canvasBg}"`);
    }
    await page.screenshot({
      path: path.join(ARTIFACTS_DIR, `${hoverDoc.id}-dark.png`),
      fullPage: false,
    });
    if (slideDoc) {
      await switcher.selectOption(slideDoc.id);
      await page.waitForTimeout(350);
      await page.screenshot({
        path: path.join(ARTIFACTS_DIR, `${slideDoc.id}-slide-1-dark.png`),
        fullPage: false,
      });
    }

    // Verify OS prefers-color-scheme: dark and prefers-reduced-motion: reduce on fresh file:// context.
    const osCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    });
    const osPage = await osCtx.newPage();
    osPage.on('pageerror', (err) => errors.push(`os-context pageerror: ${err.message}`));
    osPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`os-context console.error: ${msg.text()}`);
    });
    await osPage.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:')) {
        return route.continue();
      }
      blockedRequests.push(url);
      return route.abort();
    });
    await osPage.goto(pathToFileURL(DIST_HTML).toString(), { waitUntil: 'load' });
    await osPage.waitForSelector('.react-flow__viewport', { timeout: 10000 });
    await osPage.locator('select[aria-label="Select diagram"]').selectOption(hoverDoc.id);
    await osPage.waitForTimeout(250);
    const osResult = await osPage.evaluate(() => ({
      hasDarkClass: document.documentElement.classList.contains('dark'),
      animatedDotCount: document.querySelectorAll('[data-dmd-animated-dot]').length,
    }));
    if (!osResult.hasDarkClass) {
      errors.push('OS prefers-color-scheme: dark did not activate dark theme automatically');
    }
    if (osResult.animatedDotCount !== 0) {
      errors.push(`OS prefers-reduced-motion: reduce did not pause animated dots (found ${osResult.animatedDotCount})`);
    }
    await osCtx.close();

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
