/**
 * Checks every control, shortcut, and address of the built viewer.
 *
 * Architectural Purpose:
 *   Proves the promises in `010-docs/030-user-guide.md` one scenario at a time. The
 *   look of each diagram belongs to `030-visual-verify.mjs`.
 *
 * Approach & Invariants:
 *   Runs each scenario on its own page over `file://`, several at a time. Every
 *   scenario fails on a page error, a console error, or any network request. The
 *   scenarios drive the bundled samples; a scenario whose sample was deleted is
 *   skipped, and the last line reports how many.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MADE_WITH } from '../040-scripts/040-credits.mjs';
import { blockNetwork, launchChromium } from '../040-scripts/030-browser.mjs';
import { DIST_HTML, assertFreshBuild, readDiagrams } from '../040-scripts/060-project-files.mjs';

const VIEWER_URL = pathToFileURL(DIST_HTML).toString();
// Four pages keep the run short without starving camera timing on small CI machines.
const PARALLEL_PAGES = 4;

const DOCS = readDiagrams();
const TOUR = '020-guided-tour';
const TICKETS = '030-ticket-management';
const CLOUD = '040-multi-cloud-deployment';
const DECK_ID = '050-incident-walkthrough';
const DECK = `#/${DECK_ID}`;
// Three cards that the incident deck reveals one at a time, and the lines between them.
const TIMELINE = ['ev-deploy', 'ev-outage', 'ev-recover'];
const TIMELINE_EDGES = ['e-ev-1-2', 'e-ev-2-3'];

const button = (page, label) => page.locator(`button[aria-label="${label}"]`);
const toggle = (page) => page.locator('[data-dmd-slide-toggle]');
const counter = (page) => page.locator('[data-dmd-slide-counter]');
const card = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`);
const back = (page) => page.locator('[data-dmd-back="true"]');
const drawer = (page) => page.locator('[data-dmd-detail-drawer="true"]');
const devTools = (page) => page.locator('aside[aria-label="DevTools panel"]');
const search = (page) => page.locator('input[aria-label="Search cards"]');
const results = (page) => page.locator('[data-dmd-search-result]');
const presets = (page) => page.locator('select[aria-label="Zoom preset"]');
const selected = (page) => page.locator('select[aria-label="Select diagram"]').inputValue();
const address = (page) => page.evaluate(() => window.location.hash);
const about = (page) => page.locator('[data-dmd-about="true"]');
const shortcuts = (page) => page.locator('[data-dmd-shortcuts-popover="true"]');
const zoomOf = (page) =>
  page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a);
const cameraOf = (page) => page.evaluate(() => document.querySelector('.react-flow__viewport').style.transform);
const focusName = (page) =>
  page.evaluate(() => document.activeElement?.getAttribute('data-id') ?? document.activeElement?.getAttribute('aria-label'));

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
const open = async (page, hash) => {
  await page.goto('about:blank');
  await page.goto(`${VIEWER_URL}${hash}`);
  await page.locator('.react-flow__node').first().waitFor({ state: 'attached' });
  await settle(page);
};
const next = (page) => move(page, () => button(page, 'Next step or slide').click());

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
      counter: text('[data-dmd-slide-counter]'),
      step: text('[data-dmd-slide-step="true"]'),
      caption: text('[data-dmd-slide-caption="true"]'),
      announced: text('[data-dmd-live-region="true"]'),
    };
  });

/** Bundled samples that each scenario drives. */
const NEEDS = {
  'reveal steps move forward and back without moving the camera': [DECK_ID],
  'a reply line waits for its own step': [TOUR],
  'upcoming cards and their lines are unreachable': [DECK_ID],
  'overview, search, and the slide picker respect reveal steps': [DECK_ID],
  'drill-down returns to the same slide and step': [TICKETS, DECK_ID],
  'addresses reopen a position and survive bad input': [TOUR, TICKETS, DECK_ID],
  'switching diagrams never records a stale position': [TOUR, DECK_ID],
  'guided tour runs from first slide to linked diagram and back': [TOUR, TICKETS],
  'bottom bars never overlap while the detail drawer narrows the canvas': [DECK_ID],
  'returning from a linked diagram restores the slide behind Overview': [DECK_ID, TICKETS],
  'a linked diagram keeps its Back button after a reload': [DECK_ID, TICKETS],
  'search finds every text of a card and centers the match': [CLOUD],
  'keyboard shortcuts work, and form fields and the browser keep their own keys': [DECK_ID],
  'Escape closes one layer at a time': [DECK_ID],
  'cards and lines open with the keyboard and give focus back': [CLOUD],
  'the drawer shows the details of cards, lines, and ports': [TICKETS],
  'zoom controls reach every level and Fit View shows the whole diagram': [CLOUD],
  'the minimap hides, moves the canvas, and stays closed on narrow windows': [CLOUD],
  'hovering a card keeps only its own lines and neighbors clear': [CLOUD],
  'pausing motion stops dots, status lights, and camera moves': [TICKETS],
  'DevTools lists every card and copies only moved ones': [CLOUD],
};

const SCENARIOS = {
  'reveal steps move forward and back without moving the camera': async (page) => {
    await openDiagram(page, DECK_ID);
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
    const isFramed = (id) =>
      card(page, id).evaluate((element) => {
        const [box, canvas] = [element, document.querySelector('.react-flow')].map((part) => part.getBoundingClientRect());
        return box.left >= canvas.left && box.right <= canvas.right && box.top >= canvas.top && box.bottom <= canvas.bottom;
      });
    assert.ok(await isFramed('root-cause-group'), 'Next must move the camera to the next slide');
    await page.setViewportSize({ width: 900, height: 700 });
    await settle(page);
    assert.ok(await isFramed('root-cause-group'), 'a smaller window must frame the slide again');
    await page.setViewportSize({ width: 1440, height: 900 });
    await settle(page);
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
    await move(page, () => toggle(page).click());
    assert.ok((await readDeck(page)).edges.includes('e-share-describe'), 'Overview must show every line');
  },

  'upcoming cards and their lines are unreachable': async (page) => {
    await openDiagram(page, DECK_ID);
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
    await openDiagram(page, DECK_ID);
    await next(page);
    await next(page);
    await move(page, () => toggle(page).click());
    const overview = await readDeck(page);
    assert.ok(Object.values(overview.cards).every((s) => s === 'shown'), 'Overview must show every card');
    for (const id of TIMELINE_EDGES) assert.ok(overview.edges.includes(id), `Overview lost line ${id}`);
    const first = page.locator('.react-flow__node:not(.react-flow__node-labeledGroup)').first();
    const place = () => first.evaluate((card) => card.style.transform);
    const before = await place();
    await first.click();
    await move(page, () => page.keyboard.press('ArrowRight'));
    assert.equal(await place(), before, 'an arrow key moved the selected card');
    assert.equal((await readDeck(page)).step, 'Step 2 of 3', 'presenting again must resume the same step');

    await page.keyboard.press('Home');
    await page.locator('input[aria-label="Search cards"]').fill(TIMELINE[2]);
    await move(page, () => results(page).first().click());
    const found = await readDeck(page);
    assert.deepEqual([found.step, found.cards[TIMELINE[2]]], ['Step 3 of 3', 'shown'], 'search must reveal its match');

    await counter(page).click();
    await move(page, () => page.locator('[data-dmd-slide-picker="true"] button').nth(1).click());
    assert.equal((await readDeck(page)).step, 'Step 1 of 3', 'the picker must open a slide on its first step');
    assert.match(await focusName(page), /choose a slide/, 'choosing a slide must give focus back to the counter');
    await move(page, () => page.keyboard.press('Home'));
    assert.equal(await button(page, 'Previous step or slide').getAttribute('aria-disabled'), 'true');
    await move(page, () => page.keyboard.press('End'));
    assert.equal(await button(page, 'Next step or slide').getAttribute('aria-disabled'), 'true');
  },

  'built HTML carries the credit and license notices': async () => {
    const html = fs.readFileSync(DIST_HTML, 'utf8');
    const banner = html.slice(0, html.indexOf('<html'));
    for (const value of [MADE_WITH.creator, MADE_WITH.website, MADE_WITH.repository]) {
      assert.ok(banner.includes(value), `HTML banner misses ${value}`);
      assert.ok(html.includes(`content="${value}"`), `HTML metadata misses ${value}`);
    }
    const start = html.indexOf('id="dmd-licenses"');
    const notices = html.slice(start, html.indexOf('</script>', start));
    for (const pkg of ['react', 'react-dom', 'scheduler', '@xyflow/react', '@xyflow/system', 'zustand', 'd3-ease', 'tailwindcss']) {
      assert.match(notices, new RegExp(`(^|\\n|>)${pkg} \\d+\\.\\d+`), `license notices miss ${pkg}`);
    }
    // Every notice must carry the text of a license, because a name alone does not meet its terms.
    for (const notice of notices.slice(notices.indexOf('>') + 1).split(`\n\n${'-'.repeat(40)}\n\n`)) {
      assert.match(notice, /permission notice|Permission to use|Redistribution and use/i, `no license text in: ${notice.slice(0, 60)}`);
    }
  },

  'drill-down returns to the same slide and step': async (page) => {
    await openDiagram(page, TICKETS);
    assert.equal(await back(page).count(), 0);
    await move(page, () => page.locator('[data-dmd-diagram-link="050-incident-walkthrough"]').click());
    assert.equal(await selected(page), DECK_ID);
    assert.match(await back(page).innerText(), /Back to Ticket Management/);
    assert.equal(await page.locator('[data-dmd-detail-drawer="true"]').count(), 0);
    // Moves inside the opened deck must not add history entries, or Back would need several presses.
    await next(page);
    await next(page);
    await move(page, () => back(page).click());
    assert.equal(await selected(page), TICKETS);
    assert.equal(await back(page).count(), 0);
    await move(page, () => page.goForward());
    assert.deepEqual([await address(page), (await readDeck(page)).step], [`${DECK}/slide/2/step/2`, 'Step 2 of 3']);

    // Enter through the drawer, from a deck position, and return with the browser's Back button.
    await page.goto(`${VIEWER_URL}${DECK}/slide/2/step/3`);
    await settle(page);
    const before = await readDeck(page);
    await openDiagram(page, TICKETS);
    await page.locator('[data-dmd-node="l3-sre-oncall"]').click({ position: { x: 60, y: 40 } });
    await move(page, () => drawer(page).getByRole('button', { name: 'Open diagram: Incident Walkthrough Deck' }).click());
    assert.equal(await back(page).count(), 1);
    await move(page, () => page.goBack());
    await move(page, () => page.goBack());
    assert.deepEqual(await readDeck(page), before);
  },

  'addresses reopen a position and survive bad input': async (page) => {
    const first = DOCS[0];
    const home = first.initialView === 'slides' && first.slides?.length ? `#/${first.id}/slide/1` : `#/${first.id}/overview`;
    const firstStep = home.endsWith('/slide/1') && first.slides[0].steps ? `Step 1 of ${first.slides[0].steps.length}` : '';
    const cases = {
      [`${DECK}/slide/2/step/3`]: [`${DECK}/slide/2/step/3`, 'Step 3 of 3'],
      [`${DECK}/slide/99/step/99`]: [`${DECK}/slide/4`, ''],
      [`${DECK}/slide/0`]: [`${DECK}/slide/1`, ''],
      [`${DECK}/overview`]: [`${DECK}/overview`, ''],
      [DECK]: [`${DECK}/slide/1`, ''],
      [`${DECK}/slide/2`]: [`${DECK}/slide/2`, 'Step 1 of 3'],
      [`${DECK}/zzz`]: [`${DECK}/slide/1`, ''],
      '#/030-ticket-management/slide/2': ['#/030-ticket-management/overview', ''],
      '#/999-missing/slide/2': [home, firstStep],
      '#nonsense': [home, firstStep],
      '': [home, firstStep],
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
    await openDiagram(page, TOUR);
    await move(page, () => page.goBack());
    const recorded = await page.evaluate(() => window.recorded);
    assert.deepEqual([...new Set(recorded)], ['#/020-guided-tour/slide/1', `${DECK}/slide/3`]);
  },

  'guided tour runs from first slide to linked diagram and back': async (page) => {
    await open(page, `#/${TOUR}/slide/1`);
    const seen = new Set();
    for (let press = 0; press < 20 && (await button(page, 'Next step or slide').getAttribute('aria-disabled')) !== 'true'; press += 1) {
      const { counter: place } = await readDeck(page);
      if (place === '4 / 5' && !seen.has(place)) {
        await move(page, () => page.locator('[data-dmd-diagram-link]').click());
        assert.equal(await selected(page), TICKETS);
        await move(page, () => back(page).click());
        assert.equal((await readDeck(page)).counter, '4 / 5', 'the tour lost its place');
      }
      seen.add(place);
      await next(page);
    }
    assert.deepEqual([...seen, (await readDeck(page)).counter], ['1 / 5', '2 / 5', '3 / 5', '4 / 5', '5 / 5', '5 / 5']);
  },

  'info popup shows safe links and licenses, and closes by layer': async (page) => {
    // Overview leaves empty canvas to click, with no slide title in the way.
    await open(page, `#/${DOCS[0].id}/overview`);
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
    await page.locator('select[aria-label="Select diagram"]').selectOption(DECK_ID);
    for (const width of [1440, 1280, 1180, 1024, 800, 600, 390]) {
      await move(page, () => page.setViewportSize({ width, height: 900 }));
      await page.locator('[data-dmd-node="exec-summary"]').click({ position: { x: 40, y: 30 } });
      await page.locator('[data-dmd-detail-drawer="true"]').waitFor();
      const gap = await page.evaluate(() => {
        const left = document.querySelector('.react-flow__panel.bottom.left').getBoundingClientRect();
        const center = document.querySelector('[data-dmd-slide-controls="true"]').getBoundingClientRect();
        // Bars may sit side by side or stack, so a gap on either axis is enough.
        return Math.max(center.left - left.right, left.top - center.bottom);
      });
      assert.ok(gap >= 0, `bottom bars overlap by ${-gap}px at ${width}px`);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(sideways <= 0, `the page scrolls sideways at ${width}px`);
      await page.keyboard.press('Escape');
    }
  },

  'returning from a linked diagram restores the slide behind Overview': async (page) => {
    await open(page, `${DECK}/slide/2/step/3`);
    await move(page, () => toggle(page).click());
    await openDiagram(page, TICKETS);
    await move(page, () => page.goBack());
    assert.equal(await address(page), `${DECK}/overview`);
    await move(page, () => page.keyboard.press('ArrowRight'));
    assert.deepEqual([(await readDeck(page)).counter, (await readDeck(page)).step], ['2 / 4', 'Step 3 of 3']);
  },

  'a linked diagram keeps its Back button after a reload': async (page) => {
    await open(page, `#/${TICKETS}/overview`);
    await move(page, () => page.locator(`[data-dmd-diagram-link="${DECK_ID}"]`).click());
    await next(page);
    await move(page, () => page.reload());
    assert.match(await back(page).innerText(), /Back to Ticket Management/);
  },

  'search finds every text of a card and centers the match': async (page) => {
    await open(page, `#/${CLOUD}/overview`);
    const target = DOCS.find((doc) => doc.id === CLOUD).nodes.find((node) => node.id === 'azure-dr');
    for (const query of [target.title, target.subtitle, target.id]) {
      await search(page).fill(query);
      assert.equal(await results(page).count(), 1, `"${query}" must find one card`);
    }
    await search(page).fill(target.tag);
    assert.ok((await results(page).allInnerTexts()).some((text) => text.includes(target.title)), 'the tag finds nothing');
    await search(page).fill('zzz');
    assert.equal(await results(page).count(), 0);
    await search(page).fill(target.title);
    await page.keyboard.press('ArrowDown');
    await move(page, () => page.keyboard.press('Enter'));
    assert.ok((await drawer(page).innerText()).includes(target.title));
    const offset = await page.evaluate((id) => {
      const canvas = document.querySelector('.react-flow').getBoundingClientRect();
      const box = document.querySelector(`.react-flow__node[data-id="${id}"]`).getBoundingClientRect();
      return Math.abs(canvas.left + canvas.width / 2 - (box.left + box.width / 2));
    }, target.id);
    assert.ok(offset < 130, `the match sits ${Math.round(offset)}px away from the center`);
  },

  'keyboard shortcuts work, and form fields and the browser keep their own keys': async (page) => {
    await open(page, `${DECK}/slide/2/step/1`);
    for (const keys of ['/', 'ControlOrMeta+k']) {
      await page.keyboard.press(keys);
      assert.equal(await focusName(page), 'Search cards', `${keys} must focus the search box`);
      await page.keyboard.press('ArrowRight');
      assert.equal((await readDeck(page)).counter, '2 / 4', 'typing in the search box moved the deck');
      await page.keyboard.press('Escape');
      assert.notEqual(await focusName(page), 'Search cards');
      assert.equal((await readDeck(page)).counter, '2 / 4');
      assert.ok(await page.locator('[data-dmd-slide-title-banner]').count(), 'Escape in the search box left the slides');
    }
    await presets(page).focus();
    await page.keyboard.press('Home');
    await page.locator('select[aria-label="Select diagram"]').focus();
    assert.equal((await readDeck(page)).counter, '2 / 4', 'a menu lost its Home key');
    await page.evaluate(() => document.activeElement.blur());
    const taken = await page.evaluate(() =>
      [{ altKey: true, key: 'ArrowLeft' }, { metaKey: true, key: 'ArrowLeft' }, { ctrlKey: true, key: '0' }]
        .map((init) => new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }))
        .filter((event) => !window.dispatchEvent(event)).length
    );
    assert.equal(taken, 0, 'the viewer blocked a browser shortcut');
    await move(page, () => page.keyboard.press('End'));
    assert.equal((await readDeck(page)).counter, '4 / 4');
    await move(page, () => page.keyboard.press('Home'));
    assert.equal((await readDeck(page)).counter, '1 / 4');
    await move(page, () => page.keyboard.press('0'));
    assert.equal(await address(page), `${DECK}/overview`);
    await page.keyboard.press('?');
    const listed = await shortcuts(page).innerText();
    for (const key of ['/', 'Cmd/Ctrl+K', '0', '→', 'Home / End', 'Enter', '?', 'Esc']) {
      assert.ok(listed.includes(key), `the shortcut list misses ${key}`);
    }
  },

  'Escape closes one layer at a time': async (page) => {
    await open(page, `${DECK}/slide/4`);
    await page.locator('[data-dmd-devtools]').click();
    await card(page, 'remediation-plan').click({ position: { x: 60, y: 60 } });
    await page.keyboard.press('?');
    const listOpen = async () => [
      await shortcuts(page).count(),
      await drawer(page).count(),
      await devTools(page).count(),
      await page.locator('[data-dmd-slide-title-banner]').count(),
    ];
    assert.deepEqual(await listOpen(), [1, 1, 1, 1]);
    for (const expected of [[0, 1, 1, 1], [0, 0, 1, 1], [0, 0, 0, 1], [0, 0, 0, 0]]) {
      await page.keyboard.press('Escape');
      assert.deepEqual(await listOpen(), expected);
    }
    await move(page, () => toggle(page).click());
    await counter(page).click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-dmd-slide-picker]').count(), 0);
    assert.equal((await readDeck(page)).counter, '4 / 4');
    assert.equal(await page.locator('[data-dmd-slide-title-banner]').count(), 1, 'closing the picker left the slides');
  },

  'cards and lines open with the keyboard and give focus back': async (page) => {
    await open(page, `#/${CLOUD}/overview`);
    await card(page, 'azure-dr').focus();
    await page.keyboard.press('Enter');
    assert.equal(await focusName(page), 'Close detail drawer');
    await page.keyboard.press('Escape');
    assert.equal(await focusName(page), 'azure-dr');
    // Opening a second card must return focus to that card, not to the first one.
    await page.keyboard.press('Enter');
    await card(page, 'global-edge').focus();
    await page.keyboard.press('Enter');
    assert.equal(await focusName(page), 'Close detail drawer');
    await page.keyboard.press('Enter');
    assert.equal(await focusName(page), 'global-edge');
    await page.locator('[data-dmd-devtools]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await focusName(page), 'Close DevTools');
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('[data-dmd-devtools]:focus').count(), 'closing DevTools must give focus back to its button');
    await page.locator('.react-flow__edge[data-id="e-awsdb-azure"]').focus();
    await page.keyboard.press('Enter');
    assert.match(await drawer(page).innerText(), /Planned Phase 3 asynchronous snapshot/);
    await page.keyboard.press('Escape');
    // React Flow deletes only a selected card, so select it with a click first.
    await card(page, 'azure-dr').click({ position: { x: 60, y: 40 } });
    await page.keyboard.press('Backspace');
    assert.equal(await card(page, 'azure-dr').count(), 1, 'Backspace deleted a card');
  },

  'the drawer shows the details of cards, lines, and ports': async (page) => {
    await open(page, `#/${TICKETS}/overview`);
    const doc = DOCS.find((entry) => entry.id === TICKETS);
    const node = doc.nodes.find((entry) => entry.id === 'l1-triage');
    const expectText = async (texts) => {
      const shown = await drawer(page).innerText();
      for (const text of texts) assert.ok(shown.includes(text), `the drawer misses "${text}"`);
    };
    await card(page, node.id).hover({ position: { x: 60, y: 40 } });
    await page.locator('.react-flow__node-toolbar').waitFor();
    assert.equal((await page.locator('.react-flow__node-toolbar').innerText()).trim(), node.tooltip);
    await card(page, node.id).click({ position: { x: 60, y: 40 } });
    await expectText([node.title, node.subtitle, node.metric, node.tooltip, ...node.details]);
    assert.equal(await page.locator('.react-flow__node-toolbar').count(), 0, 'the hover note stayed over the open card');
    await page.locator('.react-flow__pane').click({ position: { x: 30, y: 200 } });
    assert.equal(await drawer(page).count(), 0, 'a click on the canvas left the drawer open');
    const outside = { 'top bar': 'header', 'view bar': '[data-dmd-map]', minimap: '.react-flow__minimap' };
    for (const [name, selector] of Object.entries(outside)) {
      await page.keyboard.press('0');
      await settle(page);
      if (name === 'minimap' && !(await page.locator(selector).count())) await page.locator('[data-dmd-map]').click();
      await card(page, node.id).click({ position: { x: 60, y: 40 } });
      await drawer(page).locator('h2').click();
      assert.equal(await drawer(page).count(), 1, 'a click inside the drawer closed it');
      await page.locator(selector).click({ position: { x: 8, y: 8 } });
      assert.equal(await drawer(page).count(), 0, `a click on the ${name} left the drawer open`);
    }
    await card(page, node.id).click({ position: { x: 60, y: 40 } });
    await card(page, 'customer-intake').click({ position: { x: 60, y: 40 } });
    await expectText([doc.nodes.find((entry) => entry.id === 'customer-intake').title]);
    await page.mouse.move(30, 300);
    await page.mouse.down();
    await page.mouse.move(60, 330, { steps: 5 });
    await page.mouse.up();
    assert.equal(await drawer(page).count(), 1, 'moving the canvas closed the drawer');
    await page.locator('.react-flow__pane').click({ position: { x: 30, y: 200 } });
    const plain = doc.edges.find((entry) => (entry.kind ?? 'standard') === 'standard' && entry.details);
    const onLine = await page.evaluate((id) => {
      const path = document.querySelector(`.react-flow__edge[data-id="${id}"] .react-flow__edge-path`);
      const matrix = path.getScreenCTM();
      // Labels cover the middle of a line, so look for a free point along it.
      for (let part = 0.1; part < 1; part += 0.05) {
        const point = path.getPointAtLength(path.getTotalLength() * part).matrixTransform(matrix);
        if (document.elementFromPoint(point.x, point.y)?.closest(`.react-flow__edge[data-id="${id}"]`)) return { x: point.x, y: point.y };
      }
      return null;
    }, plain.id);
    assert.ok(onLine, `the line "${plain.id}" cannot be clicked`);
    await page.mouse.click(onLine.x, onLine.y);
    await expectText([plain.details].flat());
    const edge = doc.edges.find((entry) => entry.id === 'e-l1-l2');
    await page.locator('[data-dmd-edge-button="e-l1-l2"]').click();
    await expectText([edge.label, ...edge.details]);
    const port = node.handles.find((handle) => handle.id === 'p1-fasttrack');
    await page.locator('[data-dmd-button-handle="p1-fasttrack"]').click();
    await expectText([port.label, port.actionNote]);
  },

  'zoom controls reach every level and Fit View shows the whole diagram': async (page) => {
    await open(page, `#/${CLOUD}/overview`);
    const fitted = await cameraOf(page);
    for (const level of [0.5, 0.75, 1, 1.25, 1.5, 2]) {
      await move(page, () => presets(page).selectOption(String(level)));
      assert.ok(Math.abs((await zoomOf(page)) - level) < 0.01, `the ${level * 100}% preset`);
    }
    const high = await zoomOf(page);
    await move(page, () => button(page, 'Zoom in').click());
    assert.ok((await zoomOf(page)) > high);
    await move(page, () => button(page, 'Zoom out').click());
    assert.ok((await zoomOf(page)) < high + 0.01);
    await page.locator('input[aria-label="Zoom slider"]').focus();
    await move(page, () => page.keyboard.press('Home'));
    assert.ok((await zoomOf(page)) < 0.1, 'the slider must reach the lowest zoom');
    await move(page, () => button(page, 'Zoom in').click());
    assert.ok((await zoomOf(page)) > 0.05, 'zooming in from the lowest level zoomed out');
    await move(page, () => presets(page).selectOption('fit'));
    assert.equal(await cameraOf(page), fitted, 'Fit View and the opening view differ');
  },

  'the minimap hides, moves the canvas, and stays closed on narrow windows': async (page) => {
    await open(page, `#/${CLOUD}/overview`);
    const map = page.locator('.react-flow__minimap');
    const before = await cameraOf(page);
    const box = await map.boundingBox();
    await page.mouse.move(box.x + 100, box.y + 70);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + 60, { steps: 5 });
    await page.mouse.up();
    assert.notEqual(await cameraOf(page), before, 'dragging the minimap moved nothing');
    await page.locator('[data-dmd-map]').click();
    assert.equal(await map.count(), 0);
    await page.setViewportSize({ width: 600, height: 900 });
    await page.reload();
    assert.equal(await map.count(), 0, 'the minimap covers a narrow window');
    await page.locator('[data-dmd-map]').click();
    assert.equal(await map.count(), 1);
  },

  'hovering a card keeps only its own lines and neighbors clear': async (page) => {
    await open(page, `#/${CLOUD}/overview`);
    await card(page, 'aws-app-workers').hover({ position: { x: 60, y: 40 } });
    await page.waitForTimeout(300);
    const clear = await page.evaluate(() => ({
      cards: [...document.querySelectorAll('.react-flow__node')].filter((n) => getComputedStyle(n).opacity === '1').map((n) => n.dataset.id),
      lines: [...document.querySelectorAll('.react-flow__edge')]
        .filter((e) => getComputedStyle(e.querySelector('.react-flow__edge-path')).opacity === '1')
        .map((e) => e.dataset.id),
    }));
    assert.deepEqual(clear.cards.sort(), ['aws-api-gateway', 'aws-app-workers', 'aws-primary', 'aws-primary-db']);
    assert.deepEqual(clear.lines.sort(), ['e-aws-gw-workers', 'e-aws-workers-db']);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(300);
    assert.ok(Object.values((await readDeck(page)).cards).every((state) => state === 'shown'));
  },

  'the theme follows the system, cycles, and survives a reload': async (page) => {
    const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
    const theme = page.locator('[data-dmd-theme]');
    const surface = (selector) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).backgroundColor, selector);
    assert.match(await theme.innerText(), /System/);
    assert.equal(await isDark(), false);
    const light = [await surface('header'), await surface('.react-flow')];
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(200);
    assert.equal(await isDark(), true, 'the viewer ignored a system theme change');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(200);
    await theme.click();
    assert.deepEqual([/Light/.test(await theme.innerText()), await isDark()], [true, false]);
    await theme.click();
    assert.deepEqual([/Dark/.test(await theme.innerText()), await isDark()], [true, true]);
    const dark = [await surface('header'), await surface('.react-flow')];
    assert.ok(dark.every((color, index) => color !== light[index]), 'dark mode left a surface light');
    await page.reload();
    await settle(page);
    assert.deepEqual([/Dark/.test(await theme.innerText()), await isDark()], [true, true], 'a reload lost the theme');
    await theme.click();
    assert.match(await theme.innerText(), /System/);
  },

  'pausing motion stops dots, status lights, and camera moves': async (page) => {
    await open(page, `#/${TICKETS}/overview`);
    const dots = page.locator('[data-dmd-animated-dot]');
    const pulse = () =>
      page.evaluate(() => {
        const element = document.querySelector('.dmd-status-pulse');
        return ['', '::before', '::after']
          .map((part) => getComputedStyle(element, part))
          .some((style) => style.animationName !== 'none' && style.animationPlayState === 'running');
      });
    assert.ok((await dots.count()) > 0);
    assert.equal(await pulse(), true, 'status lights never pulse');
    const motion = page.locator('[data-dmd-motion]');
    await motion.click();
    assert.deepEqual([await dots.count(), await pulse(), await motion.innerText()], [0, false, 'Resume Motion']);
    await presets(page).selectOption('2');
    await page.waitForTimeout(40);
    assert.ok(Math.abs((await zoomOf(page)) - 2) < 0.01, 'the camera still glides');
    await motion.click();
    assert.ok((await dots.count()) > 0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, `#/${TICKETS}/overview`);
    assert.deepEqual([await dots.count(), await pulse()], [0, false], 'the reduced-motion setting was ignored');
    await motion.click();
    assert.deepEqual([(await dots.count()) > 0, await pulse()], [true, true], 'Resume Motion did nothing');
  },

  'DevTools lists every card and copies only moved ones': async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text) => (window.refuse ? Promise.reject(new Error('blocked')) : void (window.copied = text)) },
      });
    });
    await open(page, `#/${CLOUD}/overview`);
    const doc = DOCS.find((entry) => entry.id === CLOUD);
    await page.locator('[data-dmd-devtools]').click();
    assert.equal(await devTools(page).locator('tbody tr').count(), doc.nodes.length);
    const copy = devTools(page).getByRole('button', { name: 'Copy Positions' });
    await copy.click();
    assert.match(await devTools(page).innerText(), /Drag a card first/);
    const box = await card(page, 'global-edge').boundingBox();
    const zoom = await zoomOf(page);
    await page.mouse.move(box.x + 40, box.y + 25);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, box.y + 85, { steps: 8 });
    await page.mouse.up();
    // A drag starts after a few pixels, so compare with the distance that the card really moved.
    const moved = ((await card(page, 'global-edge').boundingBox()).y - box.y) / zoom;
    assert.ok(moved > 40, 'the card did not follow the pointer');
    await copy.click();
    const [entry, ...others] = JSON.parse(await page.evaluate(() => window.copied));
    const start = doc.nodes.find((node) => node.id === 'global-edge').position;
    assert.deepEqual([entry.id, entry.pinned, others.length], ['global-edge', true, 0]);
    assert.ok(Math.abs(entry.position.x - start.x) <= 1 && Math.abs(entry.position.y - start.y - moved) <= 1, JSON.stringify(entry));
    await page.evaluate(() => { window.refuse = true; });
    await copy.click();
    assert.deepEqual(JSON.parse(await devTools(page).locator('textarea').inputValue()), [entry], 'no fallback without a clipboard');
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
    const blocked = await blockNetwork(context);
    const page = await context.newPage();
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
  assertFreshBuild();
  const orphans = Object.keys(NEEDS).filter((name) => !SCENARIOS[name]);
  assert.deepEqual(orphans, [], 'NEEDS lists a scenario that does not exist');
  // Users may delete the bundled samples, so a scenario runs only when its samples exist.
  const bundled = new Set(DOCS.map((doc) => doc.id));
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
  const skipped = Object.keys(SCENARIOS).length - names.length;
  console.log(`Navigation verification passed (${names.length} scenarios${skipped ? `, ${skipped} skipped because samples are missing` : ''}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
