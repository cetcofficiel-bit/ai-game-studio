#!/usr/bin/env node
// Suivi d'un remake, de la recherche à la livraison. Aide : npm run remake
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { listFiles, STUDIO } from './lib.mjs';
import { checkDossier, GAMES, gameDir, list, load, PHASE_STATES, PHASES, reportMarkdown, save, score, SEVERITIES, slugify, start, verdict, writeGenerated, writeJson } from './remake-lib.mjs';

const USAGE = `Usage : npm run remake -- <commande>
  start "<nom du jeu>"                              crée le projet, ou reprend l'existant
  list                                              historique
  status <projet>                                   où en est le projet, et quoi faire ensuite
  phase <projet> <phase> <état> [--note "…"]        ${PHASES.join(', ')} ; ${PHASE_STATES.join(', ')}
  check <projet>                                    contrôle les preuves du dossier de référence
  create <projet> -t <modèle> --title "<titre>"     crée le jeu, avec un titre original
  test <projet> [--no-e2e]                          vérifie, teste, mesure, compare, écrit le rapport
  issue <projet> add <gravité> "<titre>"            ${SEVERITIES.join(', ')}
  issue <projet> close <id>
  save <projet>                                     envoie le jeu sur la branche game/<jeu> de l'atelier
  open <projet>                                     récupère cette branche`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { note: { type: 'string', default: '' }, template: { type: 'string', short: 't' }, title: { type: 'string' }, 'no-e2e': { type: 'boolean', default: false } },
});
const [command, target, ...rest] = positionals;
const node = (script, ...args) => spawnSync(process.execPath, [join(STUDIO, 'scripts', script), ...args], { stdio: 'inherit' });

function runDossierCheck(data) {
  const errors = checkDossier(data);
  writeGenerated(data);
  data.project.checks.dossier = { ok: !errors.length, at: new Date().toISOString() };
  return errors;
}

/** Le jeu ne porte nulle part le nom de la référence. */
function originality(project, dir) {
  const words = slugify(project.reference).split('-').join('[^a-z0-9]*');
  const pattern = new RegExp(`(^|[^a-z0-9])${words}([^a-z0-9]|$)`);
  const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return listFiles(dir)
    .filter((f) => /^(src|public|docs|index\.html|README\.md|package\.json)/.test(f))
    .filter((f) => pattern.test(plain(f)) || (/\.(html|json|md|tsx?|css|svg)$/.test(f) && pattern.test(plain(readFileSync(join(dir, f), 'utf8')))));
}

function autoIssues(project, kind, failures) {
  const open = project.issues.filter((i) => i.auto === kind && i.state === 'ouvert');
  for (const i of open) if (!failures.some((f) => f.title === i.title)) Object.assign(i, { state: 'corrigé', closedAt: new Date().toISOString() });
  for (const f of failures) {
    const known = open.find((i) => i.title === f.title);
    if (known) known.detail = f.detail;
    else addIssue(project, f.severity ?? 'majeur', f.title, { auto: kind, detail: f.detail });
  }
}
function addIssue(project, severity, title, extra = {}) {
  const id = `D${project.issues.length + 1}`;
  project.issues.push({ id, severity, title, state: 'ouvert', at: new Date().toISOString(), ...extra });
  return id;
}

function e2eFailures(path) {
  if (!existsSync(path)) return [{ title: 'Playwright n’a produit aucun résultat', severity: 'bloquant' }];
  const report = JSON.parse(readFileSync(path, 'utf8'));
  // Les messages de Playwright contiennent des codes de couleur du terminal.
  // eslint-disable-next-line no-control-regex
  const clean = (t) => (t ?? '').replace(/\u001b\[[0-9;]*m/g, '').slice(0, 500);
  const walk = (suite) => [
    ...(suite.specs ?? []).flatMap((spec) => spec.tests.filter((t) => t.status === 'unexpected').map((t) => ({ title: `${spec.title} (${t.projectName})`, detail: clean(t.results.at(-1)?.error?.message) }))),
    ...(suite.suites ?? []).flatMap(walk),
  ];
  return [...(report.errors ?? []).map((e) => ({ title: 'Erreur de lancement des tests', severity: 'bloquant', detail: clean(e.message) })), ...report.suites.flatMap(walk)];
}

function test(data) {
  const { project, dir } = data;
  const game = gameDir(project);
  if (!game || !existsSync(join(game, 'package.json'))) throw new Error('Jeu absent : « create » d’abord, ou « open » pour le récupérer.');
  const now = () => new Date().toISOString();
  const npm = (args, env = {}) => spawnSync('npm', args, { cwd: game, stdio: 'inherit', env: { ...process.env, ...env } }).status === 0;
  for (const e of runDossierCheck(data)) console.log(`dossier : ${e}`);

  const copied = originality(project, game);
  project.checks.originalite = { ok: !copied.length, at: now() };
  autoIssues(project, 'originalite', copied.map((f) => ({ title: `Nom de la référence dans ${f}`, severity: 'bloquant' })));

  if (!existsSync(join(game, 'node_modules')) && !npm(['ci', '--no-audit', '--no-fund'])) throw new Error('npm ci a échoué.');
  const verified = npm(['run', 'verify']);
  project.checks.verify = { ok: verified, at: now() };
  autoIssues(project, 'verify', verified ? [] : [{ title: 'npm run verify échoue', severity: 'bloquant' }]);

  if (!values['no-e2e']) {
    const results = join(game, 'test-results');
    rmSync(results, { recursive: true, force: true });
    const passed = npm(['run', 'test:e2e', '--', '--reporter=list,json'], { PLAYWRIGHT_JSON_OUTPUT_FILE: join(results, 'results.json') });
    project.checks.e2e = { ok: passed, at: now() };
    const failures = passed ? [] : e2eFailures(join(results, 'results.json'));
    autoIssues(project, 'e2e', failures.length || passed ? failures : [{ title: 'npm run test:e2e échoue', severity: 'bloquant' }]);
    const from = join(results, 'measurements');
    data.measurements = existsSync(from) ? readdirSync(from).sort().map((f) => JSON.parse(readFileSync(join(from, f), 'utf8'))) : [];
    writeJson(join(dir, 'measurements.json'), data.measurements);
    const shots = join(results, 'captures');
    rmSync(join(dir, 'captures'), { recursive: true, force: true });
    if (existsSync(shots)) {
      mkdirSync(join(dir, 'captures'), { recursive: true });
      for (const f of readdirSync(shots)) copyFileSync(join(shots, f), join(dir, 'captures', basename(f)));
    }
  }
  const unknown = data.measurements.filter((m) => !data.spec.features.some((f) => f.id === m.id)).map((m) => m.id);
  if (unknown.length) console.log(`Mesures absentes de spec.json, ignorées : ${[...new Set(unknown)].join(', ')}`);

  const result = score(data.spec, data.measurements);
  // Sans Playwright, les mesures sont anciennes : pas de nouvelle itération.
  if (!values['no-e2e'])
    project.iterations.push({ at: now(), fidelity: result.fidelity, coverage: result.coverage, measured: result.measured, openIssues: project.issues.filter((i) => i.state === 'ouvert' && i.severity !== 'mineur').length, note: values.note });
  const decision = verdict(project, result);
  writeFileSync(join(dir, 'fidelity-report.md'), reportMarkdown(project, result, decision));
  save(project);
  console.log(`\nFidélité prouvée ${result.fidelity} %, couverture ${result.coverage} %, mesuré ${result.measured} %. Boucle : ${decision.state}`);
  for (const r of decision.reasons) console.log(`- ${r}`);
  return decision.state === 'atteint' ? 0 : 1;
}

function main() {
  if (!command) return console.log(USAGE);
  if (command === 'start') {
    const { slug, created } = start(positionals.slice(1).join(' '));
    return console.log(`${created ? 'Projet créé' : 'Projet existant, à reprendre'} : ${slug}\nDossier : remakes/${slug}/`);
  }
  if (command === 'list') {
    for (const { project, spec, measurements } of list()) {
      const r = score(spec, measurements);
      console.log(`${project.slug}  ${project.reference} → ${project.game?.title ?? '(pas encore de jeu)'}  fidélité ${r.fidelity} %, couverture ${r.coverage} %`);
    }
    return;
  }
  const data = load(target);
  const { project } = data;
  const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  switch (command) {
    case 'status': {
      const decision = verdict(project, score(data.spec, data.measurements));
      const next = PHASES.find((p) => project.phases[p].state !== 'fait');
      console.log(`${project.reference} → ${project.game?.title ?? '(jeu à créer)'}`);
      for (const p of PHASES) console.log(`  ${p} : ${project.phases[p].state}${project.phases[p].note ? ` (${project.phases[p].note})` : ''}`);
      if (project.game) console.log(`Jeu : ${gameDir(project)}${existsSync(gameDir(project)) ? '' : ' (absent : « open » pour le récupérer)'}`);
      console.log(`Boucle : ${decision.state}\n${decision.reasons.map((r) => `- ${r}`).join('\n')}\nPhase suivante : ${next ?? 'aucune'}`);
      return;
    }
    case 'phase': {
      const [phase, ...words] = rest;
      const state = words.join(' ');
      if (!PHASES.includes(phase) || !PHASE_STATES.includes(state)) throw new Error(`Phase ou état inconnu.\n\n${USAGE}`);
      if (phase === 'livraison' && state === 'fait' && verdict(project, score(data.spec, data.measurements)).state !== 'atteint') throw new Error('Livraison refusée : les critères ne sont pas atteints (voir « status »).');
      project.phases[phase] = { state, note: values.note, at: new Date().toISOString() };
      return save(project);
    }
    case 'check': {
      const errors = runDossierCheck(data);
      save(project);
      if (!errors.length) return console.log('Dossier valide : chaque caractéristique porte une source ou la mention hypothèse.');
      console.error(`Dossier : ${errors.length} problème(s)\n- ${errors.join('\n- ')}`);
      return 1;
    }
    case 'create': {
      if (project.game) throw new Error(`Jeu déjà créé : ${project.game.title}`);
      const errors = runDossierCheck(data);
      if (errors.length) throw new Error(`Dossier incomplet, lancer « check » : ${errors.length} problème(s).`);
      const slug = slugify(values.title ?? '');
      if (!slug) throw new Error('--title est obligatoire.');
      if (`-${slug}-`.includes(`-${project.slug}-`)) throw new Error('Le titre reprend celui de la référence : en choisir un original.');
      const { status } = node('create-game.mjs', slug, '-t', values.template ?? '', '--title', values.title, '-o', join(GAMES, slug));
      if (status) return status;
      project.game = { slug, title: values.title, template: values.template, branch: `game/${slug}` };
      return save(project);
    }
    case 'test':
      return test(data);
    case 'issue': {
      const [action, arg, ...words] = rest;
      if (action === 'add' && SEVERITIES.includes(arg) && words.length) console.log(addIssue(project, arg, words.join(' ')));
      else if (action === 'close') {
        const issue = project.issues.find((i) => i.id === arg);
        if (!issue) throw new Error(`Défaut inconnu : ${arg}`);
        Object.assign(issue, { state: 'corrigé', closedAt: new Date().toISOString() });
      } else throw new Error(USAGE);
      return save(project);
    }
    case 'save': {
      const dir = gameDir(project);
      if (!dir || !existsSync(join(dir, '.git'))) throw new Error('Aucun jeu à envoyer.');
      if (git(dir, 'status', '--porcelain')) throw new Error('Le jeu a des modifications non validées : faire un commit d’abord.');
      git(dir, 'push', '--quiet', git(STUDIO, 'remote', 'get-url', 'origin'), `HEAD:refs/heads/${project.game.branch}`);
      return console.log(`Jeu envoyé : branche ${project.game.branch}`);
    }
    case 'open': {
      const dir = gameDir(project);
      if (!dir) throw new Error('Ce projet n’a pas encore de jeu.');
      if (existsSync(dir)) return console.log(`Déjà présent : ${dir}`);
      mkdirSync(GAMES, { recursive: true });
      git(GAMES, 'clone', '--quiet', '--branch', project.game.branch, '--single-branch', git(STUDIO, 'remote', 'get-url', 'origin'), dir);
      return console.log(`Jeu récupéré : ${dir}`);
    }
    default:
      throw new Error(USAGE);
  }
}

try {
  process.exitCode = main() ?? 0;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
