// Pocket Cup Soccer — the entrypoint for the make.fun bounty
// best-soccer-game-20261207-1600 (Node 22, standard library only).
//
// What it does: it takes this repository's game/ folder (the playable game,
// plain static files) and its screenshots/ folder, copies both into the
// output directory, and writes output/dossier.json with the make.fun library
// (vendor/makefun-game.ts, shipped unchanged from the kit). The dossier is
// the summary the judge reads: the game's files, the screenshots, and the
// source text.
//
// Run it locally like this:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output; with no
// variable set, the program writes to /output, where the grader expects it.
// Both runs must write the same bytes, and they do: the copy is a plain
// recursive copy and the dossier is built deterministically from the files.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer itself applies: the dossier text cap, the screenshot
// count and size, and game/'s file count, total bytes and path length. The
// program refuses exactly where the scorer would, so a local run that exits
// 0 is one the gate accepts on these rows.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Pocket Cup Soccer handed in: game/ + ${dossier.length}-byte dossier.json in ${outDir}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
