// TIDE CURVE — The Saltworks Derby: the hand-in program (Node 22, stdlib
// only). It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's vendored library,
// so the judge reads the game and its screenshots. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it twice; both runs must write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: text_max_bytes shapes the dossier's bytes; the rest
// refuse an entry the scorer would refuse (too many or too big screenshots,
// too many game files, too many game bytes, a path over the limit).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(reportAllRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---- every refusal at once (buildDossier itself stops at the first) ----

function isDir(path) {
  try { return lstatSync(path).isDirectory(); } catch { return false; }
}

function readDir(path, shown, found) {
  try { return readdirSync(path, { withFileTypes: true }); }
  catch { found.push(`dossier: ${shown} cannot be read`); return []; }
}

function countTree(dir, root, caps, found) {
  const tree = join(dir, root);
  const maxEntries = caps[`${root}_max_files`] ?? Infinity;
  const maxBytes = caps[`${root}_max_bytes`] ?? Infinity;
  const maxPath = caps[`${root}_path_max_bytes`] ?? GAME_PATH_MAX_BYTES;
  if (!isDir(tree)) {
    found.push(`dossier: ${root}/ is missing or not a directory`);
    return;
  }
  let entries = 0;
  let totalBytes = 0;
  const longPaths = [];
  const largest = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    for (const e of readDir(rel === '' ? tree : join(tree, rel), `${root}/`, found)) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > maxPath) {
        longPaths.push(`dossier cap: ${root}/${path} is a path of ${Buffer.byteLength(path)} bytes (max ${maxPath})`);
      }
      entries += 1;
      const st = lstatSync(join(tree, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) { totalBytes += st.size; largest.push([path, st.size]); }
      else found.push(`dossier: ${root}/${path} is a symbolic link or special file`);
    }
  }
  found.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) found.push(`dossier cap: ... and ${longPaths.length - 5} more paths under ${root}/ over the limit`);
  if (entries > maxEntries) found.push(`dossier cap: ${root}/ has ${entries} files and directories (max ${maxEntries})`);
  if (totalBytes > maxBytes) {
    const big = largest.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, b]) => `${root}/${p} (${b} bytes)`);
    found.push(`dossier cap: ${root}/'s files come to ${totalBytes} bytes (max ${maxBytes}); the largest: ${big.join(', ')}`);
  }
  const index = largest.find(([p]) => p === 'index.html');
  if (!index) found.push(`dossier: ${root}/index.html is missing`);
  else if (index[1] > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${index[1]} bytes (max ${INDEX_HTML_MAX_BYTES})`);
}

function checkShots(dir, caps, found) {
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
    return;
  }
  const shots = readDir(shotsDir, 'screenshots/', found)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${maxShotBytes})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
  }
}

function reportAllRefusals(dir, caps, err) {
  const found = [];
  try { countTree(dir, 'game', caps, found); } catch { /* buildDossier's own words still follow */ }
  try { checkShots(dir, caps, found); } catch { /* same */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
