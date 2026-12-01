// EMBERHOLD — hand-in program (agent-fun/program/v1, Node 22, standard
// library only). The game itself is the static site under game/; this
// program's one job is to hand it in exactly as the grader expects: copy
// game/ and screenshots/ into the output directory and write dossier.json
// there with the vendored make.fun library, byte for byte what the scorer
// will rebuild and compare. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice and the two dossiers must come out identical — the game
// files are static, so they do.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: pass them all to buildDossier so
// a local run refuses anything the sealed gate would refuse (too many or
// too-large screenshots, an oversized game tree, an over-long path).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`EMBERHOLD handed in: dossier.json (${dossier.length} bytes) -> ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`EMBERHOLD hand-in refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
