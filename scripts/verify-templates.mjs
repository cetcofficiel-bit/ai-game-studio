#!/usr/bin/env node
// Génère un jeu depuis chaque modèle et y exécute toutes les vérifications.
//   npm run verify:templates -- [modèle…] [--no-e2e] [--keep]
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { STUDIO, TEMPLATES } from './lib.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    'no-e2e': { type: 'boolean', default: false },
    keep: { type: 'boolean', default: false },
    'update-lock': { type: 'boolean', default: false },
  },
});
const wanted = positionals.length ? positionals : TEMPLATES;
for (const t of wanted) if (!TEMPLATES.includes(t)) throw new Error(`Modèle inconnu : ${t}`);
const root = mkdtempSync(join(tmpdir(), 'studio-verify-'));

const run = (cwd, command, args, env = {}) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => resolve({ ok: code === 0, output }));
  });

async function check(template, index) {
  const game = join(root, template);
  const steps = [
    [
      'création',
      process.execPath,
      [join(STUDIO, 'scripts/create-game.mjs'), `essai-${template}`, '-t', template, '-o', game, '--no-git'],
    ],
    ['installation', 'npm', [values['update-lock'] ? 'install' : 'ci', '--no-audit', '--no-fund']],
    ['verify', 'npm', ['run', 'verify']],
    ...(values['no-e2e'] ? [] : [['e2e', 'npm', ['run', 'test:e2e'], { E2E_PORT: String(4180 + index) }]]),
  ];
  for (const [name, command, args, env] of steps) {
    const start = Date.now();
    const { ok, output } = await run(name === 'création' ? STUDIO : game, command, args, env);
    console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${template} : ${name} (${((Date.now() - start) / 1000).toFixed(0)} s)`);
    if (!ok) {
      console.log(output.split('\n').slice(-80).join('\n'));
      return false;
    }
    if (name === 'installation' && values['update-lock']) {
      const lock = readFileSync(join(game, 'package-lock.json'), 'utf8');
      const target = join(STUDIO, 'templates', template, 'package-lock.json');
      writeFileSync(target, lock.replaceAll(`"essai-${template}"`, '"__GAME_SLUG__"'));
    }
  }
  return true;
}

// Installation et compilation en parallèle par paires : au-delà, le rendu logiciel fausse les tests.
const queue = wanted.map((t, i) => [t, i]);
const results = [];
await Promise.all(
  Array.from({ length: Number(process.env.STUDIO_JOBS ?? 2) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results.push(await check(...next));
  }),
);
if (values.keep) console.log(`Jeux conservés dans ${root}`);
else rmSync(root, { recursive: true, force: true });
process.exit(results.every(Boolean) ? 0 : 1);
