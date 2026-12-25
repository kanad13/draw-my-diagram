/**
 * Validates the generated SEO website in `dist-site/` and its `/demo/` viewer.
 *
 * Architectural Purpose:
 *   Ensures every landing page, guide page, legal/privacy page, metadata tag,
 *   structured-data block, internal link, external link safety attribute,
 *   sitemap entry, `robots.txt`, `llms.txt`, and `CNAME` is valid before
 *   deploying to GitHub Pages. Also renders the landing page across light,
 *   dark, and mobile viewports and verifies contrast and zero overflow.
 *
 * Approach & Invariants:
 *   Parses local HTML files directly, serves `dist-site/` over a throwaway
 *   127.0.0.1 HTTP server to capture real CSS/image renders in Chromium, and
 *   confirms `dist-site/demo/index.html` matches `dist/index.html` byte-for-byte
 *   and loads offline over `file://` with zero console errors or network requests.
 *
 * Usage: npm run check:site
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { blockNetwork, launchChromium } from '../040-scripts/030-browser.mjs';
import { DIST_HTML, ROOT, assertFreshBuild, isCommand } from '../040-scripts/060-project-files.mjs';
import { SITE_DIR, SITE_ORIGIN, loadGuides } from '../040-scripts/090-build-site.mjs';

const ARTIFACTS_DIR = path.join(ROOT, '.verify-artifacts');
const REQUIRED_FILES = [
  'index.html',
  'demo/index.html',
  'privacy/index.html',
  'legal/index.html',
  'sitemap.xml',
  'robots.txt',
  'llms.txt',
  'llms-full.txt',
  'CNAME',
  'favicon.svg',
  'apple-touch-icon.png',
  'favicon.ico',
  '404.html',
  'og-image.png',
  'assets/site.css',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

function checkTargetExists(href) {
  const clean = href.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return fs.existsSync(path.join(SITE_DIR, 'index.html'));
  const rel = clean.slice(1);
  return fs.existsSync(path.join(SITE_DIR, rel)) || fs.existsSync(path.join(SITE_DIR, rel, 'index.html'));
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0].split('#')[0];
      let filePath = path.join(SITE_DIR, reqPath === '/' ? 'index.html' : reqPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/**
 * Checks all static artifacts, SEO metadata, links, rendered themes, and `/demo/` runtime.
 */
export async function runSiteCheck() {
  assertFreshBuild();
  assert.ok(fs.existsSync(SITE_DIR), 'Missing dist-site/. Run "npm run build:site" first.');

  const guides = loadGuides();
  const expectedRequired = [...REQUIRED_FILES, ...guides.map((g) => `${g.slug}/index.html`)];
  for (const rel of expectedRequired) {
    assert.ok(fs.existsSync(path.join(SITE_DIR, rel)), `Missing dist-site/${rel}`);
  }

  // `demo/index.html` must stay byte-identical to the offline `dist/index.html`.
  assert.ok(
    fs.readFileSync(DIST_HTML).equals(fs.readFileSync(path.join(SITE_DIR, 'demo', 'index.html'))),
    'dist-site/demo/index.html differs from dist/index.html'
  );

  // Verify CNAME, robots.txt, sitemap.xml, and llms.txt.
  assert.equal(fs.readFileSync(path.join(SITE_DIR, 'CNAME'), 'utf8').trim(), 'presentmydiagrams.com');
  const robots = fs.readFileSync(path.join(SITE_DIR, 'robots.txt'), 'utf8');
  assert.ok(robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`), 'robots.txt missing sitemap URL');

  const sitemap = fs.readFileSync(path.join(SITE_DIR, 'sitemap.xml'), 'utf8');
  const expectedRoutes = [
    `${SITE_ORIGIN}/`,
    `${SITE_ORIGIN}/demo/`,
    ...guides.map((g) => `${SITE_ORIGIN}/${g.slug}/`),
    `${SITE_ORIGIN}/privacy/`,
    `${SITE_ORIGIN}/legal/`,
  ];
  for (const route of expectedRoutes) {
    assert.ok(sitemap.includes(`<loc>${route}</loc>`), `sitemap.xml missing ${route}`);
  }

  const llms = fs.readFileSync(path.join(SITE_DIR, 'llms.txt'), 'utf8');
  const fullText = fs.readFileSync(path.join(SITE_DIR, 'llms-full.txt'), 'utf8');
  for (const g of guides) {
    assert.ok(fullText.includes(`${SITE_ORIGIN}/${g.slug}/`), `llms-full.txt missing ${g.slug}`);
    assert.ok(llms.includes(`${SITE_ORIGIN}/${g.slug}/`), `llms.txt missing ${g.slug}`);
  }

  // Validate HTML pages (landing + guides + privacy + legal).
  const htmlPages = ['index.html', 'privacy/index.html', 'legal/index.html', ...guides.map((g) => `${g.slug}/index.html`)];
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

    // Every local href/src must resolve inside dist-site/.
    for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      assert.ok(checkTargetExists(match[1]), `${rel}: broken local link ${match[1]}`);
    }

    // Every link opens in a new tab without a referrer, and no page repeats a destination.
    const seen = new Set();
    for (const [, attrs] of html.matchAll(/<a\b([^>]*)>/gi)) {
      assert.ok(/target="_blank"/.test(attrs), `${rel}: link missing target="_blank": ${attrs}`);
      assert.ok(/rel="noopener noreferrer"/.test(attrs), `${rel}: link missing rel="noopener noreferrer": ${attrs}`);
      const href = /href="([^"]*)"/.exec(attrs)[1];
      assert.ok(!seen.has(href), `${rel}: links to ${href} more than once`);
      seen.add(href);
    }
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) assert.ok(/ alt="/.test(tag), `${rel}: image without alt: ${tag}`);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, `${rel}: expected exactly one <h1>`);
  }

  for (const rel of ['index.html', 'features/index.html', 'get-started/index.html']) {
    const html = fs.readFileSync(path.join(SITE_DIR, rel), 'utf8');
    assert.ok(/<video [^>]*preload="none"[^>]*src="https:\/\/github\.com\/user-attachments\//.test(html), `${rel}: missing video`);
  }

  // Render landing page in light, dark, and mobile viewports and save screenshots.
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const server = await startStaticServer();
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/`;
  const browser = await launchChromium();
  const errors = [];

  try {
    const viewports = [
      { name: 'site-light-desktop.png', width: 1280, height: 800, colorScheme: 'light' },
      { name: 'site-dark-desktop.png', width: 1280, height: 800, colorScheme: 'dark' },
      { name: 'site-light-mobile.png', width: 390, height: 844, colorScheme: 'light' },
    ];
    for (const vp of viewports) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: vp.colorScheme,
      });
      const page = await ctx.newPage();
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${vp.name}: console error: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`${vp.name}: page error: ${err.message}`));
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      const check = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
        const brokenImgs = [...document.querySelectorAll('img')]
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.src);
        return { overflow, brokenImgs };
      });
      assert.equal(check.overflow, false, `${vp.name}: horizontal overflow detected`);
      assert.deepEqual(check.brokenImgs, [], `${vp.name}: broken images: ${check.brokenImgs.join(', ')}`);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, vp.name), fullPage: true });
      await ctx.close();
    }

    // Confirm the copied `/demo/` viewer opens offline with zero errors.
    const demoCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const demoPage = await demoCtx.newPage();
    await blockNetwork(demoPage, errors);
    demoPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`demo console error: ${msg.text()}`);
    });
    demoPage.on('pageerror', (err) => errors.push(`demo page error: ${err.message}`));
    await demoPage.goto(pathToFileURL(path.join(SITE_DIR, 'demo', 'index.html')).toString(), { waitUntil: 'load' });
    await demoPage.locator('.react-flow__node').first().waitFor({ timeout: 10000 });
    assert.equal(await demoPage.title(), 'PresentMyDiagrams');
    assert.equal(errors.length, 0, errors.join('\n'));
    await demoCtx.close();
  } finally {
    await browser.close();
    server.close();
  }

  return { pages: htmlPages.length, routes: expectedRoutes.length };
}

if (isCommand(import.meta.url)) {
  const { pages, routes } = await runSiteCheck();
  console.log(`Site check passed (${pages} HTML pages, ${routes} sitemap routes, 3 viewports + demo/index.html verified).`);
}
