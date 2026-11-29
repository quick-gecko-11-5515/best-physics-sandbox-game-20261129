// TUMBLEWORKS V2 — Deterministic make.fun hand-in packager (Node 22 stdlib only)

import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function mirrorTreeSorted(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  );

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fromPath = join(srcDir, entry.name);
    const toPath = join(dstDir, entry.name);
    const st = lstatSync(fromPath);
    if (st.isSymbolicLink()) {
      throw new Error(`Refusing symbolic link inside bundle: ${fromPath}`);
    }
    if (st.isDirectory()) {
      mirrorTreeSorted(fromPath, toPath);
    } else if (st.isFile()) {
      copyFileSync(fromPath, toPath);
    }
  }
}

function packageEntry(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const dstGame = join(OUTPUT_DIR, 'game');
  const dstShots = join(OUTPUT_DIR, 'screenshots');
  const dstDossier = join(OUTPUT_DIR, 'dossier.json');

  rmSync(dstGame, { recursive: true, force: true });
  rmSync(dstShots, { recursive: true, force: true });
  rmSync(dstDossier, { force: true });

  mirrorTreeSorted(join(REPO_ROOT, 'game'), dstGame);
  mirrorTreeSorted(join(REPO_ROOT, 'screenshots'), dstShots);

  const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(dstDossier, dossierBytes);
}

packageEntry();
