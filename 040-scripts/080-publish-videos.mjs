/**
 * Uploads recorded clips to a GitHub issue and writes their addresses into the documents.
 *
 * Architectural Purpose:
 *   GitHub shows a video player in a Markdown file only for an attachment address.
 *   `gh issue comment --attach` creates one, so video files never enter Git.
 *
 * Approach & Invariants:
 *   An upload is public and cannot be taken back, so every check that can run
 *   before the upload does. Documents and the manifest change only when every
 *   chosen clip has an address. The addresses of an upload are saved first, so a
 *   failed run resumes with `--from` and uploads nothing twice. The token of
 *   GitHub Actions cannot upload, so this runs on a signed-in machine.
 *
 * Usage: npm run videos:publish [-- clip...] [--dry-run] [--force]
 *        npm run videos:publish -- --check
 *        npm run videos:publish -- --from <comment address>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isCommand } from './060-project-files.mjs';
import { CLIPS, VIDEO_DIR, clipFingerprint } from './070-record-videos.mjs';

/** Records the storage issue, and the address and fingerprint of each published clip. */
export const MANIFEST = path.join('010-docs', '010-assets', '140-videos.json');
/** Documents that may hold video blocks. */
const DOCS = ['README.md', path.join('010-docs', '030-user-guide.md')];
/** The lowest upload limit that GitHub applies, for repositories on a free plan. */
const MAX_BYTES = 10 * 1024 * 1024;
const FLAGS = ['--dry-run', '--check', '--force', '--from'];

const block = (name) => new RegExp(`(<!-- video:${name} -->)([\\s\\S]*?)(<!-- /video:${name} -->)`, 'g');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const runGh = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/**
 * Reads the command line. Unknown words stop the run, because a mistyped
 * `--dry-run` must never turn into an upload.
 *
 * @param {string[]} argv Arguments after the script name.
 * @returns {{ names: string[], dryRun: boolean, check: boolean, force: boolean, from: string | null }} Options.
 * @throws {Error} On an unknown flag or clip name.
 */
export function parseArgs(argv) {
  const options = { names: [], dryRun: false, check: false, force: false, from: null };
  for (let i = 0; i < argv.length; i += 1) {
    const word = argv[i];
    if (word === '--dry-run') options.dryRun = true;
    else if (word === '--check') options.check = true;
    else if (word === '--force') options.force = true;
    else if (word === '--from') {
      options.from = argv[(i += 1)] ?? null;
      if (!options.from) throw new Error('--from needs the address of the upload comment.');
    } else if (word.startsWith('-')) throw new Error(`Unknown option ${word}. Use ${FLAGS.join(', ')}.`);
    else if (!Object.hasOwn(CLIPS, word))
      throw new Error(`Unknown clip ${word}. Choose from ${Object.keys(CLIPS).join(', ')}.`);
    else options.names.push(word);
  }
  if (options.from && (options.dryRun || options.check))
    throw new Error('--from writes the documents, so it cannot join --dry-run or --check.');
  return options;
}

/**
 * Lists the video blocks of every document and rejects broken pairs.
 *
 * @param {string} root Repository root.
 * @returns {Map<string, string[]>} Clip name to the documents that show it.
 * @throws {Error} When a block misses a marker, or names no clip.
 */
export function findBlocks(root) {
  const found = new Map();
  for (const doc of DOCS) {
    const file = path.join(root, doc);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const names = new Set([...text.matchAll(/<!-- \/?video:(\S+) -->/g)].map((match) => match[1]));
    for (const name of names) {
      const markers = [...text.matchAll(new RegExp(`<!-- (/?)video:${name.replace(/[^\w-]/g, '\\$&')} -->`, 'g'))].map(
        (match) => match[1] || 'open'
      );
      if (markers.join() !== 'open,/')
        throw new Error(`${doc}: the video block "${name}" needs one opening and one closing marker, in that order.`);
      if (!Object.hasOwn(CLIPS, name))
        throw new Error(`${doc}: the video block "${name}" names no clip in 040-scripts/070-record-videos.mjs.`);
      found.set(name, [...(found.get(name) ?? []), doc]);
    }
  }
  return found;
}

/** Tells whether every document with a block for a clip holds its address. */
function isShown(root, docs, address) {
  return docs.every((doc) => fs.readFileSync(path.join(root, doc), 'utf8').includes(address));
}

/**
 * Lists the shown clips whose published video is older than their sources.
 *
 * @param {string} [root] Repository root.
 * @param {(name: string, root: string) => string | null} [fingerprint] Source hash per clip.
 * @returns {string[]} Clip names. A clip whose sample diagram is deleted is skipped.
 */
export function listStale(root = ROOT, fingerprint = clipFingerprint) {
  const file = path.join(root, MANIFEST);
  const published = fs.existsSync(file) ? (readJson(file).clips ?? {}) : {};
  return [...findBlocks(root)]
    .filter(([name, docs]) => {
      const current = fingerprint(name, root);
      return current !== null && (published[name]?.sources !== current || !isShown(root, docs, published[name].url));
    })
    .map(([name]) => name);
}

/**
 * Runs one publish, check, dry run, or resume.
 *
 * @param {object} options
 * @param {string[]} options.argv Command line words.
 * @param {string} [options.root] Repository root.
 * @param {(args: string[]) => string} [options.gh] Runs the GitHub CLI; tests pass a fake.
 * @param {(name: string, root: string) => string | null} [options.fingerprint] Source hash per clip.
 * @param {(line: string) => void} [options.log] Receives each progress line.
 * @returns {number} Exit code.
 * @throws {Error} With the next step, when the run cannot finish.
 */
export function publish({ argv, root = ROOT, gh = runGh, fingerprint = clipFingerprint, log = console.log }) {
  const options = parseArgs(argv);
  const manifestFile = path.join(root, MANIFEST);
  const manifest = readJson(manifestFile);
  manifest.clips ??= {};
  const blocks = findBlocks(root);

  if (options.check) {
    const stale = listStale(root, fingerprint);
    log(
      stale.length > 0
        ? `Out of date: ${stale.join(', ')}. Record, check the pictures, then publish.`
        : 'Videos are current.'
    );
    return stale.length > 0 ? 1 : 0;
  }

  const repository = /github\.com[/:]([^/]+\/[^/.]+)/.exec(
    readJson(path.join(root, 'package.json')).repository?.url ?? ''
  )?.[1];
  if (!repository) throw new Error('package.json has no GitHub repository address.');
  if (!Number.isInteger(manifest.storageIssue))
    throw new Error(`Set "storageIssue" in ${MANIFEST} to the number of the issue that holds the uploads.`);
  const saved = path.join(root, VIDEO_DIR, 'last-upload.json');
  const context = { root, gh, log, manifest, repository, saved };
  if (options.from) return finish(context, resume(saved, options.from), []);

  const { sources, unfilled } = choose(context, { options, fingerprint, blocks });
  const names = Object.keys(sources);
  if (options.dryRun) {
    log(names.length > 0 ? `Would upload ${names.join(', ')} to issue ${manifest.storageIssue} of ${repository}.` : 'Nothing to upload.');
    return 0;
  }
  if (names.length > 0) return finish(context, send(context, sources), unfilled);
  // A new block for a published clip needs its address, not a second upload.
  if (unfilled.length > 0) writeAll(root, manifest, unfilled);
  log(
    unfilled.length > 0
      ? `Added the published address of ${unfilled.join(', ')}.`
      : 'Videos are current. Nothing to upload. Add --force to upload again.'
  );
  return 0;
}

/** Reads the addresses of an uploaded comment and writes them down. */
function finish({ root, gh, log, manifest, repository }, upload, unfilled) {
  const id = /#issuecomment-(\d+)/.exec(upload.comment)?.[1];
  const body = gh(['api', `repos/${repository}/issues/comments/${id}`, '-q', '.body']);
  const urls = new Map(
    [...body.matchAll(/Clip `([\w-]+)`\s+(https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f-]+)/g)].map((m) => [
      m[1],
      m[2],
    ])
  );
  const names = Object.keys(upload.sources);
  const missing = names.filter((name) => !urls.has(name));
  if (missing.length > 0) {
    throw new Error(`No address for ${missing.join(', ')} in ${upload.comment}. The documents are unchanged. Publish again with --force.`);
  }
  for (const name of names) manifest.clips[name] = { url: urls.get(name), sources: upload.sources[name] };
  writeAll(root, manifest, [...names, ...unfilled]);
  log(`Published ${names.join(', ')}. Review "git diff", then commit.`);
  return 0;
}

/**
 * Puts each published address into its blocks, then saves the manifest.
 * Every text is ready on disk before the first file changes.
 */
function writeAll(root, manifest, names) {
  const writes = DOCS.filter((doc) => fs.existsSync(path.join(root, doc))).map((doc) => {
    let text = fs.readFileSync(path.join(root, doc), 'utf8');
    const gap = text.includes('\r\n') ? '\r\n\r\n' : '\n\n';
    // The address needs its own paragraph, or GitHub shows a link instead of a player.
    for (const name of names) text = text.replace(block(name), `$1${gap}${manifest.clips[name].url}${gap}$3`);
    return [path.join(root, doc), text];
  });
  writes.push([path.join(root, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`]);
  try {
    for (const [file, text] of writes) fs.writeFileSync(`${file}.tmp`, text);
    for (const [file] of writes) fs.renameSync(`${file}.tmp`, file);
  } finally {
    for (const [file] of writes) fs.rmSync(`${file}.tmp`, { force: true });
  }
}

/** Reads back an earlier upload, so a failed run finishes without a second upload. */
function resume(saved, comment) {
  const upload = fs.existsSync(saved) ? readJson(saved) : null;
  if (upload?.comment !== comment) throw new Error(`No saved upload for ${comment}. Publish again with --force.`);
  return upload;
}

/** Picks the clips to upload and runs every check that needs no network. */
function choose({ root, log, manifest, saved }, { options, fingerprint, blocks }) {
  const sources = {};
  const unfilled = [];
  for (const name of options.names.length > 0 ? options.names : blocks.keys()) {
    if (!blocks.has(name)) throw new Error(`No document has a <!-- video:${name} --> block.`);
    const current = fingerprint(name, root);
    if (current === null) {
      log(`Skipped ${name}: a sample diagram that it shows is deleted.`);
      continue;
    }
    const published = manifest.clips[name];
    if (published?.sources === current && !options.force) {
      if (!isShown(root, blocks.get(name), published.url)) unfilled.push(name);
      continue;
    }
    const file = path.join(root, VIDEO_DIR, `${name}.mp4`);
    const stamp = path.join(root, VIDEO_DIR, `${name}.json`);
    if (!fs.existsSync(file) || !fs.existsSync(stamp))
      throw new Error(`${name}: record it first with "npm run videos:record".`);
    if (readJson(stamp).sources !== current)
      throw new Error(`${name}: the recording is older than its sources. Record it again.`);
    if (fs.statSync(file).size > MAX_BYTES) throw new Error(`${name}: the file is larger than the 10 MB upload limit.`);
    sources[name] = current;
  }
  for (const file of [MANIFEST, ...[...Object.keys(sources), ...unfilled].flatMap((name) => blocks.get(name))]) {
    fs.accessSync(path.join(root, file), fs.constants.W_OK);
  }
  // An upload that never reached the documents must be finished, not repeated.
  const earlier = fs.existsSync(saved) ? readJson(saved) : null;
  const repeated = Object.keys(sources).filter(
    (name) => earlier?.sources[name] === sources[name] && manifest.clips[name]?.sources !== sources[name]
  );
  if (repeated.length > 0 && !options.force && !options.dryRun) {
    throw new Error(`${repeated.join(', ')} is uploaded already. Run "npm run videos:publish -- --from ${earlier.comment}".`);
  }
  return { sources, unfilled };
}

/** Uploads the chosen clips in one comment and saves its address. */
function send({ root, gh, log, manifest, repository, saved }, sources) {
  const names = Object.keys(sources);
  if (!gh(['issue', 'comment', '--help']).includes('--attach'))
    throw new Error('Update the GitHub CLI: "gh issue comment" has no --attach option.');

  const bodyFile = path.join(root, VIDEO_DIR, 'comment.md');
  fs.writeFileSync(bodyFile, `${names.map((name) => `Clip \`${name}\`\n\n![](./${name}.mp4)`).join('\n\n')}\n`);
  const attach = names.flatMap((name) => ['--attach', path.join(root, VIDEO_DIR, `${name}.mp4`)]);
  let output;
  let failure = null;
  try {
    output = gh([
      'issue',
      'comment',
      String(manifest.storageIssue),
      '-R',
      repository,
      '--body-file',
      bodyFile,
      ...attach,
    ]);
  } catch (err) {
    // `gh` posts the comment with the files that did upload, then fails.
    output = `${err.stdout ?? ''}`;
    failure = err;
  }
  // Only an address of the storage issue counts; a warning may name other comments.
  const issue = `https://github\\.com/${repository}/issues/${manifest.storageIssue}`;
  const comment = new RegExp(`${issue}#issuecomment-\\d+`).exec(output)?.[0];
  if (!comment) {
    const reason = `${failure?.stderr ?? output}`.trim();
    throw new Error(`The upload failed: ${reason}. Check issue ${manifest.storageIssue} before you try again.`);
  }
  // Print the address before saving it, so a full disk cannot hide the upload.
  log(`Uploaded to ${comment}. If the next step fails, run "npm run videos:publish -- --from ${comment}".`);
  fs.writeFileSync(saved, JSON.stringify({ comment, sources }));
  return { comment, sources };
}

if (isCommand(import.meta.url)) {
  try {
    process.exit(publish({ argv: process.argv.slice(2) }));
  } catch (err) {
    console.error(`Publish failed: ${err.message}`);
    process.exit(1);
  }
}
