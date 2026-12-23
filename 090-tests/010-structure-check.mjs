/**
 * Repository structure, numbering, link, anchor, and hygiene validator.
 *
 * Enforces ten-step folder and Markdown numbering, paired README.md + AGENTS.md
 * coverage in every directory, valid relative Markdown links and `#heading`
 * anchors, indexing of every diagram JSON in `030-diagrams/README.md`, and the
 * absence of forbidden status or freshness banners in living docs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const IGNORED_DIRS = new Set(['node_modules', 'dist', 'exports', '.git', '.verify-artifacts', '.github']);
const NUMBERED_RE = /^\d{3}-[a-z0-9]+(-[a-z0-9]+)*$/;
const ROOT_ALLOWED_FILES = new Set([
  'README.md',
  'AGENTS.md',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  '.gitignore',
  '.env.example',
  'LICENSE',
]);

// Match standalone banner markers while ignoring rule descriptions inside AGENTS.md files.
const FORBIDDEN_BANNERS = [
  /^\s*last verified\s*:/im,
  /^\s*(?:[-*]\s*)?(?:\*\*)?status:\s*accepted\b/im,
];

const headingCache = new Map();

function rel(baseRoot, p) {
  return path.relative(baseRoot, p) || '.';
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function getHeadingSlugs(mdPath) {
  if (headingCache.has(mdPath)) return headingCache.get(mdPath);
  const raw = fs.readFileSync(mdPath, 'utf8').replace(/```[\s\S]*?```/g, '');
  const slugs = new Set();
  for (const line of raw.split('\n')) {
    const m = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (m) slugs.add(slugifyHeading(m[1]));
  }
  headingCache.set(mdPath, slugs);
  return slugs;
}

/**
 * Validates directory numbering, paired README/AGENTS docs, links, anchors, and diagram indexing.
 *
 * @param {string} [rootDir] Repository root directory to inspect.
 * @returns {string[]} List of validation error messages (empty when valid).
 */
export function runStructureCheck(rootDir = ROOT) {
  const errors = [];
  headingCache.clear();

  function checkLinksAndHygiene(mdPath) {
    const raw = fs.readFileSync(mdPath, 'utf8');
    // Strip fenced code blocks so example snippets are not checked as live links or banners.
    const withoutCode = raw.replace(/```[\s\S]*?```/g, '');

    const relPath = rel(rootDir, mdPath);
    if (!relPath.endsWith('AGENTS.md')) {
      for (const re of FORBIDDEN_BANNERS) {
        if (re.test(withoutCode)) {
          errors.push(`Forbidden living-doc banner in ${relPath} matching ${re}`);
        }
      }
    }

    const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
    let match;
    while ((match = linkRe.exec(withoutCode)) !== null) {
      const target = match[1].trim();
      if (
        target.startsWith('http://') ||
        target.startsWith('https://') ||
        target.startsWith('mailto:')
      ) {
        continue;
      }
      const [filePart, anchorPart] = target.split('#');
      const resolved = filePart
        ? path.resolve(path.dirname(mdPath), filePart)
        : mdPath;

      if (!fs.existsSync(resolved)) {
        errors.push(`Broken relative link in ${relPath} -> ${target}`);
        continue;
      }

      if (anchorPart && resolved.endsWith('.md')) {
        const slugs = getHeadingSlugs(resolved);
        if (!slugs.has(anchorPart.toLowerCase())) {
          errors.push(`Broken heading anchor in ${relPath} -> ${target}`);
        }
      }
    }
  }

  function walk(dir, isRoot = false) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const names = new Set(entries.map((e) => e.name));

    if (!names.has('README.md')) errors.push(`Missing README.md in ${rel(rootDir, dir)}`);
    if (!names.has('AGENTS.md')) errors.push(`Missing AGENTS.md in ${rel(rootDir, dir)}`);

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.name.startsWith('.')) {
        if (isRoot && entry.name !== '.gitignore' && entry.name !== '.env.example' && !IGNORED_DIRS.has(entry.name)) {
          errors.push(`Unexpected dot entry at root: ${entry.name} (put scratch files in .verify-artifacts/)`);
        }
        continue;
      }

      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        if (!NUMBERED_RE.test(entry.name)) {
          errors.push(`Unnumbered or invalid directory name: ${rel(rootDir, full)} (expected NNN-kebab-case)`);
        } else {
          const num = Number(entry.name.slice(0, 3));
          if (num % 10 !== 0 || num === 0) {
            errors.push(`Directory prefix must be a nonzero multiple of 10: ${rel(rootDir, full)}`);
          }
        }
        walk(full, false);
      } else if (entry.isFile()) {
        if (isRoot) {
          if (!ROOT_ALLOWED_FILES.has(entry.name)) {
            errors.push(`Disallowed file at repository root: ${entry.name} (put scratch files in .verify-artifacts/)`);
          }
        } else if (entry.name.endsWith('.md') && entry.name !== 'README.md' && entry.name !== 'AGENTS.md') {
          const stem = entry.name.slice(0, -3);
          if (!NUMBERED_RE.test(stem)) {
            errors.push(`Unnumbered curated Markdown file: ${rel(rootDir, full)} (expected NNN-kebab-case.md)`);
          } else {
            const num = Number(stem.slice(0, 3));
            if (num % 10 !== 0 || num === 0) {
              errors.push(`Markdown prefix must be a nonzero multiple of 10: ${rel(rootDir, full)}`);
            }
          }
        }

        if (entry.name.endsWith('.md')) {
          checkLinksAndHygiene(full);
        }
      }
    }
  }

  walk(rootDir, true);

  // Confirm every diagram JSON file is indexed in 030-diagrams/README.md.
  const diagramsDir = path.join(rootDir, '030-diagrams');
  const diagramsReadme = path.join(diagramsDir, 'README.md');
  if (fs.existsSync(diagramsDir) && fs.existsSync(diagramsReadme)) {
    const readmeText = fs.readFileSync(diagramsReadme, 'utf8');
    const jsonFiles = fs
      .readdirSync(diagramsDir)
      .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
      .sort();
    for (const file of jsonFiles) {
      if (!readmeText.includes(`(${file})`)) {
        errors.push(`Diagram file not indexed in 030-diagrams/README.md: ${file}`);
      }
    }
  }

  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = runStructureCheck(ROOT);
  if (errors.length > 0) {
    console.error('Structure check failed:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log('Structure check passed.');
}
