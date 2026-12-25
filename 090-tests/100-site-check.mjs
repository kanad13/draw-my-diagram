/**
 * Validates the generated SEO website in `dist-site/` and its `/demo/` viewer.
 *
 * Architectural Purpose:
 *   Ensures every landing page, guide page, metadata tag, structured-data block,
 *   internal link, sitemap entry, `robots.txt`, `llms.txt`, and `CNAME` is valid
 *   before deploying to GitHub Pages, and confirms `dist-site/demo/index.html`
 *   matches the offline `dist/index.html` byte-for-byte.
 *
 * Approach & Invariants:
 *   Parses local HTML files directly for speed, then launches Chromium via
 *   `040-scripts/030-browser.mjs` to confirm `dist-site/demo/index.html` loads
 *   over `file://` with zero console errors or network requests.
 *
 * Usage: npm run check:site
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from '../040-scripts/030-browser.mjs';
import { DIST_HTML, assertFreshBuild, isCommand } from '../040-scripts/060-project-files.mjs';
import { SITE_DIR, SITE_ORIGIN, loadGuides } from '../040-scripts/090-build-site.mjs';

const REQUIRED_FILES = [
  'index.html',
  'demo/index.html',
  'sitemap.xml',
  'robots.txt',
  'llms.txt',
  'CNAME',
  'favicon.svg',
  'apple-touch-icon.png',
  'og-image.png',
  'assets/site.css',
];

function checkTargetExists(href) {
  const clean = href.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return fs.existsSync(path.join(SITE_DIR, 'index.html'));
  const rel = clean.slice(1);
  const exact = path.join(SITE_DIR, rel);
  const asDir = path.join(SITE_DIR, rel, 'index.html');
  return fs.existsSync(exact) || fs.existsSync(asDir);
}

/**
 * Checks all static artifacts, SEO metadata, internal links, and `/demo/` runtime.
 */
export async function runSiteCheck() {
  assertFreshBuild();
  assert.ok(fs.existsSync(SITE_DIR), 'Missing dist-site/. Run "npm run build:site" first.');

  const guides = loadGuides();
  const expectedRequired = [
    ...REQUIRED_FILES,
    ...guides.map((g) => `${g.slug}/index.html`),
  ];
  for (const rel of expectedRequired) {
    assert.ok(fs.existsSync(path.join(SITE_DIR, rel)), `Missing dist-site/${rel}`);
  }

  // `demo/index.html` must stay byte-identical to the offline `dist/index.html`.
  const distBuf = fs.readFileSync(DIST_HTML);
  const demoBuf = fs.readFileSync(path.join(SITE_DIR, 'demo', 'index.html'));
  assert.ok(distBuf.equals(demoBuf), 'dist-site/demo/index.html differs from dist/index.html');

  // Verify CNAME, robots.txt, sitemap.xml, and llms.txt.
  assert.equal(fs.readFileSync(path.join(SITE_DIR, 'CNAME'), 'utf8').trim(), 'presentmydiagrams.com');
  const robots = fs.readFileSync(path.join(SITE_DIR, 'robots.txt'), 'utf8');
  assert.ok(robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`), 'robots.txt missing sitemap URL');

  const sitemap = fs.readFileSync(path.join(SITE_DIR, 'sitemap.xml'), 'utf8');
  const expectedRoutes = [`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/demo/`, ...guides.map((g) => `${SITE_ORIGIN}/${g.slug}/`)];
  for (const route of expectedRoutes) {
    assert.ok(sitemap.includes(`<loc>${route}</loc>`), `sitemap.xml missing ${route}`);
  }

  const llms = fs.readFileSync(path.join(SITE_DIR, 'llms.txt'), 'utf8');
  for (const g of guides) {
    assert.ok(llms.includes(`${SITE_ORIGIN}/${g.slug}/`), `llms.txt missing ${g.slug}`);
  }

  // Validate HTML pages (landing + guides).
  const htmlPages = ['index.html', ...guides.map((g) => `${g.slug}/index.html`)];
  for (const rel of htmlPages) {
    const html = fs.readFileSync(path.join(SITE_DIR, rel), 'utf8');
    assert.ok(/<title>.+<\/title>/.test(html), `${rel}: missing <title>`);
    assert.ok(/<meta name="description" content="[^"]+"/.test(html), `${rel}: missing meta description`);
    assert.ok(/<link rel="canonical" href="https:\/\/presentmydiagrams\.com\/[^"]*"/.test(html), `${rel}: missing canonical`);
    assert.ok(/property="og:title"/.test(html), `${rel}: missing og:title`);
    assert.ok(/property="og:description"/.test(html), `${rel}: missing og:description`);
    assert.ok(/property="og:image"/.test(html), `${rel}: missing og:image`);
    assert.ok(/name="twitter:card"/.test(html), `${rel}: missing twitter:card`);
    assert.ok(!/DrawMyDiagram|draw-my-diagram/i.test(html), `${rel}: contains old brand name`);

    const ldMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
    assert.ok(ldMatch, `${rel}: missing JSON-LD`);
    const parsedLd = JSON.parse(ldMatch[1]);
    assert.ok(Array.isArray(parsedLd['@graph']) && parsedLd['@graph'].length > 0, `${rel}: invalid JSON-LD @graph`);

    // Every local href/src must resolve to a file inside dist-site/.
    for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const target = match[1];
      assert.ok(checkTargetExists(target), `${rel}: broken local link ${target}`);
    }
  }

  // Confirm the copied `/demo/` viewer opens offline with zero errors.
  const browser = await launchChromium();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    await blockNetwork(page, errors);
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`page error: ${err.message}`));
    await page.goto(pathToFileURL(path.join(SITE_DIR, 'demo', 'index.html')).toString(), { waitUntil: 'load' });
    await page.locator('.react-flow__node').first().waitFor({ timeout: 10000 });
    const title = await page.title();
    assert.equal(title, 'PresentMyDiagrams', `unexpected demo title: ${title}`);
    assert.equal(errors.length, 0, errors.join('\n'));
  } finally {
    await browser.close();
  }

  return { pages: htmlPages.length, routes: expectedRoutes.length };
}

if (isCommand(import.meta.url)) {
  const { pages, routes } = await runSiteCheck();
  console.log(`Site check passed (${pages} HTML pages, ${routes} sitemap routes, demo/index.html verified).`);
}
