// Entry hand-in script for TUMBLEWORKS (Node 22, standard library only).
// Deterministically copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and emits dossier.json via the kit's buildDossier helper.

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function copyTreeSorted(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const names = readdirSync(srcDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  for (const name of names) {
    if (name.startsWith('.')) continue;
    const srcPath = join(srcDir, name);
    const dstPath = join(dstDir, name);
    const stat = lstatSync(srcPath);

    if (stat.isDirectory()) {
      copyTreeSorted(srcPath, dstPath);
    } else if (stat.isFile()) {
      copyFileSync(srcPath, dstPath);
    }
  }
}

function stageDeliverables(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const outGame = join(OUTPUT_DIR, 'game');
  const outShots = join(OUTPUT_DIR, 'screenshots');
  const outDossier = join(OUTPUT_DIR, 'dossier.json');

  if (existsSync(outGame)) rmSync(outGame, { recursive: true, force: true });
  if (existsSync(outShots)) rmSync(outShots, { recursive: true, force: true });
  if (existsSync(outDossier)) rmSync(outDossier, { force: true });

  copyTreeSorted(join(ROOT_DIR, 'game'), outGame);
  copyTreeSorted(join(ROOT_DIR, 'screenshots'), outShots);

  const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(outDossier, dossierBytes);
}

stageDeliverables();
