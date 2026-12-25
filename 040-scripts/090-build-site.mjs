/**
 * Builds the static SEO website for presentmydiagrams.com into `dist-site/`.
 *
 * Architectural Purpose:
 *   Keeps `dist/index.html` a 100% offline single-file viewer while deploying a
 *   crawlable landing page, six symmetrical guide pages, Privacy Notice, Legal
 *   Notice, structured data, and the live interactive demo at `dist-site/demo/index.html`.
 *
 * Approach & Invariants:
 *   - Asserts `dist/index.html` is fresh and copies it byte-for-byte into
 *     `dist-site/demo/index.html`.
 *   - Compiles `050-site/010-guides/*.md`, `/privacy/`, and `/legal/` to
 *     zero-JavaScript HTML pages with a strict `script-src 'none'` CSP.
 *   - Adds `target="_blank" rel="noopener noreferrer"` to every external link.
 *   - Rewrites absolute `https://presentmydiagrams.com/` links inside rendered
 *     guide body HTML to root-relative `/` paths so Markdown sources stay valid
 *     under `090-tests/010-structure-check.mjs` while keeping canonical, Open
 *     Graph, and JSON-LD URLs absolute.
 *
 * Usage: npm run build:site
 */
import fs from 'node:fs';
import path from 'node:path';
import { MADE_WITH } from './040-credits.mjs';
import { DIST_HTML, ROOT, assertFreshBuild, isCommand } from './060-project-files.mjs';

export const SITE_ORIGIN = 'https://presentmydiagrams.com';
export const SITE_DIR = path.join(ROOT, 'dist-site');
const SITE_SRC = path.join(ROOT, '050-site');
const GUIDES_SRC = path.join(SITE_SRC, '010-guides');
const ASSETS_SRC = path.join(SITE_SRC, '020-assets');
const DOC_ASSETS_SRC = path.join(ROOT, '010-docs', '010-assets');
const ISSUES_URL = `${MADE_WITH.repository}/issues`;

// Guide and notice pages run no scripts and load only self-hosted stylesheets and images.
const GUIDE_CSP = [
  "default-src 'self'",
  "script-src 'none'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const PREVIEW_FILES = [
  '010-start-here-slide.png',
  '020-start-here-overview.png',
  '060-dark-mode-multi-cloud.png',
];

const LANDING_FAQ = [
  {
    q: 'Is PresentMyDiagrams free and open source?',
    a: 'Yes. PresentMyDiagrams uses the MIT license. Every package inside dist/index.html uses MIT, ISC, or BSD-3-Clause, and the built HTML file embeds each license text.',
  },
  {
    q: 'Do my diagrams leave my computer?',
    a: 'No. Scripts and dist/index.html send no data anywhere and run completely offline over file://. If you use a cloud AI coding agent, that agent still sends what it reads to its model provider.',
  },
  {
    q: 'How is PresentMyDiagrams different from Mermaid or draw.io?',
    a: 'Mermaid creates static charts inline in Markdown. draw.io is built for manual box dragging with vendor icon libraries. PresentMyDiagrams lets AI coding agents maintain schema-checked JSON with offline auto-layout, interactive detail drawers, step-by-step slides, and drill-down links in one offline HTML file.',
  },
  {
    q: 'Can I present slides and export PDFs?',
    a: 'Yes. Diagrams with slides[] open a camera deck over the live canvas with step-by-step reveals and instant Overview mode. Run npm run export:pdf -- <id> to print one landscape page per slide.',
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function externalLink(href, label) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

/** Parses inline Markdown bold, italic, code, and links. */
function renderInline(raw) {
  const escaped = escapeHtml(raw);
  return escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
      if (url.startsWith(`${SITE_ORIGIN}/`)) {
        const rel = url.slice(SITE_ORIGIN.length);
        return `<a href="${rel}">${label}</a>`;
      }
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
}

/**
 * Parses the small YAML frontmatter subset used by `050-site/010-guides/*.md`.
 *
 * @param {string} raw Full Markdown file text.
 * @returns {{ meta: object, body: string }} Parsed metadata and Markdown body.
 */
function parseFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error('Guide is missing YAML frontmatter.');
  const meta = { faq: [] };
  let inFaq = false;
  let currentFaq = null;
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (inFaq && /^\s*-\s+q:\s*(.+)$/.test(line)) {
      currentFaq = { q: RegExp.$1.trim(), a: '' };
      meta.faq.push(currentFaq);
      continue;
    }
    if (inFaq && /^\s+a:\s*(.+)$/.test(line) && currentFaq) {
      currentFaq.a = RegExp.$1.trim();
      continue;
    }
    const kv = /^([a-z0-9_]+):\s*(.*)$/i.exec(line);
    if (!kv) throw new Error(`Unsupported frontmatter line: ${line}`);
    const [, key, value] = kv;
    if (key === 'faq') {
      inFaq = true;
      continue;
    }
    inFaq = false;
    meta[key] = key === 'order' ? Number(value) : value.trim();
  }
  return { meta, body: match[2].trim() };
}

/** Converts guide Markdown blocks (headings, lists, tables, code fences, paragraphs) to HTML. */
function renderMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (/^```/.test(line)) {
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }
    const heading = /^(#{2,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      out.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i += 1;
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        rows.push(lines[i]);
        i += 1;
      }
      const parseRow = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
      const headers = parseRow(rows[0]);
      const bodyRows = rows.slice(2).map(parseRow);
      out.push(
        `<div class="table-wrap"><table><thead><tr>${headers
          .map((h) => `<th>${renderInline(h)}</th>`)
          .join('')}</tr></thead><tbody>${bodyRows
          .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`
      );
      continue;
    }
    if (/^-\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^-\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^-\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|#{2,4}\s|\||-\s|\d+\.\s)/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${renderInline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

function renderFaqSection(faqItems) {
  if (!faqItems || faqItems.length === 0) return '';
  return `<section aria-labelledby="faq-heading">
    <h2 id="faq-heading">Frequently asked questions</h2>
    <div class="faq-list">
      ${faqItems
        .map(
          (item) => `<details class="faq-item"><summary>${escapeHtml(item.q)}</summary><p>${escapeHtml(item.a)}</p></details>`
        )
        .join('\n      ')}
    </div>
  </section>`;
}

function renderShell({ title, description, canonical, ogType = 'website', jsonLd, csp, body }) {
  const ogImage = `${SITE_ORIGIN}/og-image.png`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="referrer" content="no-referrer" />
    <meta name="color-scheme" content="light dark" />
    ${csp ? `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}" />` : ''}
    <meta name="theme-color" content="#f8fafc" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0b1120" media="(prefers-color-scheme: dark)" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/assets/site.css" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:site_name" content="${escapeHtml(MADE_WITH.tool)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  </head>
  <body>
    <header class="site-header">
      <div class="wrap nav">
        <a class="brand" href="/">
          <img src="/favicon.svg" alt="" width="26" height="26" />
          <span>${escapeHtml(MADE_WITH.tool)}</span>
        </a>
        <nav class="nav-links" aria-label="Primary">
          <a class="nav-item" href="/#features">Features</a>
          <a class="nav-item" href="/#guides">Guides</a>
          <a class="nav-item" href="${escapeHtml(MADE_WITH.repository)}" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a class="btn btn-primary btn-sm" href="/demo/">Live Demo</a>
        </nav>
      </div>
    </header>
    <main class="wrap">
      ${body}
    </main>
    <footer class="site-footer">
      <div class="wrap footer-row">
        <div>
          <strong>${escapeHtml(MADE_WITH.tool)}</strong> · MIT License · Created by
          ${externalLink('https://www.kunal-pathak.com/', escapeHtml(MADE_WITH.creator))}
        </div>
        <div class="footer-links">
          <a href="/privacy/">Privacy Notice</a>
          <a href="/legal/">Legal Notice</a>
          <a href="/#guides">Guides</a>
          <a href="/demo/">Live Demo</a>
          ${externalLink(MADE_WITH.repository, 'GitHub Repository')}
          <a href="/sitemap.xml">Sitemap</a>
          <a href="/llms.txt">llms.txt</a>
        </div>
      </div>
    </footer>
  </body>
</html>
`;
}

/** Loads and parses every numbered guide in `050-site/010-guides/`. */
export function loadGuides() {
  const files = fs
    .readdirSync(GUIDES_SRC)
    .filter((f) => /^\d{3}-.*\.md$/.test(f))
    .sort();
  return files
    .map((file) => {
      const raw = fs.readFileSync(path.join(GUIDES_SRC, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      return { file, ...meta, body, html: renderMarkdown(body) };
    })
    .sort((a, b) => a.order - b.order);
}

/**
 * Generates the complete static website and copies the offline viewer into `dist-site/demo/`.
 *
 * @returns {{ routes: string[], guides: object[] }} Built canonical routes and parsed guides.
 */
export function buildSite() {
  assertFreshBuild();
  fs.rmSync(SITE_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(SITE_DIR, 'demo'), { recursive: true });
  fs.mkdirSync(path.join(SITE_DIR, 'assets'), { recursive: true });

  // Copy the verified single-file offline viewer byte-for-byte.
  fs.copyFileSync(DIST_HTML, path.join(SITE_DIR, 'demo', 'index.html'));

  // Copy site assets and selected screenshots.
  fs.copyFileSync(path.join(ASSETS_SRC, '010-favicon.svg'), path.join(SITE_DIR, 'favicon.svg'));
  fs.copyFileSync(path.join(ASSETS_SRC, '020-site.css'), path.join(SITE_DIR, 'assets', 'site.css'));
  fs.copyFileSync(path.join(ASSETS_SRC, '030-og-image.png'), path.join(SITE_DIR, 'og-image.png'));
  fs.copyFileSync(
    path.join(ASSETS_SRC, '040-apple-touch-icon.png'),
    path.join(SITE_DIR, 'apple-touch-icon.png')
  );
  for (const name of PREVIEW_FILES) {
    fs.copyFileSync(path.join(DOC_ASSETS_SRC, name), path.join(SITE_DIR, 'assets', name));
  }

  const guides = loadGuides();

  // Landing page.
  const landingJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: MADE_WITH.tool,
        url: `${SITE_ORIGIN}/`,
        description:
          'Open-source tool for interactive architecture diagrams and step-by-step walkthrough slides maintained by AI coding agents and delivered as one offline HTML file.',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any desktop browser; Node.js 22+ for authoring and layout',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        license: 'https://opensource.org/licenses/MIT',
        codeRepository: MADE_WITH.repository,
        screenshot: `${SITE_ORIGIN}/assets/010-start-here-slide.png`,
        author: { '@type': 'Person', name: MADE_WITH.creator, url: 'https://www.kunal-pathak.com/' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: LANDING_FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  const landingBody = `
    <div class="hero">
      <span class="eyebrow">MIT Open Source · 100% Offline HTML</span>
      <h1>Interactive architecture diagrams maintained by AI agents</h1>
      <p class="lead">
        Point Claude Code, Cursor, or Codex at your repository and describe your system in plain English.
        PresentMyDiagrams validates closed-schema JSON, runs deterministic offline auto-layout, and ships
        step-by-step slides, detail drawers, and drill-down links inside one self-contained HTML file.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/demo/">Open Live Demo</a>
        <a class="btn btn-secondary" href="${escapeHtml(MADE_WITH.repository)}" target="_blank" rel="noopener noreferrer">View Source on GitHub</a>
      </div>
      <p class="meta-note">No account, no tracking, zero runtime network requests. Opens directly over <code>file://</code>.</p>
      <figure class="preview-card">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="/assets/060-dark-mode-multi-cloud.png" />
          <img src="/assets/010-start-here-slide.png" alt="PresentMyDiagrams interactive diagram viewer showing a step-by-step walkthrough" width="1280" height="720" />
        </picture>
        <figcaption class="preview-caption">
          Adaptive light and dark themes bundled inside one offline <code>dist/index.html</code> file.
        </figcaption>
      </figure>
    </div>

    <section id="features" aria-labelledby="features-heading">
      <h2 id="features-heading">What you get instead of static boxes</h2>
      <p class="section-intro">Every feature runs locally inside one HTML file with zero cloud lock-in.</p>
      <div class="grid-3">
        <div class="card">
          <h3>Step-by-step slides</h3>
          <p>Turn one live diagram into a camera deck with progressive reveals, delayed reply lines, and instant Overview mode.</p>
        </div>
        <div class="card">
          <h3>Detail drawers &amp; drill-downs</h3>
          <p>Click cards, line buttons, or port buttons for context. Jump into deeper diagrams and return to the exact slide and step.</p>
        </div>
        <div class="card">
          <h3>AI-maintained JSON</h3>
          <p>Agents edit schema-validated JSON instead of guessing coordinates. Offline <code>elkjs</code> layout keeps pinned cards locked.</p>
        </div>
        <div class="card">
          <h3>Search &amp; box zoom</h3>
          <p>Press <code>/</code> to search cards by title, tag, or ID. Right-drag a box to zoom smoothly and double right-click to reset.</p>
        </div>
        <div class="card">
          <h3>Single-file offline delivery</h3>
          <p>React Flow, styles, diagrams, and open-source license texts compile into one <code>dist/index.html</code> file under 1 MB.</p>
        </div>
        <div class="card">
          <h3>Automated browser checks</h3>
          <p>Playwright checks zero overlaps, navigation shortcuts, offline behavior, and PDF export in Chromium and WebKit.</p>
        </div>
      </div>
    </section>

    <section aria-labelledby="views-heading">
      <h2 id="views-heading">Light overview and dark cloud architecture</h2>
      <p class="section-intro">Switch themes anytime in the viewer, or follow your operating system automatically.</p>
      <div class="grid-2">
        <figure class="preview-card" style="margin-top:0">
          <img src="/assets/020-start-here-overview.png" alt="PresentMyDiagrams full overview canvas of the Pizza Order sample" width="1280" height="720" loading="lazy" />
          <figcaption class="preview-caption">Full interactive overview with linked ER schema card</figcaption>
        </figure>
        <figure class="preview-card" style="margin-top:0">
          <img src="/assets/060-dark-mode-multi-cloud.png" alt="PresentMyDiagrams dark mode view of the Multi-Cloud Active-Passive Deployment diagram" width="1280" height="720" loading="lazy" />
          <figcaption class="preview-caption">Dark mode with opaque cards and high-contrast edges</figcaption>
        </figure>
      </div>
    </section>

    <section id="guides" aria-labelledby="guides-heading">
      <h2 id="guides-heading">Guides and comparisons</h2>
      <p class="section-intro">Compare tools, learn AI authoring workflows, and ship interactive docs offline.</p>
      <div class="grid-3">
        ${guides
          .map(
            (g) => `<a class="card card-link" href="/${g.slug}/">
              <span class="card-tag">${escapeHtml(g.eyebrow)}</span>
              <h3>${escapeHtml(g.h1)}</h3>
              <p>${escapeHtml(g.description)}</p>
              <span class="card-more">Read guide →</span>
            </a>`
          )
          .join('\n        ')}
      </div>
    </section>

    <section aria-labelledby="quickstart-heading">
      <h2 id="quickstart-heading">Run locally in 30 seconds</h2>
      <pre><code>git clone ${escapeHtml(MADE_WITH.repository)}.git
cd present-my-diagrams
npm install &amp;&amp; npm run build
open dist/index.html</code></pre>
      <p>Requires Node.js 22 or newer. Point your AI coding agent at the folder and ask for a diagram, deck, reveal, or linked set of diagrams.</p>
    </section>

    ${renderFaqSection(LANDING_FAQ)}
  `;

  fs.writeFileSync(
    path.join(SITE_DIR, 'index.html'),
    renderShell({
      title: 'PresentMyDiagrams — Interactive Diagrams & Slides by AI Agents',
      description:
        'Open-source interactive architecture diagrams and step-by-step walkthrough slides maintained by AI coding agents and delivered as one offline HTML file.',
      canonical: `${SITE_ORIGIN}/`,
      jsonLd: landingJsonLd,
      body: landingBody,
    })
  );

  // Guide pages (zero JS, strict CSP).
  for (const guide of guides) {
    const outDir = path.join(SITE_DIR, guide.slug);
    fs.mkdirSync(outDir, { recursive: true });
    const canonical = `${SITE_ORIGIN}/${guide.slug}/`;
    const related = guides.filter((other) => other.slug !== guide.slug).slice(0, 3);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          headline: guide.h1,
          description: guide.description,
          url: canonical,
          mainEntityOfPage: canonical,
          author: { '@type': 'Person', name: MADE_WITH.creator, url: 'https://www.kunal-pathak.com/' },
          publisher: { '@type': 'Organization', name: MADE_WITH.tool, url: `${SITE_ORIGIN}/` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: guide.h1, item: canonical },
          ],
        },
        ...(guide.faq.length > 0
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: guide.faq.map((item) => ({
                  '@type': 'Question',
                  name: item.q,
                  acceptedAnswer: { '@type': 'Answer', text: item.a },
                })),
              },
            ]
          : []),
      ],
    };

    const guideBody = `
      <article class="article">
        <div class="breadcrumb"><a href="/">Home</a> / ${escapeHtml(guide.eyebrow)}</div>
        <span class="eyebrow">${escapeHtml(guide.eyebrow)}</span>
        <h1>${escapeHtml(guide.h1)}</h1>
        <p class="lead">${escapeHtml(guide.lead)}</p>
        <div class="cta-row" style="margin-bottom:24px">
          <a class="btn btn-primary" href="/demo/">Open Live Demo</a>
          <a class="btn btn-secondary" href="${escapeHtml(MADE_WITH.repository)}" target="_blank" rel="noopener noreferrer">View Source on GitHub</a>
        </div>
        ${guide.html}
      </article>
      ${renderFaqSection(guide.faq)}
      <section aria-labelledby="related-heading">
        <h2 id="related-heading">Related guides</h2>
        <div class="grid-3">
          ${related
            .map(
              (r) => `<a class="card card-link" href="/${r.slug}/">
                <span class="card-tag">${escapeHtml(r.eyebrow)}</span>
                <h3>${escapeHtml(r.h1)}</h3>
                <p>${escapeHtml(r.description)}</p>
                <span class="card-more">Read guide →</span>
              </a>`
            )
            .join('\n          ')}
        </div>
      </section>
    `;

    fs.writeFileSync(
      path.join(outDir, 'index.html'),
      renderShell({
        title: guide.title,
        description: guide.description,
        canonical,
        ogType: 'article',
        jsonLd,
        csp: GUIDE_CSP,
        body: guideBody,
      })
    );
  }

  // Privacy Notice & Legal Notice pages (zero JS, strict CSP).
  const noticePages = [
    {
      slug: 'privacy',
      title: 'Privacy Notice — PresentMyDiagrams',
      description: 'Privacy disclosures for presentmydiagrams.com and the offline PresentMyDiagrams viewer.',
      eyebrow: 'Privacy & Hosting',
      h1: 'Privacy Notice',
      html: `
        <h2>We hold no user data</h2>
        <p>The PresentMyDiagrams viewer, offline layout script, schema validator, and PDF exporter run locally inside your browser or on your computer. The project has no backend, accounts, analytics, telemetry, tracking pixels, or cookies. When you select a theme or motion preference in the viewer, it stores only that preference in local browser storage (<code>localStorage</code>) on your device.</p>
        <h2>Web hosting (presentmydiagrams.com)</h2>
        <p>When you visit <code>presentmydiagrams.com</code> or its <code>/demo/</code> viewer, GitHub Pages (static host) and Cloudflare (DNS) receive your IP address and standard request metadata to deliver the page. Downloading the repository and opening <code>dist/index.html</code> over <code>file://</code> avoids these hosting requests entirely.</p>
        <h2>AI coding agents</h2>
        <p>PresentMyDiagrams uploads nothing. If you use a cloud AI coding agent (such as Claude Code, Cursor, or Codex) to author or edit diagram JSON files, that agent sends what it reads to its model provider under that provider's privacy terms.</p>
        <h2>Questions</h2>
        <p>For privacy questions, open an issue on ${externalLink(ISSUES_URL, 'GitHub Issues')}.</p>
      `,
    },
    {
      slug: 'legal',
      title: 'Legal Notice — PresentMyDiagrams',
      description: 'Maintainer, open-source license, and contact details for PresentMyDiagrams.',
      eyebrow: 'Legal & License',
      h1: 'Legal Notice',
      html: `
        <h2>Maintainer</h2>
        <p>${externalLink('https://www.kunal-pathak.com/', 'Kunal Pathak')} (kunal-pathak.com)</p>
        <h2>Purpose and license</h2>
        <p>PresentMyDiagrams is a free, non-commercial, open-source tool released under the ${externalLink(`${MADE_WITH.repository}/blob/main/LICENSE`, 'MIT License')} for creating and presenting interactive architecture diagrams and walkthrough slide decks.</p>
        <p>Every runtime package bundled inside <code>dist/index.html</code> uses the MIT, ISC, or BSD-3-Clause license. Select <strong>i</strong> in the bottom-left bar of the viewer to read every embedded license notice.</p>
        <h2>Contact and source code</h2>
        <p>For questions, bug reports, or legal inquiries, open an issue on ${externalLink(ISSUES_URL, 'GitHub Issues')}. Source code is published at ${externalLink(MADE_WITH.repository, MADE_WITH.repository)}.</p>
      `,
    },
  ];

  for (const page of noticePages) {
    const outDir = path.join(SITE_DIR, page.slug);
    fs.mkdirSync(outDir, { recursive: true });
    const canonical = `${SITE_ORIGIN}/${page.slug}/`;
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: page.h1,
          description: page.description,
          url: canonical,
          publisher: { '@type': 'Organization', name: MADE_WITH.tool, url: `${SITE_ORIGIN}/` },
        },
      ],
    };
    const body = `
      <article class="article">
        <div class="breadcrumb"><a href="/">Home</a> / ${escapeHtml(page.h1)}</div>
        <span class="eyebrow">${escapeHtml(page.eyebrow)}</span>
        <h1>${escapeHtml(page.h1)}</h1>
        ${page.html}
      </article>
    `;
    fs.writeFileSync(
      path.join(outDir, 'index.html'),
      renderShell({
        title: page.title,
        description: page.description,
        canonical,
        jsonLd,
        csp: GUIDE_CSP,
        body,
      })
    );
  }

  // Technical SEO files.
  const routes = [
    `${SITE_ORIGIN}/`,
    `${SITE_ORIGIN}/demo/`,
    ...guides.map((g) => `${SITE_ORIGIN}/${g.slug}/`),
    `${SITE_ORIGIN}/privacy/`,
    `${SITE_ORIGIN}/legal/`,
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(SITE_DIR, 'sitemap.xml'), sitemap);

  const robots = `User-agent: *
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(SITE_DIR, 'robots.txt'), robots);

  const llms = `# ${MADE_WITH.tool}

> ${MADE_WITH.tool} is a free, MIT-licensed open-source tool for interactive architecture diagrams and step-by-step walkthrough slides maintained by AI coding agents and delivered as one offline HTML file (\`dist/index.html\`).

## Key Capabilities

- **AI-native authoring:** Claude Code, Cursor, and Codex edit closed-schema JSON in \`030-diagrams/\`.
- **Deterministic offline layout:** \`elkjs\` sizes and places cards in Node.js while keeping pinned cards locked.
- **Interactive viewer:** Detail drawers, card search (\`/\`), right-drag box zoom, light/dark themes, and linked drill-down diagrams.
- **Presentations:** Camera slides with step-by-step reveals and delayed reply lines over the live diagram.
- **Offline delivery:** One self-contained HTML file that opens over \`file://\` with zero runtime network requests.
- **PDF export:** Local Playwright print command (\`npm run export:pdf -- <id>\`).

## Links

- Website: ${SITE_ORIGIN}/
- Live interactive demo: ${SITE_ORIGIN}/demo/
- Privacy Notice: ${SITE_ORIGIN}/privacy/
- Legal Notice: ${SITE_ORIGIN}/legal/
- Source code (MIT license): ${MADE_WITH.repository}
- Author: ${MADE_WITH.creator} (https://www.kunal-pathak.com/)

## Guides

${guides.map((g) => `- [${g.h1}](${SITE_ORIGIN}/${g.slug}/): ${g.description}`).join('\n')}
`;
  fs.writeFileSync(path.join(SITE_DIR, 'llms.txt'), llms);
  fs.writeFileSync(path.join(SITE_DIR, 'CNAME'), 'presentmydiagrams.com\n');

  return { routes, guides };
}

if (isCommand(import.meta.url)) {
  const { routes } = buildSite();
  console.log(`Built dist-site/ with ${routes.length} routes and demo/index.html.`);
}
