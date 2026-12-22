import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { STUDIO } from '../scripts/lib.mjs';
import { checkName, closeness, DOCS, score, slugify, verdict } from '../scripts/remake-lib.mjs';

const root = mkdtempSync(join(tmpdir(), 'remake-test-'));
after(() => rmSync(root, { recursive: true, force: true }));
const env = { ...process.env, STUDIO_REMAKES_DIR: join(root, 'remakes'), STUDIO_GAMES_DIR: join(root, 'games'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const remake = (...args) => spawnSync(process.execPath, [join(STUDIO, 'scripts/remake.mjs'), ...args], { env, encoding: 'utf8' });
const file = (slug, name) => join(root, 'remakes', slug, name);
const feature = (extra) => ({ id: 'a', category: 'c', statement: 's', basis: 'source', sources: ['S1'], target: 10, tolerance: 1, weight: 1, ...extra });

function fill(slug) {
  writeFileSync(file(slug, 'sources.json'), JSON.stringify([{ id: 'S1', title: 'Page', url: 'https://example.com', access: 'page', accessed: '2026-01-01', supports: 'règles' }]));
  writeFileSync(file(slug, 'spec.json'), JSON.stringify({ features: [feature()], unknowns: [] }));
  for (const doc of Object.keys(DOCS)) writeFileSync(file(slug, `reference/${doc}`), '# T\n\n| A | B | Preuve |\n|---|---|---|\n| x | y | [S1] |\n');
}

describe('score', () => {
  test('accord dans la tolérance, puis baisse jusqu’à zéro', () => {
    assert.equal(closeness(feature(), 11), 1);
    assert.equal(closeness(feature(), 12), 0.5);
    assert.equal(closeness(feature(), 13), 0);
    assert.equal(closeness(feature(), NaN), 0);
    assert.equal(closeness(feature({ target: true }), false), 0);
  });
  test('non mesuré compte zéro, une hypothèse ne prouve rien, 100 % est refusé sans preuve complète', () => {
    const spec = { features: [feature(), feature({ id: 'b' }), feature({ id: 'h', basis: 'hypothese' })], unknowns: [] };
    const r = score(spec, [{ id: 'a', value: 10 }, { id: 'h', value: 10 }]);
    assert.deepEqual([r.fidelity, r.coverage, r.hypotheses], [50, 66, 100]);
    assert.equal(score(spec, ['a', 'b', 'h'].map((id) => ({ id, value: 10 }))).fidelity, 99);
    assert.equal(score({ features: [feature({ basis: 'hypothese' })] }, [{ id: 'a', value: 10 }]).fidelity, 0);
  });
  test('garde la moins bonne mesure entre les écrans', () => {
    assert.equal(score({ features: [feature()] }, [{ id: 'a', value: 10, project: 'desktop' }, { id: 'a', value: 13, project: 'mobile' }]).fidelity, 0);
  });
  test('la boucle continue, s’arrête quand elle stagne ou quand tout est atteint', () => {
    const ok = Object.fromEntries(['dossier', 'originalite', 'verify', 'e2e'].map((c) => [c, { ok: true }]));
    const turns = (n) => Array.from({ length: n }, () => ({ fidelity: 40, openIssues: 0 }));
    assert.equal(verdict({ checks: ok, issues: [], iterations: turns(2) }, { fidelity: 40, coverage: 90 }).state, 'continuer');
    assert.equal(verdict({ checks: ok, issues: [], iterations: turns(4) }, { fidelity: 40, coverage: 90 }).state, 'bloqué');
    assert.equal(verdict({ checks: ok, issues: [], iterations: turns(1) }, { fidelity: 90, coverage: 90 }).state, 'atteint');
    assert.notEqual(verdict({ checks: {}, issues: [], iterations: [] }, { fidelity: 90, coverage: 90 }).state, 'atteint');
  });
});

test('noms : accepte les titres réels, refuse le reste', () => {
  assert.equal(slugify('Élan & Vent 2 !'), 'elan-vent-2');
  for (const name of ['Bike Race', 'A Weird Game About Sausage', 'BOMBANANA', "L'île 2"]) assert.equal(checkName(name), name);
  for (const name of ['', '../x', '--help', 'a\nb', '$(id)', '<b>', 'x'.repeat(61), '2048', undefined]) assert.throws(() => checkName(name));
});

test('parcours : départ, preuves exigées, titre original exigé, création', () => {
  assert.match(remake('start', 'Jeu Test').stdout, /Projet créé : jeu-test/);
  assert.match(remake('start', 'Jeu Test').stdout, /existant/);
  for (const doc of Object.keys(DOCS)) assert.ok(existsSync(file('jeu-test', `reference/${doc}`)), doc);
  assert.match(remake('check', 'jeu-test').stderr, /aucune source/);
  assert.equal(remake('create', 'jeu-test', '-t', 'phaser-2d', '--title', 'Autre').status, 1, 'dossier vide refusé');

  fill('jeu-test');
  assert.equal(remake('check', 'jeu-test').status, 0);
  assert.match(readFileSync(file('jeu-test', 'reference/source-evidence.md'), 'utf8'), /example\.com/);
  assert.ok(existsSync(file('jeu-test', 'reference/uncertainty-report.md')));
  const doc = file('jeu-test', 'reference/ui-analysis.md');
  const good = readFileSync(doc, 'utf8');
  writeFileSync(doc, good.replace('[S1]', 'vu en vidéo'));
  assert.match(remake('check', 'jeu-test').stderr, /ui-analysis\.md:5 : preuve absente/);
  writeFileSync(doc, good.replace('[S1]', '[S9]'));
  assert.match(remake('check', 'jeu-test').stderr, /source S9 inconnue/);
  writeFileSync(doc, good);

  assert.match(remake('create', 'jeu-test', '-t', 'phaser-2d', '--title', 'Super Jeu Test').stderr, /titre original|en choisir un original/);
  const made = remake('create', 'jeu-test', '-t', 'phaser-2d', '--title', 'Vallée Claire');
  assert.equal(made.status, 0, made.stderr);
  assert.ok(existsSync(join(root, 'games/vallee-claire/package.json')));
  assert.match(remake('phase', 'jeu-test', 'livraison', 'fait').stderr, /refusée/);
  assert.equal(remake('phase', 'jeu-test', 'analyse', 'fait').status, 0);
  assert.match(remake('status', 'jeu-test').stdout, /analyse : fait[\s\S]*Phase suivante : specification/);
  assert.equal(remake('status', '../x').status, 1);
});

test('tableau de bord : données, lancement, refus des autres sites', async (t) => {
  // Faux « claude » : note ses arguments, écrit un message et se termine.
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'claude'), `#!${process.execPath}
if (process.argv[2] === '--version') process.exit(0);
require('fs').writeFileSync(${JSON.stringify(join(root, 'args.json'))}, JSON.stringify(process.argv.slice(2)));
console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'Recherche en cours' }] } }));
`);
  chmodSync(join(bin, 'claude'), 0o755);
  const port = 43710;
  const server = spawn(process.execPath, [join(STUDIO, 'scripts/dashboard.mjs'), '--port', String(port)], { env: { ...env, PATH: `${bin}:${process.env.PATH}` } });
  t.after(() => server.kill());
  await new Promise((ready, fail) => { server.stdout.once('data', ready); server.once('close', () => fail(new Error('serveur arrêté'))); });
  const call = (path, { method = 'GET', headers = {}, body, at = port } = {}) => new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: at, path, method, headers }, (res) => { let text = ''; res.on('data', (d) => (text += d)); res.on('end', () => resolve({ status: res.statusCode, text })); });
    req.on('error', reject);
    req.end(body);
  });
  const post = (name, origin) => call('/api/remakes', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
  const own = `http://127.0.0.1:${port}`;

  assert.match((await call('/')).text, /LANCER UN REMAKE/);
  assert.equal((await call('/', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await post('Jeu Neuf', 'https://evil.example')).status, 403);
  assert.equal((await post('Jeu Neuf', `http://127.0.0.1:${port + 1}`)).status, 403, 'un aperçu de jeu ne lance rien');
  assert.equal((await post('--help', own)).status, 400);
  assert.equal((await call('/..%2fpackage.json')).status, 404);
  assert.equal((await call('/vallee-claire/..%2f..%2fpackage.json', { at: port + 1 })).status, 404);

  assert.equal((await post('Jeu Neuf', own)).status, 201);
  for (let i = 0; i < 100 && !existsSync(join(root, 'args.json')); i += 1) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'args.json'), 'utf8')).slice(0, 2), ['-p', '/remake Jeu Neuf']);
  const data = JSON.parse((await call('/data.json')).text);
  assert.equal(data.projects[0].slug, 'jeu-neuf');
  assert.deepEqual(data.projects[0].activity, ['Recherche en cours']);

  const site = join(root, 'site');
  execFileSync(process.execPath, [join(STUDIO, 'scripts/dashboard.mjs'), '--static', site], { env });
  assert.equal(JSON.parse(readFileSync(join(site, 'data.json'), 'utf8')).mode, 'static');
});
