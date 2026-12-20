import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.verify-artifacts', '.github']);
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

const errors = [];

function rel(p) {
  return path.relative(ROOT, p) || '.';
}

function walk(dir, isRoot = false) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const names = new Set(entries.map((e) => e.name));

  if (!names.has('README.md')) {
    errors.push(`Missing README.md in ${rel(dir)}`);
  }
  if (!names.has('AGENTS.md')) {
    errors.push(`Missing AGENTS.md in ${rel(dir)}`);
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('.')) {
      if (isRoot && entry.name !== '.gitignore' && entry.name !== '.env.example' && !IGNORED_DIRS.has(entry.name)) {
        errors.push(`Unexpected dot entry at root: ${entry.name}`);
      }
      continue;
    }

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      if (!NUMBERED_RE.test(entry.name)) {
        errors.push(`Unnumbered or invalid directory name: ${rel(full)} (expected NNN-kebab-case)`);
      } else {
        const num = Number(entry.name.slice(0, 3));
        if (num % 10 !== 0 || num === 0) {
          errors.push(`Directory prefix must be a nonzero multiple of 10: ${rel(full)}`);
        }
      }
      walk(full, false);
    } else if (entry.isFile()) {
      if (isRoot) {
        if (!ROOT_ALLOWED_FILES.has(entry.name)) {
          errors.push(`Disallowed file at repository root: ${entry.name}`);
        }
      } else if (entry.name.endsWith('.md') && entry.name !== 'README.md' && entry.name !== 'AGENTS.md') {
        const stem = entry.name.slice(0, -3);
        if (!NUMBERED_RE.test(stem)) {
          errors.push(`Unnumbered curated Markdown file: ${rel(full)} (expected NNN-kebab-case.md)`);
        } else {
          const num = Number(stem.slice(0, 3));
          if (num % 10 !== 0 || num === 0) {
            errors.push(`Markdown prefix must be a nonzero multiple of 10: ${rel(full)}`);
          }
        }
      }

      if (entry.name.endsWith('.md')) {
        checkLinks(full);
      }
    }
  }
}

function checkLinks(mdPath) {
  const raw = fs.readFileSync(mdPath, 'utf8');
  // Strip fenced code blocks so example snippets are not checked as live links.
  const withoutCode = raw.replace(/```[\s\S]*?```/g, '');
  const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRe.exec(withoutCode)) !== null) {
    const target = match[1].trim();
    if (
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:') ||
      target.startsWith('#')
    ) {
      continue;
    }
    const cleanTarget = target.split('#')[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(path.dirname(mdPath), cleanTarget);
    if (!fs.existsSync(resolved)) {
      errors.push(`Broken relative link in ${rel(mdPath)} -> ${target}`);
    }
  }
}

walk(ROOT, true);

if (errors.length > 0) {
  console.error('Structure check failed:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log('Structure check passed.');
