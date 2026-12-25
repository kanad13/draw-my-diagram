/**
 * Records one short MP4 per feature from `dist/index.html` into `exports/videos/`.
 *
 * Architectural Purpose:
 *   Motion, such as a zoom or a reveal, does not show in a screenshot. These clips
 *   come from the delivered file, so they match what a reader gets. Recording is
 *   local; `080-publish-videos.mjs` uploads.
 *
 * Approach & Invariants:
 *   Each clip declares the diagrams that it shows and a `play` function that drives
 *   the pointer. A fingerprint per clip covers only what can change that clip, so
 *   an unrelated edit does not ask for a new upload. The browser draws at twice the
 *   size of the window, because a 1x picture looks blurred when GitHub stretches it.
 *   The screencast ignores an emulated density and pads the frame with grey, so a
 *   launch flag sets the density too, and each recording is checked for padding.
 *   Needs `ffmpeg`, which converts the recording to H.264 for Apple devices.
 *
 * Usage: npm run videos:record [-- clip...]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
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

/**
 * Moves the pointer along an eased path, so a viewer can follow it.
 *
 * @param {import('playwright').Page} page Page being recorded.
 * @param {number[]} at Current pointer position `[x, y]`; updated in place.
 * @param {number} x Target x.
 * @param {number} y Target y.
 * @param {number} [ms] Travel time. 700 ms is slow enough to follow with the eye.
 */
async function glide(page, at, x, y, ms = 700) {
  const [fromX, fromY] = at;
  const count = Math.round(ms / 30);
  for (let i = 1; i <= count; i += 1) {
    const t = i / count;
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(fromX + (x - fromX) * eased, fromY + (y - fromY) * eased);
    await page.waitForTimeout(25);
  }
  at[0] = x;
  at[1] = y;
}

/** Moves to the middle of an element and clicks it with visible pointer travel. */
async function click(page, at, selector) {
  const box = await page.locator(selector).first().boundingBox();
  await glide(page, at, box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(150);
  await page.mouse.down();
  await page.mouse.up();
}

/**
 * Names each mouse button and key on screen. A video shows neither, and a viewer
 * cannot guess that the right button is held. Runs inside the recorded page only.
 */
function showInput() {
  const BUTTONS = ['Left', 'Middle', 'Right'];
  const KEYS = { ArrowRight: 'Right arrow', ArrowLeft: 'Left arrow', Escape: 'Esc' };
  let badge;
  let timer;
  let held = null;
  const lastDown = {};
  const show = (text, event, hideAfter) => {
    if (!badge) {
      badge = document.createElement('div');
      badge.style.cssText =
        'position:fixed;left:45%;bottom:96px;z-index:2147483647;pointer-events:none;background:#111d;color:#fff;font:600 20px system-ui;padding:8px 14px;border-radius:8px;white-space:nowrap';
      document.body.append(badge);
    }
    clearTimeout(timer);
    badge.textContent = text;
    badge.style.display = 'block';
    // A key has no position. Its label keeps the last one, or sits above the bottom bars, clear of the titles.
    if (event) {
      badge.style.left = `${event.clientX + 24}px`;
      badge.style.bottom = 'auto';
      badge.style.top = `${event.clientY + 20}px`;
    }
    if (hideAfter) timer = setTimeout(() => (badge.style.display = 'none'), hideAfter);
  };
  addEventListener(
    'mousedown',
    (event) => {
      const name = BUTTONS[event.button];
      const twice = Date.now() - (lastDown[event.button] ?? 0) < 500;
      lastDown[event.button] = Date.now();
      held = { name, x: event.clientX, y: event.clientY, dragged: false };
      show(twice ? `${name} button: double click` : `${name} click`, event);
    },
    true
  );
  addEventListener(
    'mousemove',
    (event) => {
      if (!held) return;
      held.dragged ||= Math.hypot(event.clientX - held.x, event.clientY - held.y) > 6;
      if (held.dragged) show(`${held.name} button held, drag`, event);
    },
    true
  );
  addEventListener(
    'mouseup',
    (event) => {
      if (held) show(held.dragged ? `${held.name} button released` : badge.textContent, event, 900);
      held = null;
    },
    true
  );
  addEventListener('keydown', (event) => show(`Key: ${KEYS[event.key] ?? event.key}`, null, 900), true);
}

/**
 * One entry per video. The name matches a `<!-- video:name -->` block in a document.
 * `diagrams` lists every diagram that appears on screen.
 */
export const CLIPS = {
  zoom: {
    address: '040-multi-cloud-deployment/overview',
    diagrams: ['040-multi-cloud-deployment'],
    play: async (page, at) => {
      const box = (id) => page.locator(`.react-flow__node[data-id="${id}"]`).boundingBox();
      const [a, b] = [await box('aws-api-gateway'), await box('aws-primary-db')];
      const margin = 14;
      await glide(page, at, Math.min(a.x, b.x) - margin, Math.min(a.y, b.y) - margin);
      await page.mouse.down({ button: 'right' });
      await glide(
        page,
        at,
        Math.max(a.x + a.width, b.x + b.width) + margin,
        Math.max(a.y + a.height, b.y + b.height) + margin,
        900
      );
      await page.waitForTimeout(300);
      await page.mouse.up({ button: 'right' });
      await page.waitForTimeout(2200);
      // The double right-click needs empty canvas, above the cards.
      await glide(page, at, 640, 200, 500);
      for (const clickCount of [1, 2]) {
        await page.mouse.down({ button: 'right', clickCount });
        await page.waitForTimeout(60);
        await page.mouse.up({ button: 'right', clickCount });
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(1800);
    },
  },
  details: {
    address: '040-multi-cloud-deployment/overview',
    diagrams: ['040-multi-cloud-deployment'],
    play: async (page, at) => {
      await click(page, at, '[data-dmd-edge-button="e-aws-gw-workers"]');
      await page.waitForTimeout(2500);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(900);
    },
  },
  present: {
    address: '050-incident-walkthrough/slide/1',
    diagrams: ['050-incident-walkthrough'],
    play: async (page) => {
      for (let press = 0; press < 4; press += 1) {
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(1700);
      }
    },
  },
  linked: {
    address: '020-guided-tour/slide/4',
    diagrams: ['020-guided-tour', '030-ticket-management'],
    play: async (page, at) => {
      await click(page, at, '[data-dmd-node="drill-in"] [data-dmd-diagram-link]');
      await page.waitForTimeout(2500);
      await click(page, at, '[data-dmd-back="true"]');
      await page.waitForTimeout(1800);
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
    JSON.stringify([dependencies, MADE_WITH, TOOL_VERSION, WINDOW, DENSITY, BROWSER_ARGS]),
    clip.address,
    ...[clip.play, glide, click, showInput, recordClip].map(String),
  ];
  // Git may check files out with Windows line endings, which change no picture.
  return createHash('sha256').update(parts.join('\0').replaceAll('\r\n', '\n')).digest('hex').slice(0, 16);
}

/**
 * Fails when the app fills only part of the frame. The light canvas is nearly
 * white in the bottom right corner, and the padding of the screencast is grey.
 */
export function assertFillsFrame(file) {
  const corner = execFileSync('ffmpeg', [
    ...['-v', 'error', '-ss', '0.5', '-i', file, '-frames:v', '1'],
    ...['-vf', 'crop=8:8:iw-8:ih-8', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'],
  ]);
  if (corner.every((value) => value < 180)) {
    throw new Error(`${file}: the app does not fill the frame. Do not publish it.`);
  }
}

/** Records one clip, converts it, and writes a contact sheet for a visual check. */
async function recordClip(browser, name, out) {
  const clip = CLIPS[name];
  const context = await browser.newContext({
    viewport: WINDOW,
    deviceScaleFactor: DENSITY,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
  });
  const problems = await blockNetwork(context);
  await context.addInitScript(showInput);
  const page = await context.newPage();
  page.on('pageerror', (err) => problems.push(err.message));
  await page.goto(`${pathToFileURL(DIST_HTML)}#/${clip.address}`);
  await page.locator('.react-flow__node').first().waitFor();
  await page.waitForTimeout(1200);

  const raw = path.join(out, `${name}.webm`);
  const mp4 = path.join(out, `${name}.mp4`);
  await page.screencast.start({ path: raw, size: PICTURE, quality: 100 });
  // A 1 ms duration keeps Playwright's pointer and hides its captions. The default adds 500 ms to every move.
  await page.screencast.showActions({ cursor: 'pointer', duration: 1, style: { title: 'display:none' } });
  const at = [640, 660];
  await page.mouse.move(...at);
  await page.waitForTimeout(700);
  await clip.play(page, at);
  await page.screencast.stop();
  await context.close();
  if (problems.length > 0) throw new Error(`${name}: ${problems.join(', ')}`);

  const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
  ffmpeg(
    '-i',
    raw,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-an',
    mp4
  );
  assertFillsFrame(mp4);
  ffmpeg('-i', mp4, '-vf', 'fps=2,scale=640:-1,tile=4x7', '-frames:v', '1', path.join(out, `${name}.png`));
  fs.rmSync(raw);
}

async function main(names) {
  const unknown = names.filter((name) => !Object.hasOwn(CLIPS, name));
  if (unknown.length > 0)
    throw new Error(`Unknown clip ${unknown.join(', ')}. Choose from ${Object.keys(CLIPS).join(', ')}.`);
  assertFreshBuild();
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error('ffmpeg is missing. Install it (on a Mac: brew install ffmpeg), then record again.');
  }
  const out = path.join(ROOT, VIDEO_DIR);
  fs.mkdirSync(out, { recursive: true });
  const browser = await launchChromium({ args: BROWSER_ARGS });
  try {
    for (const name of names.length > 0 ? names : Object.keys(CLIPS)) {
      const fingerprint = clipFingerprint(name);
      if (!fingerprint) throw new Error(`${name}: it needs the sample diagrams ${CLIPS[name].diagrams.join(', ')}.`);
      await recordClip(browser, name, out);
      fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ sources: fingerprint }));
      console.log(`Recorded ${VIDEO_DIR}/${name}.mp4. Open ${name}.png and check the pictures before you publish.`);
    }
  } finally {
    await browser.close();
  }
}

if (isCommand(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`Recording failed: ${err.message}`);
    process.exit(1);
  });
}
