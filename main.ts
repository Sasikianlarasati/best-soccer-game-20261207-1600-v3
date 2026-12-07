// Stadium Strikers — the hand-in program (Node 22, standard library only).
//
// It does two things. First it proves the game works: it imports the same
// match engine the browser runs (game/src/world.js) and the same team brains
// (game/src/ai.js), then plays a whole two-minute match with both sides on
// autopilot and refuses to continue unless the match reaches full time with
// no stuck ball. Then it hands the entry in: it copies game/ and
// screenshots/ beside this file to /output and writes /output/dossier.json
// with the vendored make.fun library, exactly as the kit's starter does.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
import { createMatch, stepMatch } from './game/src/world.js';
import { planBoth } from './game/src/ai.js';

// ---- the headless check: one full autopilot match, no stuck ball --------

const match = createMatch(20261207);
const maxTicks = 60 * 60 * 5; // five minutes of ticks is far more than a match needs
let ticks = 0;
while (match.phase !== 'fulltime' && ticks < maxTicks) {
  stepMatch(match, planBoth(match), 1 / 60);
  ticks++;
}
const sim = {
  score: `${match.score[0]}-${match.score[1]}`,
  scorers: match.scorers.map((s) => `#${s.number} ${s.name} (${s.minute}')`),
  shots: match.stats.shots,
  passes: match.stats.passes,
  tackles: match.stats.tackles,
  saves: match.stats.saves,
  stuckEvents: match.stuckEvents,
  ticks,
  phase: match.phase,
};
console.log(`headless sim: full match ${sim.score} in ${sim.ticks} ticks (${sim.shots} shots, ${sim.passes} passes, ${sim.tackles} tackles, ${sim.saves} saves, ${sim.stuckEvents} stuck-ball recoveries)`);
if (sim.scorers.length > 0) console.log(`headless sim scorers: ${sim.scorers.join(', ')}`);
if (match.phase !== 'fulltime') {
  console.error(`headless sim: match never reached full time (phase ${match.phase} after ${ticks} ticks)`);
  process.exit(1);
}
if (match.stuckEvents > 0) {
  console.error(`headless sim: ball got stuck ${match.stuckEvents} time(s) — fix the chase before handing in`);
  process.exit(1);
}

// ---- the hand-in: copy the game and its screenshots, write the dossier --

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest make
// this program refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
console.log(`hand-in written to ${out}`);
