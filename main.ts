// When the Mountain Calls — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ (the static ASCII roguelike) and screenshots/
// (four real renders of the game) into /output, then writes /output/dossier.json
// with buildDossier from the vendored make.fun game library. Both runs of this
// program write identical bytes: the copy is a plain recursive copy and the
// dossier is deterministic over the same inputs.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps the gate holds this entry to: the source-text cap shapes the
// dossier's bytes; the rest refuse an entry the gate would refuse, so a local
// run fails here first, where the reason can be read.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    if (err.limit !== null) console.error(`main.ts: the cap that refused it: ${err.limit}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
