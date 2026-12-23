/**
 * Builds the diagrams of `050-demo/` into a separate page, `exports/demo.html`.
 *
 * Architectural Purpose:
 *   Shows extra diagrams without adding them to `dist/index.html`, which bundles
 *   everything in `030-diagrams/`.
 *
 * Approach & Invariants:
 *   Copies the repository to a temporary folder, replaces the diagrams there, and
 *   runs the normal commands. The demo therefore passes the same checks as every
 *   other diagram, and the viewer needs no second mode. In the repository, the
 *   script writes only the layout of the demo diagrams and files in `exports/`.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DIAGRAMS_DIR, ROOT, SCHEMA_FILE, isCommand, listDiagramIds } from './060-project-files.mjs';

const DEMO_DIR = path.join(ROOT, '050-demo');
const EXPORTS_DIR = path.join(ROOT, 'exports');
const BUILD_FILES = ['020-app', '040-scripts', '090-tests', 'index.html', 'LICENSE', 'package.json', 'tsconfig.json', 'vite.config.ts'];
// The structure and navigation checks cover the repository and its samples, so they do not apply here.
const COMMANDS = ['layout', 'check:schema', 'build', 'check:visual'];

function main() {
  const ids = listDiagramIds(DEMO_DIR);
  if (ids.length === 0) throw new Error('No diagram in 050-demo/. Add one, then run "npm run build:demo" again.');
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'dmd-demo-'));
  try {
    for (const name of BUILD_FILES) fs.cpSync(path.join(ROOT, name), path.join(stage, name), { recursive: true });
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(stage, 'node_modules'), 'junction');
    const stageDiagrams = path.join(stage, '030-diagrams');
    fs.mkdirSync(stageDiagrams);
    fs.copyFileSync(path.join(DIAGRAMS_DIR, SCHEMA_FILE), path.join(stageDiagrams, SCHEMA_FILE));
    for (const id of ids) fs.copyFileSync(path.join(DEMO_DIR, `${id}.json`), path.join(stageDiagrams, `${id}.json`));

    const pictures = path.join(EXPORTS_DIR, 'demo-pictures');
    let failed;
    for (const command of COMMANDS) {
      // Windows starts npm through a command file, which needs a shell.
      const { status } = spawnSync('npm', ['run', '--silent', command], { cwd: stage, stdio: 'inherit', shell: process.platform === 'win32' });
      if (status !== 0) {
        failed = command;
        break;
      }
    }
    // Pictures of a failed check help the author find the problem.
    const stagePictures = path.join(stage, '.verify-artifacts');
    if (fs.existsSync(stagePictures)) {
      fs.rmSync(pictures, { recursive: true, force: true });
      fs.cpSync(stagePictures, pictures, { recursive: true });
    }
    if (failed) throw new Error(`"${failed}" failed. Fix the diagram in 050-demo/, then run "npm run build:demo" again.`);

    for (const id of ids) fs.copyFileSync(path.join(stageDiagrams, `${id}.json`), path.join(DEMO_DIR, `${id}.json`));
    fs.mkdirSync(EXPORTS_DIR, { recursive: true });
    fs.copyFileSync(path.join(stage, 'dist', 'index.html'), path.join(EXPORTS_DIR, 'demo.html'));
    console.log(`Wrote exports/demo.html (${ids.length} diagrams, pictures in exports/demo-pictures/).`);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

if (isCommand(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`Demo build failed: ${err.message}`);
    process.exit(1);
  }
}
