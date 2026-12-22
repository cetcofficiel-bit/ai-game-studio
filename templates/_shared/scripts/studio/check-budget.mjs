#!/usr/bin/env node
// Vérifie le poids du build de production et l'absence du pont de test.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const { studio } = JSON.parse(readFileSync('package.json', 'utf8'));
const budget = studio?.budget;
if (!budget) {
  console.error('package.json : « studio.budget » manquant.');
  process.exit(1);
}
if (!existsSync('dist')) {
  console.error('dist/ absent : lancer « npm run build » d’abord.');
  process.exit(1);
}
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const files = walk('dist');
const code = files.filter((f) => /\.(js|mjs|wasm)$/.test(f));
const codeKb = code.reduce((sum, f) => sum + gzipSync(readFileSync(f)).length, 0) / 1024;
const totalMb = files.filter((f) => !f.endsWith('.map')).reduce((sum, f) => sum + statSync(f).size, 0) / 1048576;

const errors = [];
if (codeKb > budget.codeGzipKb) errors.push(`code compressé : ${codeKb.toFixed(0)} Ko > ${budget.codeGzipKb} Ko`);
if (totalMb > budget.totalMb) errors.push(`total : ${totalMb.toFixed(2)} Mo > ${budget.totalMb} Mo`);
for (const f of code)
  if (readFileSync(f, 'utf8').includes('__GAME__')) errors.push(`${f} : pont de test présent en production`);

console.log(
  `Budget : code ${codeKb.toFixed(0)}/${budget.codeGzipKb} Ko gzip, total ${totalMb.toFixed(2)}/${budget.totalMb} Mo.`,
);
if (errors.length > 0) {
  console.error(`- ${errors.join('\n- ')}`);
  process.exit(1);
}
