/**
 * Browser checks for reveal steps, drill-down, the info popup, and the credit in the built `dist/index.html`.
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

const DECK = '#/050-incident-walkthrough';
// Three cards that the incident deck reveals one at a time, and the lines between them.
const TIMELINE = ['ev-deploy', 'ev-outage', 'ev-recover'];
const TIMELINE_EDGES = ['e-ev-1-2', 'e-ev-2-3'];

const button = (page, label) => page.locator(`button[aria-label="${label}"]`);
const back = (page) => page.locator('[data-dmd-back="true"]');
const selected = (page) => page.locator('select[aria-label="Select diagram"]').inputValue();
const address = (page) => page.evaluate(() => window.location.hash);
const about = (page) => page.locator('[data-dmd-about="true"]');
const shortcuts = (page) => page.locator('[data-dmd-shortcuts-popover="true"]');

/**
 * Waits until the camera stops, so slow machines never read a half-finished move.
 *
 * @param {import('playwright').Page} page Page to watch.
 */
const settle = (page) =>
  page.evaluate(async () => {
    const camera = () => document.querySelector('.react-flow__viewport').style.transform;
    // A move can start 120ms after its trigger, so one unchanged sample proves nothing; wait for three.
    let last = '';
    for (let still = 0; still < 3; ) {
      await new Promise((resolve) => setTimeout(resolve, 80));
      still = camera() === last ? still + 1 : 0;
      last = camera();
    }
  });
const move = async (page, action) => {
  await action();
  await settle(page);
};
const openDiagram = (page, id) =>
  move(page, () => page.locator('select[aria-label="Select diagram"]').selectOption(id));
const next = (page) => move(page, () => button(page, 'Next slide').click());

/**
 * Reads what a viewer can see, reach, and hear at the current deck position.
 *
 * @param {import('playwright').Page} page Page that shows a deck.
 * @returns {Promise<object>} Card visibility, drawn edges, camera, and counters.
 */
const readDeck = (page) =>
  page.evaluate(() => {
    const nodes = [...document.querySelectorAll('.react-flow__node')];
    const state = (el) => {
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden') return 'hidden';
      return Number(style.opacity) > 0.9 ? 'shown' : 'dimmed';
    };
    const text = (selector) => document.querySelector(selector)?.textContent?.trim() ?? '';
    return {
      cards: Object.fromEntries(nodes.map((n) => [n.dataset.id, state(n)])),
      edges: [...document.querySelectorAll('.react-flow__edge')].map((e) => e.dataset.id),
      labels: text('.react-flow__edgelabel-renderer'),
      camera: document.querySelector('.react-flow__viewport').style.transform,
      counter: text('button[aria-label="Focus current slide"]'),
      step: text('[data-dmd-slide-step="true"]'),
      caption: text('[data-dmd-slide-caption="true"]'),
      announced: text('[data-dmd-live-region="true"]'),
    };
  });

/** Bundled samples that each scenario drives. */
const NEEDS = {
  'reveal steps move forward and back without moving the camera': ['050-incident-walkthrough'],
  'a reply line waits for its own step': ['020-guided-tour'],
  'upcoming cards and their lines are unreachable': ['050-incident-walkthrough'],
  'overview, search, and the slide picker respect reveal steps': ['050-incident-walkthrough'],
  'drill-down returns to the same slide and step': ['030-ticket-management', '050-incident-walkthrough'],
  'addresses reopen a position and survive bad input': ['020-guided-tour', '030-ticket-management', '050-incident-walkthrough'],
  'switching diagrams never records a stale position': ['020-guided-tour', '050-incident-walkthrough'],
  'guided tour runs from first slide to linked diagram and back': ['020-guided-tour', '030-ticket-management'],
  'bottom bars never overlap while the detail drawer narrows the canvas': ['050-incident-walkthrough'],
};

const SCENARIOS = {
  'reveal steps move forward and back without moving the camera': async (page) => {
    await openDiagram(page, '050-incident-walkthrough');
    await next(page);
    const first = await readDeck(page);
    assert.equal(first.counter, '2 / 4');
    assert.equal(first.step, 'Step 1 of 3');
    assert.equal(first.cards['timeline-notes'], 'shown', 'an unlisted target must show from the start');
    assert.deepEqual(TIMELINE.map((id) => first.cards[id]), ['shown', 'hidden', 'hidden']);
    assert.equal(first.cards['exec-summary'], 'dimmed', 'cards of other slides keep the dimmed look');

    const cut = await page.evaluate((ids) => {
      const canvas = document.querySelector('.react-flow').getBoundingClientRect();
      return ids.filter((id) => {
        const box = document.querySelector(`.react-flow__node[data-id="${id}"]`).getBoundingClientRect();
        return box.left < canvas.left || box.right > canvas.right || box.top < canvas.top || box.bottom > canvas.bottom;
      });
    }, TIMELINE);
    assert.deepEqual(cut, [], 'the first step must already frame every later card');

    await next(page);
    const second = await readDeck(page);
    assert.deepEqual(TIMELINE.map((id) => second.cards[id]), ['shown', 'shown', 'hidden']);
    assert.notEqual(second.caption, first.caption, 'step caption did not replace the slide caption');
    assert.ok(second.announced.includes('Step 2 of 3') && second.announced.includes(second.caption));

    await next(page);
    const third = await readDeck(page);
    assert.deepEqual(TIMELINE.map((id) => third.cards[id]), ['shown', 'shown', 'shown']);
    assert.deepEqual([second.camera, third.camera], [first.camera, first.camera], 'camera moved between steps');

    await next(page);
    assert.equal((await readDeck(page)).counter, '3 / 4');
    await move(page, () => page.keyboard.press('ArrowLeft'));
    const back = await readDeck(page);
    assert.deepEqual([back.counter, back.step], ['2 / 4', 'Step 3 of 3'], 'Prev must undo Next');
    await move(page, () => page.keyboard.press('ArrowLeft'));
    assert.deepEqual((await readDeck(page)).cards, second.cards);
  },

  'a reply line waits for its own step': async (page) => {
    const readStep = async (step) => {
      await page.goto(`${VIEWER_URL}#/020-guided-tour/slide/5/step/${step}`);
      await settle(page);
      return readDeck(page);
    };
    const before = await readStep(3);
    assert.equal(before.cards.share, 'shown');
    assert.ok(before.edges.includes('e-generate-share') && !before.edges.includes('e-share-describe'));
    await next(page);
    const after = await readDeck(page);
    assert.equal(after.step, 'Step 4 of 4');
    assert.ok(after.edges.includes('e-share-describe'), 'the reply line never appeared');
    assert.deepEqual([after.cards, after.camera], [before.cards, before.camera], 'a line-only step changed the cards');
    await move(page, () => button(page, 'Toggle slide overview').click());
    assert.ok((await readDeck(page)).edges.includes('e-share-describe'), 'Overview must show every line');
  },

  'upcoming cards and their lines are unreachable': async (page) => {
    await openDiagram(page, '050-incident-walkthrough');
    await next(page);
    const state = await readDeck(page);
    for (const id of TIMELINE_EDGES) assert.ok(!state.edges.includes(id), `line ${id} is still drawn`);
    assert.ok(!/\+7 min|\+31 min/.test(state.labels), 'a hidden line left its label behind');
    const reachable = await page.evaluate((ids) => {
      const found = [];
      for (const id of ids) {
        const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
        node.focus();
        if (document.activeElement === node) found.push(`${id} takes focus`);
        const box = node.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        if (node.contains(hit)) found.push(`${id} takes clicks`);
      }
      return found;
    }, TIMELINE.slice(1));
    assert.deepEqual(reachable, []);
  },

  'overview, search, and the slide picker respect reveal steps': async (page) => {
    await openDiagram(page, '050-incident-walkthrough');
    await next(page);
    await next(page);
    await move(page, () => button(page, 'Toggle slide overview').click());
    const overview = await readDeck(page);
    assert.ok(Object.values(overview.cards).every((s) => s === 'shown'), 'Overview must show every card');
    for (const id of TIMELINE_EDGES) assert.ok(overview.edges.includes(id), `Overview lost line ${id}`);
    await move(page, () => page.keyboard.press('ArrowRight'));
    assert.equal((await readDeck(page)).step, 'Step 2 of 3', 'presenting again must resume the same step');

    await page.keyboard.press('Home');
    await page.locator('input[aria-label="Search nodes"]').fill(TIMELINE[2]);
    await move(page, () => page.locator('ul[role="listbox"] button').first().click());
    const found = await readDeck(page);
    assert.deepEqual([found.step, found.cards[TIMELINE[2]]], ['Step 3 of 3', 'shown'], 'search must reveal its match');

    await button(page, 'Focus current slide').click();
    await move(page, () => page.locator('[data-dmd-slide-picker="true"] button').nth(1).click());
    assert.equal((await readDeck(page)).step, 'Step 1 of 3', 'the picker must open a slide on its first step');
    await move(page, () => page.keyboard.press('End'));
    assert.ok(await button(page, 'Next slide').isDisabled());
  },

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

  'drill-down returns to the same slide and step': async (page) => {
    await openDiagram(page, '030-ticket-management');
    assert.equal(await back(page).count(), 0);
    await move(page, () => page.locator('[data-dmd-diagram-link="050-incident-walkthrough"]').click());
    assert.equal(await selected(page), '050-incident-walkthrough');
    assert.match(await back(page).innerText(), /Back to Ticket Management/);
    assert.equal(await page.locator('[data-dmd-detail-drawer="true"]').count(), 0);
    // Moves inside the opened deck must not add history entries, or Back would need several presses.
    await next(page);
    await next(page);
    await move(page, () => back(page).click());
    assert.equal(await selected(page), '030-ticket-management');
    assert.equal(await back(page).count(), 0);
    await move(page, () => page.goForward());
    assert.deepEqual([await address(page), (await readDeck(page)).step], [`${DECK}/slide/2/step/2`, 'Step 2 of 3']);

    // Enter through the drawer, from a deck position, and return with the browser's Back button.
    await page.goto(`${VIEWER_URL}${DECK}/slide/2/step/3`);
    await settle(page);
    const before = await readDeck(page);
    await openDiagram(page, '030-ticket-management');
    await page.locator('[data-dmd-node="l3-sre-oncall"]').click({ position: { x: 60, y: 40 } });
    await move(page, () => page.getByRole('button', { name: 'Open diagram: Incident Walkthrough Deck' }).last().click());
    assert.equal(await back(page).count(), 1);
    await move(page, () => page.goBack());
    await move(page, () => page.goBack());
    assert.deepEqual(await readDeck(page), before);
  },

  'addresses reopen a position and survive bad input': async (page) => {
    const cases = {
      [`${DECK}/slide/2/step/3`]: [`${DECK}/slide/2/step/3`, 'Step 3 of 3'],
      [`${DECK}/slide/99/step/99`]: [`${DECK}/slide/4`, ''],
      [`${DECK}/slide/0`]: [`${DECK}/slide/1`, ''],
      [`${DECK}/overview`]: [`${DECK}/overview`, ''],
      [DECK]: [`${DECK}/slide/1`, ''],
      '#/030-ticket-management/slide/2': ['#/030-ticket-management/overview', ''],
      '#/999-missing/slide/2': ['#/020-guided-tour/slide/1', ''],
      '#nonsense': ['#/020-guided-tour/slide/1', ''],
      '': ['#/020-guided-tour/slide/1', ''],
    };
    for (const [input, [expected, step]] of Object.entries(cases)) {
      await page.goto('about:blank');
      await page.goto(`${VIEWER_URL}${input}`);
      await page.locator('.react-flow__node').first().waitFor();
      await settle(page);
      assert.deepEqual([await address(page), (await readDeck(page)).step], [expected, step], `opened ${input}`);
    }
    await page.goto(`${VIEWER_URL}${DECK}/slide/3`);
    await move(page, () => page.reload());
    assert.equal((await readDeck(page)).counter, '3 / 4', 'reload lost the slide');
    await move(page, () => page.evaluate((hash) => { window.location.hash = hash; }, `${DECK}/slide/2/step/2`));
    assert.equal((await readDeck(page)).step, 'Step 2 of 3', 'a hand-edited address was ignored');
  },

  'switching diagrams never records a stale position': async (page) => {
    await page.goto(`${VIEWER_URL}${DECK}/slide/3`);
    await settle(page);
    await page.evaluate(() => {
      const original = window.history.replaceState;
      window.recorded = [];
      window.history.replaceState = function record(state, title, url) {
        window.recorded.push(url);
        return original.call(this, state, title, url);
      };
    });
    await openDiagram(page, '020-guided-tour');
    await move(page, () => page.goBack());
    const recorded = await page.evaluate(() => window.recorded);
    assert.deepEqual([...new Set(recorded)], ['#/020-guided-tour/slide/1', `${DECK}/slide/3`]);
  },

  'guided tour runs from first slide to linked diagram and back': async (page) => {
    await settle(page);
    assert.equal(await selected(page), '020-guided-tour', 'the tour must open first');
    const seen = new Set();
    for (let press = 0; press < 20 && !(await button(page, 'Next slide').isDisabled()); press += 1) {
      const { counter } = await readDeck(page);
      if (counter === '4 / 5' && !seen.has(counter)) {
        await move(page, () => page.locator('[data-dmd-diagram-link]').click());
        assert.equal(await selected(page), '030-ticket-management');
        await move(page, () => back(page).click());
        assert.equal((await readDeck(page)).counter, '4 / 5', 'the tour lost its place');
      }
      seen.add(counter);
      await next(page);
    }
    assert.deepEqual([...seen, (await readDeck(page)).counter], ['1 / 5', '2 / 5', '3 / 5', '4 / 5', '5 / 5', '5 / 5']);
  },

  'info popup shows safe links and licenses, and closes by layer': async (page) => {
    // Overview leaves empty canvas to click, with no slide title in the way.
    const overview = button(page, 'Toggle slide overview');
    if ((await overview.count()) > 0) await move(page, () => overview.click());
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
      await move(page, () => page.setViewportSize({ width, height: 900 }));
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
  const orphans = Object.keys(NEEDS).filter((name) => !SCENARIOS[name]);
  assert.deepEqual(orphans, [], 'NEEDS lists a scenario that does not exist');
  // Users may delete the bundled samples, so a scenario runs only when its samples exist.
  const bundled = new Set(
    fs.readdirSync(path.join(ROOT, '030-diagrams')).map((file) => path.basename(file, '.json'))
  );
  const names = Object.keys(SCENARIOS).filter((name) => {
    const missing = (NEEDS[name] ?? []).filter((id) => !bundled.has(id));
    if (missing.length > 0) console.log(`Skipped "${name}": bundled sample ${missing.join(', ')} is not here.`);
    return missing.length === 0;
  });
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
