#!/usr/bin/env node
// Tableau de bord des remakes.
//   npm run studio                      serveur local ; le bouton lance Claude Code sur cet ordinateur
//   npm run studio -- --static site     site statique ; le bouton ouvre Claude Code Web
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, createReadStream, existsSync, mkdirSync, openSync, closeSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { STUDIO } from './lib.mjs';
import { DOCS, GAMES, gameDir, GENERATED, list, load, PHASES, score, start, verdict } from './remake-lib.mjs';

const { values } = parseArgs({ options: { static: { type: 'string' }, port: { type: 'string', default: '4300' } } });
const PORT = Number(values.port);
const UI = join(STUDIO, 'dashboard');
const MAX_RUNS = 3;
const runs = new Map();

function repository() {
  try {
    const url = execFileSync('git', ['-C', STUDIO, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(url)?.[1] ?? null;
  } catch {
    return null;
  }
}
const REPO = process.env.GITHUB_REPOSITORY ?? repository();
const hasClaude = () => spawnSync('claude', ['--version'], { stdio: 'ignore' }).status === 0;

/** Derniers messages de Claude pour ce projet. */
function activity(dir) {
  const path = join(dir, '.run/log.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').slice(-400).flatMap((line) => {
    try {
      const event = JSON.parse(line);
      if (event.type === 'assistant') return event.message.content.filter((c) => c.type === 'text').map((c) => c.text);
      if (event.type === 'result' && event.is_error) return [`Arrêt : ${event.result ?? event.subtype}`];
      return [];
    } catch {
      return [];
    }
  }).slice(-8);
}

function describe({ dir, project, sources, spec, measurements }, preview) {
  const result = score(spec, measurements);
  const text = (file) => (existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : '');
  const shots = existsSync(join(dir, 'captures')) ? readdirSync(join(dir, 'captures')).filter((f) => f.endsWith('.png')).sort() : [];
  return {
    ...project, sources: sources.length, result, decision: verdict(project, result),
    docs: [...Object.keys(DOCS), ...GENERATED].map((file) => ({ file, text: text(`reference/${file}`) })),
    report: text('fidelity-report.md'),
    captures: shots.map((f) => `captures/${project.slug}/${f}`),
    preview, running: runs.has(project.slug), activity: values.static ? [] : activity(dir),
  };
}

const state = (mode, previewOf) => ({ mode, repo: REPO, canLaunch: mode === 'local' && hasClaude(), phases: PHASES, projects: list().map((d) => describe(d, previewOf(d.project))) });

// Site statique ----------------------------------------------------------------
if (values.static) {
  const out = resolve(values.static);
  mkdirSync(out, { recursive: true });
  cpSync(UI, out, { recursive: true });
  for (const { dir, project } of list()) if (existsSync(join(dir, 'captures'))) cpSync(join(dir, 'captures'), join(out, 'captures', project.slug), { recursive: true });
  const data = state('static', (p) => (p.game && existsSync(join(out, 'preview', p.game.slug, 'index.html')) ? `preview/${p.game.slug}/` : null));
  writeFileSync(join(out, 'data.json'), JSON.stringify(data));
  console.log(`Site écrit dans ${out} : ${data.projects.length} projet(s).`);
  process.exit(0);
}

// Serveur local ----------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
const reply = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

function serveFile(res, root, path) {
  let file = resolve(root, `.${sep}${path}`);
  const outside = relative(root, file);
  if (outside.startsWith('..') || !existsSync(file)) return reply(res, 404, { error: 'Introuvable' });
  if (statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return reply(res, 404, { error: 'Introuvable' });
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  createReadStream(file).pipe(res);
}

function launch(slug) {
  if (runs.has(slug)) throw new Error('Ce projet est déjà en cours.');
  if (runs.size >= MAX_RUNS) throw new Error(`${MAX_RUNS} remakes tournent déjà. Attendre la fin de l’un d’eux.`);
  const { dir, project } = load(slug);
  mkdirSync(join(dir, '.run'), { recursive: true });
  mkdirSync(GAMES, { recursive: true });
  const log = openSync(join(dir, '.run/log.jsonl'), 'w');
  const child = spawn('claude', [
    '-p', `/remake ${project.reference}`, '--output-format', 'stream-json', '--verbose',
    '--permission-mode', 'acceptEdits', '--add-dir', GAMES,
    '--allowedTools', 'Agent,Skill,WebSearch,WebFetch,Bash(npm *),Bash(npx playwright *),Bash(npx vitest *),Bash(git *),Bash(cd *),Bash(ls *)',
  ], { cwd: STUDIO, stdio: ['ignore', log, log] });
  closeSync(log);
  runs.set(slug, child);
  child.on('error', () => runs.delete(slug));
  child.on('close', () => runs.delete(slug));
}

const body = (req) => new Promise((ok, fail) => {
  let text = '';
  req.on('data', (d) => { text += d; if (text.length > 4096) { fail(new Error('Demande trop longue')); req.destroy(); } });
  req.on('end', () => { try { ok(JSON.parse(text)); } catch { fail(new Error('JSON attendu')); } });
});

const hosts = (port) => [`localhost:${port}`, `127.0.0.1:${port}`];
const server = createServer(async (req, res) => {
  // Refuse un autre site ouvert dans le navigateur, y compris l'aperçu d'un jeu.
  if (!hosts(PORT).includes(req.headers.host)) return reply(res, 403, { error: 'Hôte refusé' });
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'POST') {
      if (!hosts(PORT).some((h) => req.headers.origin === `http://${h}`) || req.headers['content-type'] !== 'application/json') return reply(res, 403, { error: 'Origine refusée' });
      const data = await body(req);
      if (pathname === '/api/remakes') {
        const { slug } = start(data.name);
        launch(slug);
        return reply(res, 201, { slug });
      }
      if (pathname === '/api/stop') {
        runs.get(data.slug)?.kill('SIGTERM');
        return reply(res, 200, {});
      }
      return reply(res, 404, { error: 'Introuvable' });
    }
    if (pathname === '/data.json') return reply(res, 200, state('local', (p) => (p.game && existsSync(join(gameDir(p), 'dist/index.html')) ? `http://127.0.0.1:${PORT + 1}/${p.game.slug}/` : null)));
    const shot = /^\/captures\/([a-z0-9-]+)\/([\w.-]+\.png)$/.exec(pathname);
    if (shot) return serveFile(res, join(load(shot[1]).dir, 'captures'), shot[2]);
    return serveFile(res, UI, decodeURIComponent(pathname));
  } catch (e) {
    return reply(res, 400, { error: e.message });
  }
});

// Les jeux ont leur propre port, donc une origine différente : ils ne peuvent pas lancer de travail.
const previews = createServer((req, res) => {
  if (!hosts(PORT + 1).includes(req.headers.host)) return reply(res, 403, { error: 'Hôte refusé' });
  try {
    const [, slug, path] = /^\/([a-z][a-z0-9-]*)\/(.*)$/.exec(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)) ?? [];
    if (!slug) return reply(res, 404, { error: 'Introuvable' });
    return serveFile(res, join(GAMES, slug, 'dist'), path);
  } catch (e) {
    return reply(res, 400, { error: e.message });
  }
});

const stopAll = () => { for (const child of runs.values()) child.kill('SIGTERM'); process.exit(0); };
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
previews.listen(PORT + 1, '127.0.0.1');
server.listen(PORT, '127.0.0.1', () => console.log(`AI GAME STUDIO : http://127.0.0.1:${PORT}`));
