// Embervale — a survival game entry (Node 22, standard library only).
// The game itself lives in this directory's game/ folder: plain static
// files a desktop browser loads offline (game/index.html plus its ES
// modules, no library and no network request). This program hands it in:
// it copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library. Keep 3 or 4 PNG or JPEG screenshots in
// screenshots/ (the first by name is the cover) and run it.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080
// in a desktop browser. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files, in all, or a path under game/ over 1000 bytes: game/
// counts beside /output's own 1000-entry cap, its screenshots/ and
// dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output
  // from you, so a local run (above) is where you read this before you
  // submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// Embervale handoff summary: what this run copied into /output, so a local
// run shows at a glance that the game, its screenshots and the dossier all
// landed before the entry is submitted.
if (process.exitCode !== 1) {
  const shotNames = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
    : [];
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true })
    .filter((n) => statSync(join(out, 'game', String(n))).isFile());
  console.log(
    `Embervale: game/ + ${shotNames.length} screenshot(s) copied to ${out}; dossier.json written.`,
  );
  console.log(`  game files: ${gameFiles.length}; screenshots: ${shotNames.join(', ') || '(none)'}`);
  console.log(`  dossier bytes: ${statSync(join(out, 'dossier.json')).size} (max ${DOSSIER_MAX_BYTES})`);
}

function refusalReport(outDir: string, gameDir: string, caps: DossierCaps, err: DossierError): string {
  const lines = [`dossier refused: ${err.message}`];
  lines.push(`  caps: ${DOSSIER_MAX_IMAGES} images max, ${caps.screenshots.max_bytes} bytes each; game ${caps.game_max_files} files / ${caps.game_max_bytes} bytes; path ${GAME_PATH_MAX_BYTES} bytes; index.html ${INDEX_HTML_MAX_BYTES} bytes`);
  try {
    const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'));
    for (const name of shots) {
      const size = statSync(join(outDir, 'screenshots', name)).size;
      if (size > caps.screenshots.max_bytes) lines.push(`  over: screenshots/${name} ${size} bytes > ${caps.screenshots.max_bytes}`);
    }
    if (shots.length > caps.screenshots.max) lines.push(`  over: ${shots.length} screenshots > ${caps.screenshots.max}`);
  } catch { /* screenshots dir may not exist yet */ }
  return lines.join('\n');
}
