/**
 * Shared Playwright Chromium launcher for screenshots, exports, and browser checks.
 *
 * Architectural Purpose:
 *   Keeps one browser-selection rule for every script that opens
 *   `dist/index.html`, so checks and screenshots never use different engines.
 *
 * Approach & Invariants:
 *   Prefers the Chromium build that the installed Playwright version expects.
 *   Falls back to an older cached build, then to installed Chrome, and prints a
 *   warning because a mismatched engine can render or fail differently.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const SETUP_HINT = 'Run "npm run setup:browser" to install the matching Chromium.';

/**
 * Finds an older cached Playwright Chromium binary.
 *
 * @returns {string | null} Executable path, or `null` when no cached build exists.
 */
function findCachedChromium() {
  const cacheDir = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!fs.existsSync(cacheDir)) return null;
  const builds = fs
    .readdirSync(cacheDir)
    .filter((d) => d.startsWith('chromium_headless_shell-') || d.startsWith('chromium-'))
    .sort()
    .reverse();
  for (const build of builds) {
    const candidates = [
      path.join(cacheDir, build, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
      path.join(cacheDir, build, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
      path.join(cacheDir, build, 'chrome-linux', 'chrome'),
    ];
    const match = candidates.find((candidate) => fs.existsSync(candidate));
    if (match) return match;
  }
  return null;
}

/**
 * Launches headless Chromium and warns when the matching build is missing.
 *
 * @returns {Promise<import('playwright').Browser>} Running browser; the caller closes it.
 */
export async function launchChromium() {
  if (fs.existsSync(chromium.executablePath())) {
    return chromium.launch({ headless: true });
  }
  const cached = findCachedChromium();
  if (cached) {
    console.warn(`Warning: using an older cached Chromium (${cached}). ${SETUP_HINT}`);
    return chromium.launch({ headless: true, executablePath: cached });
  }
  console.warn(`Warning: using installed Google Chrome. ${SETUP_HINT}`);
  return chromium.launch({ headless: true, channel: 'chrome' });
}

/**
 * Blocks and records every request that would leave the local machine.
 *
 * @param {import('playwright').Page} page Page to guard before navigation.
 * @returns {Promise<string[]>} Live list that collects each blocked URL.
 */
export async function blockNetwork(page) {
  const blocked = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    blocked.push(url);
    return route.abort();
  });
  return blocked;
}
