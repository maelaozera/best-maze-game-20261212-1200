// Lumen Hollow — hand-in program.
//
// Copies game/ and screenshots/ from beside this file into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json describing them, using the kit's vendor/makefun-game.ts.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The caps the scorer applies: dossier text budget, at most 4 screenshots of
// 256 KiB each, and game/ sized to leave room beside them in /output.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

for (const part of ["game", "screenshots"]) {
  const from = join(rootDir, part);
  if (!existsSync(from)) {
    console.error("missing " + part + "/ beside main.ts");
    process.exit(1);
  }
  mkdirSync(join(outputDir, part), { recursive: true });
  cpSync(from, join(outputDir, part), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(
    "handed in game/ + screenshots/ and wrote dossier.json (" +
      dossier.length + " bytes) to " + outputDir
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error("dossier refused: " + err.message);
    process.exit(1);
  }
  throw err;
}
