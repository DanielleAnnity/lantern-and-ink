// Lantern & Ink's hand-in (Node 22, standard library only). The game is the static site in game/
// (index.html and its ES modules: no library, no build step, no network request). This program
// copies game/ and the screenshots to the output folder and writes dossier.json, the summary the
// judge reads, with make.fun's own library, vendor/makefun-game.ts, kept exactly as the kit gave it.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It reads nothing but this repository and writes the same bytes every run.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: four screenshots of at most 256 KiB, game/ within 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Only image files go to screenshots/: notes or dot-files beside them stay behind. */
function copyScreenshots(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from)
    .filter((name) => /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.') && statSync(join(from, name)).isFile())
    .sort();
  for (const name of names) cpSync(join(from, name), join(to, name));
  return names.length;
}

mkdirSync(out, { recursive: true });
cpSync(join(repo, 'game'), join(out, 'game'), { recursive: true });
const shots = existsSync(join(repo, 'screenshots')) ? copyScreenshots(join(repo, 'screenshots'), join(out, 'screenshots')) : 0;
if (shots < 3 || shots > 4) {
  console.error(`main.ts: screenshots/ holds ${shots} images; the gate takes 3 or 4 (run node tools/capture-shots.ts)`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
