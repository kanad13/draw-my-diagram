/**
 * Records one short or walkthrough MP4 per feature from `dist/index.html` into `exports/videos/`.
 *
 * Architectural Purpose:
 *   Motion, such as a zoom, a reveal, or a drill-down, does not show in a screenshot.
 *   These clips come from the delivered file, so they match what a reader gets. Every
 *   clip opens with an Intro Slate (visible at frame 0 on GitHub's paused MP4 player),
 *   labels each beat and mouse/key action, and closes with an Outro Slate. Recording
 *   is local; `080-publish-videos.mjs` uploads.
 *
 * Approach & Invariants:
 *   Each clip declares the diagrams that it shows and a `play` function that drives
 *   the pointer. A fingerprint per clip covers only what can change that clip, so
 *   an unrelated edit does not ask for a new upload. The browser draws at twice the
 *   size of the window, because a 1x picture looks blurred when GitHub stretches it.
 *   The screencast ignores an emulated density and pads the frame with grey, so a
 *   launch flag sets the density too, and each recording is checked for padding.
 *   Encodes H.264 (`libx264`, `yuv420p`, `+faststart`) and steps down quality or
 *   resolution when a clip exceeds 9.5 MB, staying safely under GitHub's 10 MB limit.
 *   Needs `ffmpeg` and `ffprobe`.
 *
 * Usage: npm run videos:record [-- clip...]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from './030-browser.mjs';
import { MADE_WITH, TOOL_VERSION } from './040-credits.mjs';
import { DIST_HTML, ROOT, assertFreshBuild, isCommand } from './060-project-files.mjs';

/** Folder for recordings, relative to the repository root. Git ignores it. */
export const VIDEO_DIR = path.join('exports', 'videos');

/** Window size that the page lays itself out for, and the recorded size at double density. */
const WINDOW = { width: 1280, height: 720 };
const DENSITY = 2;
const PICTURE = { width: WINDOW.width * DENSITY, height: WINDOW.height * DENSITY };
const BROWSER_ARGS = [`--force-device-scale-factor=${DENSITY}`];
/** Stay safely below GitHub's 10 MB attachment limit on free plans. */
const TARGET_MAX_BYTES = 9.5 * 1024 * 1024;
/** Bare canvas coordinate away from cards and tooltips. */
const PARK_POS = [16, 676];

/**
 * Moves the pointer along an eased path, so a viewer can follow it.
 *
 * @param {import('playwright').Page} page Page being recorded.
 * @param {number[]} at Current pointer position `[x, y]`; updated in place.
 * @param {number} x Target x.
 * @param {number} y Target y.
 * @param {number} [ms] Travel time. 650 ms is slow enough to follow with the eye.
 */
async function glide(page, at, x, y, ms = 650) {
  const [fromX, fromY] = at;
  const count = Math.max(1, Math.round(ms / 30));
  for (let i = 1; i <= count; i += 1) {
    const t = i / count;
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(fromX + (x - fromX) * eased, fromY + (y - fromY) * eased);
    await page.waitForTimeout(25);
  }
  at[0] = x;
  at[1] = y;
}

/** Moves the pointer to bare canvas margin so hover tooltips never pop up over badges. */
async function parkPointer(page, at) {
  await page.mouse.move(PARK_POS[0], PARK_POS[1]);
  at[0] = PARK_POS[0];
  at[1] = PARK_POS[1];
}

/** Moves to the middle of an element and clicks it with visible pointer travel. */
async function click(page, at, selector, ms = 650) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`Missing element for click: ${selector}`);
  await glide(page, at, box.x + box.width / 2, box.y + box.height / 2, ms);
  await page.waitForTimeout(140);
  await page.mouse.down();
  await page.mouse.up();
}

/** Waits briefly for the React Flow camera to finish gliding. */
async function waitCamera(page, ms = 1100) {
  await page.waitForTimeout(ms);
}

/**
 * Installs recording-only overlay helpers (input badges, chapter pills, intro/outro slates).
 * Never ships inside `dist/index.html`.
 */
function installOverlays() {
  const BUTTONS = ['Left', 'Middle', 'Right'];
  const KEYS = { ArrowRight: 'Right arrow', ArrowLeft: 'Left arrow', Escape: 'Esc', '/': '/ (Search)' };
  let badge;
  let timer;
  let held = null;
  const lastDown = {};

  const showBadge = (text, event, hideAfter) => {
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'dmd-rec-badge';
      badge.style.cssText =
        'position:fixed;left:42%;bottom:96px;z-index:2147483645;pointer-events:none;background:#0f172ae8;color:#fff;font:600 18px system-ui,-apple-system,sans-serif;padding:7px 14px;border-radius:8px;border:1px solid #334155;box-shadow:0 8px 24px #0004;white-space:nowrap';
      document.body.append(badge);
    }
    clearTimeout(timer);
    badge.textContent = text;
    badge.style.display = 'block';
    if (event) {
      const x = Math.min(window.innerWidth - 260, Math.max(16, event.clientX + 20));
      const y = Math.min(window.innerHeight - 64, Math.max(16, event.clientY + 20));
      badge.style.left = `${x}px`;
      badge.style.top = `${y}px`;
      badge.style.bottom = 'auto';
    } else {
      badge.style.left = '50%';
      badge.style.transform = 'translateX(-50%)';
      badge.style.top = 'auto';
      badge.style.bottom = '96px';
    }
    if (event) badge.style.transform = 'none';
    if (hideAfter) timer = setTimeout(() => { badge.style.display = 'none'; }, hideAfter);
  };

  addEventListener(
    'mousedown',
    (event) => {
      const name = BUTTONS[event.button];
      const twice = Date.now() - (lastDown[event.button] ?? 0) < 550;
      lastDown[event.button] = Date.now();
      held = { name, x: event.clientX, y: event.clientY, dragged: false };
      showBadge(twice ? `${name}: double-click` : `${name} click`, event);
    },
    true
  );
  addEventListener(
    'mousemove',
    (event) => {
      if (!held) return;
      held.dragged ||= Math.hypot(event.clientX - held.x, event.clientY - held.y) > 6;
      if (held.dragged) showBadge(`${held.name} drag`, event);
    },
    true
  );
  addEventListener(
    'mouseup',
    (event) => {
      if (held) showBadge(held.dragged ? `${held.name} released` : badge?.textContent ?? '', event, 900);
      held = null;
    },
    true
  );
  addEventListener(
    'keydown',
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
      showBadge(`Key: ${KEYS[event.key] ?? event.key}`, null, 900);
    },
    true
  );

  window.__dmdRec = {
    setChapter(text) {
      let pill = document.getElementById('dmd-rec-chapter');
      if (!text) {
        if (pill) pill.remove();
        return;
      }
      if (!pill) {
        pill = document.createElement('div');
        pill.id = 'dmd-rec-chapter';
        pill.style.cssText =
          'position:fixed;right:16px;top:62px;z-index:2147483644;pointer-events:none;background:#0f172ae8;color:#f8fafc;font:600 14px system-ui,-apple-system,sans-serif;padding:7px 14px;border-radius:999px;border:1px solid #3b82f6;box-shadow:0 8px 20px #0003;max-width:460px;line-height:1.3';
        document.body.append(pill);
      }
      pill.textContent = text;
    },
    showPromptCard(promptText, noteText) {
      this.hidePromptCard();
      const card = document.createElement('div');
      card.id = 'dmd-rec-prompt';
      card.style.cssText =
        'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483646;pointer-events:none;width:720px;max-width:90vw;background:#0f172af5;color:#f8fafc;border:1px solid #3b82f6;border-radius:16px;padding:28px 34px;box-shadow:0 24px 60px #0008;font-family:system-ui,-apple-system,sans-serif';
      const label = document.createElement('div');
      label.textContent = 'YOU TELL YOUR AI AGENT';
      label.style.cssText = 'font:700 12px ui-monospace,monospace;letter-spacing:0.1em;color:#60a5fa;margin-bottom:10px';
      const quote = document.createElement('div');
      quote.textContent = promptText;
      quote.style.cssText = 'font-size:26px;font-weight:700;line-height:1.3;color:#ffffff';
      card.append(label, quote);
      if (noteText) {
        const note = document.createElement('div');
        note.textContent = noteText;
        note.style.cssText = 'font-size:15px;color:#cbd5e1;margin-top:14px;line-height:1.45';
        card.append(note);
      }
      document.body.append(card);
    },
    hidePromptCard() {
      document.getElementById('dmd-rec-prompt')?.remove();
    },
    showSlate(spec) {
      this.hideSlate();
      const overlay = document.createElement('div');
      overlay.id = 'dmd-rec-slate';
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 20% 20%,#1e293b 0%,#020617 70%);color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;padding:48px';
      const box = document.createElement('div');
      box.style.cssText = 'max-width:920px;width:100%';

      const tag = document.createElement('div');
      tag.textContent = spec.tag;
      tag.style.cssText =
        'display:inline-block;font:700 13px ui-monospace,monospace;letter-spacing:0.08em;text-transform:uppercase;color:#93c5fd;background:#1e3a8a66;border:1px solid #3b82f688;padding:6px 14px;border-radius:999px;margin-bottom:22px';
      box.append(tag);

      const h1 = document.createElement('div');
      h1.textContent = spec.headline;
      h1.style.cssText = 'font-size:48px;font-weight:800;line-height:1.12;letter-spacing:-0.02em;color:#ffffff';
      box.append(h1);

      if (spec.subline) {
        const sub = document.createElement('div');
        sub.textContent = spec.subline;
        sub.style.cssText = 'font-size:21px;line-height:1.45;color:#cbd5e1;margin-top:18px;max-width:780px';
        box.append(sub);
      }

      if (spec.bullets?.length) {
        const ul = document.createElement('div');
        ul.style.cssText = 'display:grid;gap:12px;margin-top:28px';
        for (const item of spec.bullets) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;align-items:center;gap:12px;font-size:19px;color:#e2e8f0';
          const dot = document.createElement('span');
          dot.style.cssText = 'width:8px;height:8px;border-radius:999px;background:#3b82f6;flex-shrink:0';
          const text = document.createElement('span');
          text.textContent = item;
          row.append(dot, text);
          ul.append(row);
        }
        box.append(ul);
      }

      if (spec.footer) {
        const foot = document.createElement('div');
        foot.textContent = spec.footer;
        foot.style.cssText =
          'font:600 14px ui-monospace,monospace;color:#94a3b8;margin-top:34px;padding-top:18px;border-top:1px solid #1e293b';
        box.append(foot);
      }

      overlay.append(box);
      document.body.append(overlay);
    },
    hideSlate() {
      document.getElementById('dmd-rec-slate')?.remove();
    },
    hideBadge() {
      const b = document.getElementById('dmd-rec-badge');
      if (b) b.style.display = 'none';
    },
  };
}

async function setChapter(page, text) {
  await page.evaluate((t) => window.__dmdRec.setChapter(t), text);
}

async function showSlate(page, spec, durationMs = 2800) {
  await page.evaluate((s) => {
    window.__dmdRec.hideBadge();
    window.__dmdRec.hidePromptCard();
    window.__dmdRec.setChapter('');
    window.__dmdRec.showSlate(s);
  }, spec);
  await page.waitForTimeout(durationMs);
}

async function hideSlate(page) {
  await page.evaluate(() => window.__dmdRec.hideSlate());
}

async function showPromptCard(page, promptText, noteText, durationMs = 2600) {
  await page.evaluate(([p, n]) => window.__dmdRec.showPromptCard(p, n), [promptText, noteText]);
  await page.waitForTimeout(durationMs);
  await page.evaluate(() => window.__dmdRec.hidePromptCard());
}

async function openAddress(page, address, waitMs = 1000) {
  await page.goto(`${pathToFileURL(DIST_HTML)}#/${address}`);
  await page.locator('.react-flow__node').first().waitFor();
  await page.waitForTimeout(waitMs);
}

/**
 * Builds a clean temporary `dist/index.html` in `os.tmpdir()` where `020-start-here-pizza-order`
 * includes one added `Loyalty` card and edge, so `ai-update` and `hero` show a real before/after
 * build without ever mutating `030-diagrams/` in the repository.
 */
function buildAfterHtml() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmd-after-'));
  // Copy `020-app` and `040-scripts` so `import.meta.glob` and `010-layout.mjs` resolve inside `tmpDir`.
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'));
  for (const name of ['020-app', '040-scripts']) {
    fs.cpSync(path.join(ROOT, name), path.join(tmpDir, name), { recursive: true });
  }
  for (const name of ['index.html', 'LICENSE', 'package.json', 'tsconfig.json', 'vite.config.ts']) {
    fs.copyFileSync(path.join(ROOT, name), path.join(tmpDir, name));
  }
  const diagDir = path.join(tmpDir, '030-diagrams');
  fs.mkdirSync(diagDir);
  for (const entry of fs.readdirSync(path.join(ROOT, '030-diagrams'))) {
    if (entry === '020-start-here-pizza-order.json') continue;
    fs.symlinkSync(path.join(ROOT, '030-diagrams', entry), path.join(diagDir, entry));
  }
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, '030-diagrams', '020-start-here-pizza-order.json'), 'utf8'));
  const orderApp = doc.nodes.find((n) => n.id === 'order-app');
  orderApp.handles.push({ id: 'loyalty-out', type: 'source', position: 'top' });
  doc.nodes.push({
    id: 'loyalty',
    kind: 'baseCard',
    title: 'Loyalty Program',
    subtitle: '10th pizza free reward tracker',
    tag: 'NEW',
    tone: 'emerald',
    status: 'active',
    metric: '12k pts',
    details: 'Added by an AI agent from one plain-English prompt, then laid out and verified.',
    handles: [{ id: 'in', type: 'target', position: 'bottom' }],
  });
  doc.edges.push({
    id: 'e-app-loyalty',
    source: 'order-app',
    target: 'loyalty',
    sourceHandle: 'loyalty-out',
    targetHandle: 'in',
    kind: 'animatedSvg',
    label: 'add points',
    tone: 'emerald',
    durationSec: 1.8,
  });
  const afterPath = path.join(diagDir, '020-start-here-pizza-order.json');
  fs.writeFileSync(afterPath, `${JSON.stringify(doc, null, 2)}\n`);
  execFileSync('node', [path.join(tmpDir, '040-scripts', '010-layout.mjs'), '020-start-here-pizza-order'], {
    cwd: tmpDir,
    stdio: 'pipe',
  });
  // `vite-plugin-singlefile` + symlinked `020-app` needs real files or `node` invocation from ROOT with `--config`.
  try {
    execFileSync(path.join(ROOT, 'node_modules', '.bin', 'vite'), ['build'], {
      cwd: tmpDir,
      stdio: 'pipe',
    });
  } catch (err) {
    throw new Error(`temp vite build failed: ${err.stderr?.toString() || err.message}`);
  }
  return { tmpDir, htmlPath: path.join(tmpDir, 'dist', 'index.html') };
}

/**
 * One entry per video. The name matches a `<!-- video:name -->` block in a document.
 * `diagrams` lists every diagram that appears on screen.
 */
export const CLIPS = {
  hero: {
    address: '020-start-here-pizza-order/overview',
    diagrams: ['020-start-here-pizza-order', '030-payment-deep-dive', '040-multi-cloud-deployment'],
    needsAfterBuild: true,
    intro: {
      tag: 'DrawMyDiagram · Full Walkthrough · No Sound',
      headline: 'Use agents to visualize work by agents.',
      subline:
        'Open this free, MIT-licensed repo, point your AI coding agent at it, and describe your system in plain English. Never draw a diagram by hand again.',
      bullets: [
        '1. Plain-English prompt → updated, verified diagram',
        '2. Step-by-step revealing slides over the same live canvas',
        '3. Detail drawers, linked drill-down, search & box zoom',
        '4. Multiple diagrams, dark mode & layout pinning in one offline HTML file',
      ],
      footer: 'Free · Open Source (MIT) · Zero servers needed · Works offline',
    },
    outro: {
      tag: 'DrawMyDiagram · Ready to Try',
      headline: 'Never draw a diagram by hand again.',
      subline: 'Keep your architecture diagrams and presentations in sync automatically as systems change.',
      bullets: [
        '1. Click the live demo link in the README',
        '2. Clone the repo and run: npm install && npm run build',
        '3. Point Claude Code, Codex, or Cursor at it and describe your system',
      ],
      footer: 'github.com/kanad13/draw-my-diagram · MIT License',
    },
    play: async (page, at, ctx) => {
      // Beat 1: AI prompt → updated diagram (real temp build with Loyalty card added).
      await setChapter(page, '1/6 · Ask your AI agent for a change');
      await parkPointer(page, at);
      await page.waitForTimeout(1600);
      await showPromptCard(
        page,
        '"Add a Loyalty Program card connected to Order App."',
        'The agent edits JSON, runs npm run layout, and verifies no overlaps.',
        2800
      );
      await page.goto(`${pathToFileURL(ctx.afterHtml)}#/020-start-here-pizza-order/overview`);
      await page.locator('.react-flow__node[data-id="loyalty"]').waitFor();
      await page.waitForTimeout(900);
      await setChapter(page, '1/6 · New Loyalty Program card added & laid out');
      // Highlight the new card briefly by hovering it.
      const loyaltyBox = await page.locator('.react-flow__node[data-id="loyalty"]').boundingBox();
      if (loyaltyBox) {
        await glide(page, at, loyaltyBox.x + loyaltyBox.width / 2, loyaltyBox.y + loyaltyBox.height / 2, 650);
      }
      await page.waitForTimeout(2000);
      await parkPointer(page, at);

      // Beat 2: Step-by-step revealing slides.
      await openAddress(page, '020-start-here-pizza-order/slide/1', 1000);
      await setChapter(page, '2/6 · Step-by-step slides on the same canvas');
      for (let i = 0; i < 4; i += 1) {
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(1400);
      }
      await page.waitForTimeout(800);

      // Beat 3: Inspect card, edge button, and port button details.
      await openAddress(page, '020-start-here-pizza-order/slide/2', 1100);
      await setChapter(page, '3/6 · Click cards, lines & ports for details');
      await click(page, at, '[data-dmd-edge-button="e-app-db"]', 650);
      await page.waitForTimeout(1900);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      await click(page, at, '[data-dmd-button-handle="declined"]', 650);
      await page.waitForTimeout(1900);
      await page.keyboard.press('Escape');
      await parkPointer(page, at);
      await page.waitForTimeout(500);

      // Beat 4: Drill into linked diagram and return to exact slide.
      await openAddress(page, '020-start-here-pizza-order/slide/3', 1100);
      await setChapter(page, '4/6 · Open a deeper diagram & return to exact slide');
      await click(page, at, '[data-dmd-node="payment"] [data-dmd-diagram-link]', 650);
      await waitCamera(page, 1800);
      await click(page, at, '[data-dmd-back="true"]', 650);
      await waitCamera(page, 1400);

      // Beat 5: Switch to Overview, hover neighbors, right-drag box zoom.
      await setChapter(page, '5/6 · Overview, neighbor highlight & right-drag zoom');
      await click(page, at, '[data-dmd-slide-toggle="true"]', 650);
      await waitCamera(page, 1100);
      const payBox = await page.locator('.react-flow__node[data-id="payment"]').boundingBox();
      if (payBox) {
        await glide(page, at, payBox.x + payBox.width / 2, payBox.y + payBox.height / 2, 600);
        await page.waitForTimeout(1200);
      }
      await parkPointer(page, at);
      await page.waitForTimeout(400);
      const storeBox = await page.locator('.react-flow__node[data-id="store"]').boundingBox();
      if (storeBox) {
        await glide(page, at, storeBox.x - 16, storeBox.y - 16, 600);
        await page.mouse.down({ button: 'right' });
        await glide(page, at, storeBox.x + storeBox.width + 16, storeBox.y + storeBox.height + 16, 850);
        await page.waitForTimeout(250);
        await page.mouse.up({ button: 'right' });
        await waitCamera(page, 1800);
        await parkPointer(page, at);
        await page.waitForTimeout(400);
        for (const clickCount of [1, 2]) {
          await page.mouse.down({ button: 'right', clickCount });
          await page.waitForTimeout(60);
          await page.mouse.up({ button: 'right', clickCount });
          await page.waitForTimeout(130);
        }
        await waitCamera(page, 1300);
      }

      // Beat 6: Switch diagrams top-left, search, dark mode, Edit Layout.
      await setChapter(page, '6/6 · Multiple diagrams, search, dark mode & Edit Layout');
      await page.locator('#dmd-diagram-select').selectOption('040-multi-cloud-deployment');
      await waitCamera(page, 1300);
      await page.keyboard.press('/');
      await page.locator('input[aria-label="Search cards"]').fill('primary');
      await page.waitForTimeout(1000);
      await page.keyboard.press('Enter');
      await waitCamera(page, 1400);
      await page.keyboard.press('Escape');
      await click(page, at, '[data-dmd-theme="true"]', 550);
      await click(page, at, '[data-dmd-theme="true"]', 400);
      await page.waitForTimeout(1300);
      await click(page, at, '[data-dmd-devtools="true"]', 550);
      await page.waitForTimeout(1600);
      await parkPointer(page, at);
    },
  },
  'ai-update': {
    address: '020-start-here-pizza-order/overview',
    diagrams: ['020-start-here-pizza-order'],
    needsAfterBuild: true,
    intro: {
      tag: 'AI Workflow · Before & After',
      headline: 'Ask your AI agent to update the diagram.',
      subline: 'Prompt: "Add a Loyalty Program card connected to Order App."',
      bullets: [
        'Recorded before/after of a real layout & build',
        'No manual box dragging required',
        'Automated checks reject overlaps and broken links',
      ],
      footer: 'npm run layout && npm run verify',
    },
    outro: {
      tag: 'Takeaway',
      headline: 'Change diagrams by describing the change.',
      subline: 'Your AI agent updates JSON, computes layout, and verifies the rendered HTML.',
      footer: 'Point Claude Code, Codex, or Cursor at this repo',
    },
    play: async (page, at, ctx) => {
      await setChapter(page, 'Before: 10 cards in Start Here: Pizza Order');
      await parkPointer(page, at);
      await page.waitForTimeout(1800);
      await showPromptCard(
        page,
        '"Add a Loyalty Program card connected to Order App."',
        'Before/after of an agent run: edits JSON → runs layout → verifies build.',
        2800
      );
      await page.goto(`${pathToFileURL(ctx.afterHtml)}#/020-start-here-pizza-order/overview`);
      await page.locator('.react-flow__node[data-id="loyalty"]').waitFor();
      await page.waitForTimeout(1000);
      await setChapter(page, 'After: Loyalty Program card added & auto-placed');
      const loyaltyBox = await page.locator('.react-flow__node[data-id="loyalty"]').boundingBox();
      if (loyaltyBox) {
        await glide(page, at, loyaltyBox.x + loyaltyBox.width / 2, loyaltyBox.y + loyaltyBox.height / 2, 700);
      }
      await page.waitForTimeout(2400);
      await parkPointer(page, at);
    },
  },
  'switch-and-explore': {
    address: '020-start-here-pizza-order/overview',
    diagrams: ['020-start-here-pizza-order', '040-multi-cloud-deployment'],
    intro: {
      tag: 'Explore · Multi-Diagram Viewer',
      headline: 'Multiple diagrams, search, and detail drawers.',
      subline: 'Every diagram lives inside one offline dist/index.html file.',
      bullets: [
        'Top-left Diagrams dropdown switches pages',
        'Press / to search cards by title, tag, or ID',
        'Hover highlights neighbors; click opens details',
      ],
      footer: 'Try it in the live demo or dist/index.html',
    },
    outro: {
      tag: 'Takeaway',
      headline: 'Switch diagrams top-left. Press / to jump anywhere.',
      subline: 'Every card, line button, and port button opens full details in the side drawer.',
      footer: 'Shortcuts: / Search · Esc Close drawer · ? All shortcuts',
    },
    play: async (page, at) => {
      await setChapter(page, 'Switch diagrams with the top-left dropdown');
      await parkPointer(page, at);
      await page.waitForTimeout(900);
      await page.locator('#dmd-diagram-select').selectOption('040-multi-cloud-deployment');
      await waitCamera(page, 1300);
      await setChapter(page, 'Search any card with /');
      await page.keyboard.press('/');
      await page.locator('input[aria-label="Search cards"]').fill('workers');
      await page.waitForTimeout(1000);
      await page.keyboard.press('Enter');
      await waitCamera(page, 1500);
      await setChapter(page, 'Click an edge button to read its rule');
      await page.keyboard.press('Escape');
      await click(page, at, '[data-dmd-edge-button="e-aws-gw-workers"]', 650);
      await page.waitForTimeout(2000);
      await parkPointer(page, at);
    },
  },
  'present-and-reveal': {
    address: '050-incident-walkthrough/slide/2',
    diagrams: ['050-incident-walkthrough'],
    intro: {
      tag: 'Present · Same Live Canvas',
      headline: 'Present step-by-step slides over the live diagram.',
      subline: 'Your presentation and your architecture diagram can never drift apart.',
      bullets: [
        'Press Right arrow to reveal each step cleanly',
        'Toggle Overview to explore the full diagram',
        'Click Present Slides to resume the exact step',
      ],
      footer: 'Shortcuts: → / ← Next/Prev · Esc Overview',
    },
    outro: {
      tag: 'Takeaway',
      headline: 'One diagram. Both reference map and slide deck.',
      subline: 'Upcoming cards stay hidden while the camera stays completely still.',
      footer: 'Export any deck to PDF: npm run export:pdf -- <id>',
    },
    play: async (page, at) => {
      await setChapter(page, 'Step-by-step reveal keeps the camera still');
      await parkPointer(page, at);
      await page.waitForTimeout(900);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1500);
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1500);
      await setChapter(page, 'Switch to Overview anytime');
      await click(page, at, '[data-dmd-slide-toggle="true"]', 650);
      await waitCamera(page, 1600);
      await setChapter(page, 'Return right back to the exact step');
      await click(page, at, '[data-dmd-slide-toggle="true"]', 650);
      await waitCamera(page, 1500);
      await parkPointer(page, at);
    },
  },
  'drill-and-zoom': {
    address: '020-start-here-pizza-order/slide/3',
    diagrams: ['020-start-here-pizza-order', '030-payment-deep-dive'],
    intro: {
      tag: 'Navigate · Depth & Zoom',
      headline: 'Drill into deeper diagrams and zoom to any area.',
      subline: 'Keep the top diagram readable and link complex cards to their own file.',
      bullets: [
        'Click Open on a linked card to go one level deeper',
        'Click Back to return to the exact slide and step',
        'Right-drag a box to zoom; double right-click to reset',
      ],
      footer: 'Browser Back also preserves your exact position',
    },
    outro: {
      tag: 'Takeaway',
      headline: 'Start simple. Go deeper on click. Zoom with right-drag.',
      subline: 'Double right-click returns to the active slide or full diagram.',
      footer: 'No right mouse button? Use +, -, slider, or 0',
    },
    play: async (page, at) => {
      await setChapter(page, 'Click Open to jump into Inside Payment');
      await click(page, at, '[data-dmd-node="payment"] [data-dmd-diagram-link]', 650);
      await waitCamera(page, 1800);
      await setChapter(page, 'Right-drag a box to zoom smoothly');
      const [a, b] = await Promise.all([
        page.locator('.react-flow__node[data-id="fraud-rules"]').boundingBox(),
        page.locator('.react-flow__node[data-id="bank-auth"]').boundingBox(),
      ]);
      if (a && b) {
        const margin = 16;
        await glide(page, at, Math.min(a.x, b.x) - margin, Math.min(a.y, b.y) - margin, 600);
        await page.mouse.down({ button: 'right' });
        await glide(page, at, Math.max(a.x + a.width, b.x + b.width) + margin, Math.max(a.y + a.height, b.y + b.height) + margin, 850);
        await page.waitForTimeout(250);
        await page.mouse.up({ button: 'right' });
        await waitCamera(page, 1600);
        await parkPointer(page, at);
        await setChapter(page, 'Double right-click to reset zoom');
        for (const clickCount of [1, 2]) {
          await page.mouse.down({ button: 'right', clickCount });
          await page.waitForTimeout(60);
          await page.mouse.up({ button: 'right', clickCount });
          await page.waitForTimeout(130);
        }
        await waitCamera(page, 1400);
      }
      await setChapter(page, 'Back to restores the exact slide');
      await click(page, at, '[data-dmd-back="true"]', 650);
      await waitCamera(page, 1400);
      await parkPointer(page, at);
    },
  },
  'theme-and-pin': {
    address: '040-multi-cloud-deployment/overview',
    diagrams: ['040-multi-cloud-deployment'],
    intro: {
      tag: 'Customize · Theme & Layout Pinning',
      headline: 'Dark mode and layout pinning for your AI agent.',
      subline: 'Adjust how the diagram looks, then keep your manual tweaks across future AI edits.',
      bullets: [
        'Cycle System / Light / Dark themes in the top bar',
        'Drag any card to adjust spacing',
        'Open Edit Layout → Copy Positions to pin cards in JSON',
      ],
      footer: 'Pinned cards never move when npm run layout runs again',
    },
    outro: {
      tag: 'Takeaway',
      headline: 'Paste Copy Positions JSON to your AI agent.',
      subline: 'Unpinned cards make room while your pinned positions stay locked.',
      footer: 'Works even when file:// blocks the clipboard',
    },
    play: async (page, at) => {
      await setChapter(page, 'Cycle Theme: System → Light → Dark');
      await click(page, at, '[data-dmd-theme="true"]', 550);
      await page.waitForTimeout(450);
      await click(page, at, '[data-dmd-theme="true"]', 400);
      await page.waitForTimeout(1400);
      await setChapter(page, 'Drag a card to fine-tune its spot');
      const card = await page.locator('.react-flow__node[data-id="azure-dr"]').boundingBox();
      if (card) {
        await glide(page, at, card.x + card.width / 2, card.y + card.height / 2, 650);
        await page.mouse.down();
        await glide(page, at, card.x + card.width / 2, card.y + card.height / 2 - 70, 750);
        await page.mouse.up();
        await page.waitForTimeout(800);
      }
      await setChapter(page, 'Edit Layout → Copy Positions for your agent');
      await click(page, at, '[data-dmd-devtools="true"]', 600);
      await page.waitForTimeout(600);
      await click(page, at, 'button:has-text("Copy Positions")', 600);
      await page.waitForTimeout(2200);
      await parkPointer(page, at);
    },
  },
};

/**
 * Fingerprints everything that can change what one clip shows.
 *
 * @param {string} name Clip name.
 * @param {string} [root] Repository root.
 * @returns {string | null} Short hash, or `null` when a diagram of the clip is deleted.
 */
export function clipFingerprint(name, root = ROOT) {
  const clip = CLIPS[name];
  const diagrams = clip.diagrams.map((id) => path.join('030-diagrams', `${id}.json`));
  if (diagrams.some((file) => !fs.existsSync(path.join(root, file)))) return null;
  const viewer = fs
    .readdirSync(path.join(root, '020-app'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && !entry.name.endsWith('.md'))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)));
  const { dependencies } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const parts = [
    ...[...viewer, ...diagrams, 'index.html']
      .sort()
      .flatMap((file) => [file.split(path.sep).join('/'), fs.readFileSync(path.join(root, file), 'utf8')]),
    JSON.stringify([dependencies, MADE_WITH, TOOL_VERSION, WINDOW, DENSITY, BROWSER_ARGS, clip.intro, clip.outro]),
    clip.address,
    ...[clip.play, glide, click, parkPointer, installOverlays, showSlate, recordClip].map(String),
  ];
  return createHash('sha256').update(parts.join('\0').replaceAll('\r\n', '\n')).digest('hex').slice(0, 16);
}

/**
 * Fails when the app fills only part of the frame. The intro slate is dark, so
 * sample at the midpoint of the clip or the app corner after the slate ends.
 */
export function assertFillsFrame(file) {
  const duration = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }).trim()
  );
  const sampleAt = Math.min(duration * 0.5, Math.max(0.5, duration - 1));
  const corner = execFileSync('ffmpeg', [
    ...['-v', 'error', '-ss', sampleAt.toFixed(2), '-i', file, '-frames:v', '1'],
    ...['-vf', 'crop=8:8:iw-8:ih-8', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'],
  ]);
  // Check the corner pixel spread: padding grey (#808080) is flat 128 on light or dark UIs.
  const avg = corner.reduce((sum, v) => sum + v, 0) / corner.length;
  if (avg > 118 && avg < 138) {
    throw new Error(`${file}: the app corner looks like screencast padding grey (${Math.round(avg)}). Do not publish it.`);
  }
}

/** Encodes raw WebM to H.264 MP4, stepping down quality/resolution if needed to stay under 9.5 MB. */
function encodeMp4(raw, mp4) {
  const ladder = [
    ['-c:v', 'libx264', '-preset', 'slow', '-crf', '23'],
    ['-c:v', 'libx264', '-preset', 'slow', '-crf', '26'],
    ['-c:v', 'libx264', '-preset', 'slow', '-crf', '28'],
    ['-vf', 'scale=1920:-2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25'],
    ['-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24'],
  ];
  for (const profile of ladder) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, ...profile, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4]);
    const size = fs.statSync(mp4).size;
    if (size <= TARGET_MAX_BYTES) return size;
  }
  const finalSize = fs.statSync(mp4).size;
  if (finalSize > 10 * 1024 * 1024) {
    throw new Error(`${mp4} is ${(finalSize / (1024 * 1024)).toFixed(2)} MB, exceeding GitHub's 10 MB limit.`);
  }
  return finalSize;
}

/** Creates a 4x6 contact sheet evenly spanning frame 0 through the final frame. */
function writeContactSheet(mp4, png) {
  const duration = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], {
      encoding: 'utf8',
    }).trim()
  );
  const fps = (24 / Math.max(duration, 1)).toFixed(4);
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', mp4,
    '-vf', `fps=${fps},scale=640:-1,tile=4x6`,
    '-frames:v', '1',
    png,
  ]);
  return duration;
}

/** Records one clip, converts it, and writes a full-duration contact sheet for visual check. */
async function recordClip(browser, name, out, ctx) {
  const clip = CLIPS[name];
  const context = await browser.newContext({
    viewport: WINDOW,
    deviceScaleFactor: DENSITY,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
  });
  const problems = await blockNetwork(context);
  await context.addInitScript(installOverlays);
  const page = await context.newPage();
  page.on('pageerror', (err) => problems.push(err.message));
  await openAddress(page, clip.address, 1100);
  // Show Intro Slate before starting screencast so frame 0 on paused GitHub players is crisp.
  await page.evaluate((s) => window.__dmdRec.showSlate(s), clip.intro);
  await page.waitForTimeout(200);

  const raw = path.join(out, `${name}.webm`);
  const mp4 = path.join(out, `${name}.mp4`);
  await page.screencast.start({ path: raw, size: PICTURE, quality: 100 });
  await page.screencast.showActions({ cursor: 'pointer', duration: 1, style: { title: 'display:none' } });
  const at = [...PARK_POS];
  await page.mouse.move(...at);
  // Hold Intro Slate on screen.
  await page.waitForTimeout(name === 'hero' ? 3200 : 2500);
  await hideSlate(page);
  await page.waitForTimeout(400);
  await clip.play(page, at, ctx);
  await showSlate(page, clip.outro, name === 'hero' ? 3200 : 2500);
  await page.screencast.stop();
  await context.close();
  if (problems.length > 0) throw new Error(`${name}: ${problems.join(', ')}`);

  const bytes = encodeMp4(raw, mp4);
  assertFillsFrame(mp4);
  const duration = writeContactSheet(mp4, path.join(out, `${name}.png`));
  fs.rmSync(raw);
  return { bytes, duration };
}

async function main(names) {
  const unknown = names.filter((name) => !Object.hasOwn(CLIPS, name));
  if (unknown.length > 0)
    throw new Error(`Unknown clip ${unknown.join(', ')}. Choose from ${Object.keys(CLIPS).join(', ')}.`);
  assertFreshBuild();
  for (const bin of ['ffmpeg', 'ffprobe']) {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
    } catch {
      throw new Error(`${bin} is missing. Install ffmpeg (on a Mac: brew install ffmpeg), then record again.`);
    }
  }
  const selected = names.length > 0 ? names : Object.keys(CLIPS);
  const out = path.join(ROOT, VIDEO_DIR);
  fs.mkdirSync(out, { recursive: true });
  const ctx = { afterHtml: null };
  let tempAfterDir = null;
  if (selected.some((name) => CLIPS[name].needsAfterBuild)) {
    const built = buildAfterHtml();
    tempAfterDir = built.tmpDir;
    ctx.afterHtml = built.htmlPath;
  }
  const browser = await launchChromium({ args: BROWSER_ARGS });
  try {
    for (const name of selected) {
      const fingerprint = clipFingerprint(name);
      if (!fingerprint) throw new Error(`${name}: it needs the sample diagrams ${CLIPS[name].diagrams.join(', ')}.`);
      const { bytes, duration } = await recordClip(browser, name, out, ctx);
      fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ sources: fingerprint }));
      console.log(
        `Recorded ${VIDEO_DIR}/${name}.mp4 (${duration.toFixed(1)}s, ${(bytes / (1024 * 1024)).toFixed(2)} MB). Open ${name}.png to inspect.`
      );
    }
  } finally {
    await browser.close();
    if (tempAfterDir) fs.rmSync(tempAfterDir, { recursive: true, force: true });
  }
}

if (isCommand(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`Recording failed: ${err.message}`);
    process.exit(1);
  });
}
