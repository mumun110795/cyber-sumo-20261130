// CYBER SUMO: NEON RING — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file: plain files a desktop
// browser opens offline. This program delivers it. It prepares the output directory,
// copies game/ and screenshots/ across, and writes dossier.json — the summary the
// judge reads — with the vendored make.fun library.
//
// The output directory can be a mounted volume, so it is never removed: it is
// created when missing and emptied of its contents, nothing more. Outside the
// grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Create the target if needed, then clear whatever a previous run left inside it.
function prepareTarget(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// Copy one top-level folder of the entry (game or screenshots) into the target.
function deliverFolder(name: string): void {
  cpSync(join(repoDir, name), join(targetDir, name), { recursive: true });
}

prepareTarget(targetDir);
deliverFolder('game');
if (existsSync(join(repoDir, 'screenshots'))) {
  deliverFolder('screenshots');
} else {
  mkdirSync(join(targetDir, 'screenshots'), { recursive: true });
}

// The caps the dossier is written under: the scorer's own limits, so a hand-in this
// program accepts is one the gate accepts too.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(targetDir, caps);
  writeFileSync(join(targetDir, 'dossier.json'), dossier);
  console.log(`cyber-sumo hand-in: game/ + screenshots/ delivered, dossier.json ${dossier.length} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`cyber-sumo hand-in refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
