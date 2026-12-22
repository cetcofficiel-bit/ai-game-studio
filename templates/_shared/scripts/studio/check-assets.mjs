#!/usr/bin/env node
// Vérifie que chaque ressource livrée a une origine et une licence déclarées.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const MANIFEST = 'assets.manifest.json';
const FOLDERS = ['public', 'src/assets'];
const ALLOWED = new Set([
  'original',
  'CC0-1.0',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'OFL-1.1',
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'ISC',
]);
const NEEDS_CREDIT = /^(CC-BY|OFL|MIT|Apache|BSD|ISC)/;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const errors = [];
let manifest = { assets: [] };
try {
  manifest = JSON.parse(readFileSync(join(ROOT, MANIFEST), 'utf8'));
} catch (e) {
  errors.push(`${MANIFEST} illisible : ${e.message}`);
}
const entries = Array.isArray(manifest.assets) ? manifest.assets : [];
const declared = new Set(entries.map((a) => a.path));
const files = FOLDERS.filter((f) => existsSync(join(ROOT, f)))
  .flatMap((f) => walk(join(ROOT, f)))
  .map((f) => relative(ROOT, f).split(sep).join('/'))
  .filter((f) => !f.endsWith('.gitkeep'));

for (const file of files) if (!declared.has(file)) errors.push(`${file} : absent de ${MANIFEST}`);
for (const asset of entries) {
  const where = asset.path ?? '(sans chemin)';
  if (!asset.path || !existsSync(join(ROOT, asset.path))) errors.push(`${where} : fichier introuvable`);
  if (!ALLOWED.has(asset.license)) errors.push(`${where} : licence « ${asset.license} » non autorisée`);
  if (!asset.author) errors.push(`${where} : auteur manquant`);
  if (asset.license !== 'original' && !/^https?:\/\//.test(asset.source ?? ''))
    errors.push(`${where} : adresse de la source manquante`);
  if (NEEDS_CREDIT.test(asset.license ?? '') && !asset.credit)
    errors.push(`${where} : texte de crédit manquant (exigé par ${asset.license})`);
}

if (errors.length > 0) {
  console.error(`Ressources : ${errors.length} problème(s)\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Ressources : ${files.length} fichier(s), tous déclarés.`);
