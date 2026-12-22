#!/usr/bin/env node
// Met à jour dans un jeu les fichiers venus de l'atelier, sans écraser une modification locale.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { hash, managedFiles, STUDIO, VERSION } from './lib.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean', default: false }, force: { type: 'boolean', default: false } },
});
const game = positionals[0] && resolve(positionals[0]);
if (!game || game === STUDIO || !existsSync(join(game, '.studio.json'))) {
  console.error(
    'Usage : npm run sync-game -- <dossier-du-jeu> [--dry-run] [--force]\nLe dossier doit contenir .studio.json.',
  );
  process.exit(1);
}
const manifestPath = join(game, '.studio.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const sources = managedFiles();
const report = { ajouté: [], 'mis à jour': [], retiré: [], 'conservé (modifié dans le jeu)': [] };
const files = {};
const write = !values['dry-run'];

for (const [file, source] of Object.entries(sources)) {
  const target = join(game, file);
  const known = manifest.files[file];
  const next = hash(source);
  const current = existsSync(target) ? hash(target) : null;
  if (current === next) {
    files[file] = next;
    continue;
  }
  // Fichier modifié, supprimé volontairement, ou déjà présent sans venir de l'atelier.
  const local = known ? current !== known : current !== null;
  if (local && !values.force) {
    report['conservé (modifié dans le jeu)'].push(file);
    if (known) files[file] = known;
    continue;
  }
  report[current === null ? 'ajouté' : 'mis à jour'].push(file);
  files[file] = next;
  if (write) {
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
  }
}
for (const [file, known] of Object.entries(manifest.files)) {
  if (file in sources) continue;
  const target = join(game, file);
  if (!existsSync(target)) continue;
  if (hash(target) === known || values.force) {
    report.retiré.push(file);
    if (write) rmSync(target);
  } else report['conservé (modifié dans le jeu)'].push(file);
}
if (write) {
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(manifestPath, `${JSON.stringify({ ...manifest, studioVersion: VERSION, files: sorted }, null, 2)}\n`);
}
console.log(`${write ? 'Synchronisation' : 'Simulation'} : ${manifest.studioVersion} → ${VERSION}`);
for (const [label, list] of Object.entries(report))
  if (list.length) console.log(`\n${label} :\n  ${list.join('\n  ')}`);
if (Object.values(report).every((l) => l.length === 0)) console.log('Déjà à jour.');
