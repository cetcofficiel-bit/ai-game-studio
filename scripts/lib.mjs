import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STUDIO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const VERSION = JSON.parse(readFileSync(join(STUDIO, 'package.json'), 'utf8')).version;

const IGNORED = new Set([
  'node_modules',
  'dist',
  'dist-e2e',
  'playwright-report',
  'test-results',
  '.git',
  '.leases',
  'settings.local.json',
]);

export function listFiles(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (IGNORED.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path, base) : [relative(base, path).split(sep).join('/')];
  });
}

export const TEMPLATES = readdirSync(join(STUDIO, 'templates')).filter((n) => n !== '_shared' && !n.startsWith('.'));

export const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

/** Fichiers gérés par l'atelier dans chaque jeu : { chemin dans le jeu: source dans l'atelier }. */
export function managedFiles() {
  const out = {};
  for (const f of listFiles(join(STUDIO, '.claude'))) out[`.claude/${f}`] = join(STUDIO, '.claude', f);
  const shared = join(STUDIO, 'templates/_shared');
  for (const folder of ['src/studio', 'scripts/studio', 'tests/unit/studio'])
    for (const f of listFiles(join(shared, folder))) out[`${folder}/${f}`] = join(shared, folder, f);
  for (const f of ['playwright.studio.ts', 'tests/e2e/studio-fixtures.ts', 'tests/e2e/studio-smoke.spec.ts'])
    out[f] = join(shared, f);
  return out;
}

export function copyTree(from, to) {
  cpSync(from, to, { recursive: true, filter: (src) => src === from || !IGNORED.has(src.split(sep).at(-1)) });
}

export function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) return null;
  const data = {};
  let list = null;
  for (const line of match[1].split('\n')) {
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (item && list) list.push(item[1].trim().replace(/^["']|["']$/g, ''));
    else {
      const pair = /^([\w-]+):\s*(.*)$/.exec(line);
      if (!pair) return null;
      if (pair[2] === '') data[pair[1]] = list = [];
      else {
        data[pair[1]] = pair[2].replace(/^["']|["']$/g, '');
        list = null;
      }
    }
  }
  return { data, body: match[2] };
}
