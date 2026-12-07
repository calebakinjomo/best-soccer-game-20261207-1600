// SUNDAY LEAGUE STRIKERS — the hand-in program (Node 22, standard library only).
//
// What it does, in order:
//   1. Pre-flight: refuse to run unless the game is really here — game/index.html
//      must exist and be a file, and screenshots/ must hold 3 or 4 images.
//      A hand-in that silently copies an empty folder would pass every check
//      until the judge opened it; this fails loud and early instead.
//   2. Copy game/ and screenshots/ from beside this file to the output
//      directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it).
//   3. Write /output/dossier.json with buildDossier from the vendored
//      make.fun library, under the scorer's caps, and print how many bytes
//      the dossier came to.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice: the two runs must write byte-identical output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: the dossier text is capped at
// 160 KiB, screenshots at 4 files of 256 KiB, game/ at 993 entries and
// 48 MiB, and no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

/** Check the entry is really here before copying anything. */
function preflight(): { shots: string[] } {
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index)) fail(`game/index.html is missing — nothing to hand in from ${here}`);
  if (!lstatSync(index).isFile()) fail('game/index.html is not a regular file');
  if (statSync(index).size > 1024 * 1024) fail('game/index.html is over the 1 MiB cap');

  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    fail('screenshots/ is missing — the entry needs 3 or 4 screenshots of the game');
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    fail(`screenshots/ holds ${shots.length} image(s), not 3 or 4: ${shots.join(', ') || '(none)'}`);
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > 262144) fail(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
  }
  return { shots };
}

const { shots } = preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

let dossier: Uint8Array;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  if (err instanceof DossierError) {
    fail(`buildDossier refused the entry: ${err.message}`);
  }
  throw err;
}
writeFileSync(join(out, 'dossier.json'), dossier);

console.log(
  `main.ts: handed in Sunday League Strikers — game/ + ${shots.length} screenshot(s) (${shots.join(', ')}) + dossier.json (${dossier.byteLength.toLocaleString('en-US')} bytes)`,
);
