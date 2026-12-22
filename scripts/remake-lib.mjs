// Données d'un projet de remake : dossier de référence, preuves, mesures, score.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { STUDIO } from './lib.mjs';

export const REMAKES = process.env.STUDIO_REMAKES_DIR ?? join(STUDIO, 'remakes');
export const GAMES = process.env.STUDIO_GAMES_DIR ?? resolve(STUDIO, '..', 'remake-games');

export const PHASES = ['analyse', 'specification', 'developpement', 'test', 'comparaison', 'correction', 'livraison'];
export const PHASE_STATES = ['à faire', 'en cours', 'fait', 'bloqué'];
export const SEVERITIES = ['bloquant', 'majeur', 'mineur'];
/** Critères d'arrêt de la boucle. */
export const GOALS = { fidelity: 85, coverage: 60, minGain: 2, stallAfter: 3 };

/** Documents rédigés par l'analyste. Les deux derniers du dossier sont générés. */
export const DOCS = {
  'reference-overview.md': ['Vue d’ensemble', 'Identité, versions, plateformes, genre, public, durée. Préciser la version étudiée.'],
  'gameplay-analysis.md': ['Gameplay', 'Boucle de jeu, règles, objectifs, victoire, échec, interactions, difficulté.'],
  'controls-specification.md': ['Commandes', 'Action, clavier, tactile, manette, appui bref ou maintenu, délais tolérés.'],
  'physics-specification.md': ['Physique', 'Vitesses, accélérations, sauts, gravité, collisions, inertie. Unités relatives : hauteurs de personnage, secondes.'],
  'level-analysis.md': ['Structure des niveaux', 'Durée, longueur, densité de défis, ordre d’apparition des mécaniques, points de reprise. Décrire la structure, jamais un plan à recopier.'],
  'ui-analysis.md': ['Interface', 'Informations affichées, moment, hiérarchie, parcours entre écrans. Décrire le rôle, pas le dessin.'],
  'progression-analysis.md': ['Progression', 'Déblocages, récompenses, courbe de difficulté, rejouabilité.'],
  'animation-analysis.md': ['Animations et retours', 'Durées, anticipations, réactions aux actions. Décrire le rythme, pas l’apparence.'],
};
export const GENERATED = ['source-evidence.md', 'uncertainty-report.md'];
const ACCESS = { page: 'page lue', image: 'image regardée', video: 'vidéo regardée', partie: 'jeu essayé', extrait: 'extrait de résultat de recherche seulement' };

export const slugify = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

/** Le nom arrive aussi depuis l'interface web : liste fermée de caractères. */
export function checkName(name) {
  const clean = typeof name === 'string' ? name.trim().replace(/ +/g, ' ') : '';
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ’'&!?:+.,-]{0,59}$/u.test(clean)) throw new Error('Nom de jeu : 1 à 60 caractères, lettres, chiffres et ponctuation simple.');
  if (!slugify(clean)) throw new Error('Nom de jeu : au moins une lettre latine est nécessaire.');
  return clean;
}

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
/** Écriture atomique : le tableau de bord ne lit jamais un fichier à moitié écrit. */
export function writeJson(path, data) {
  writeFileSync(`${path}.tmp`, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}
export const dirOf = (slug) => {
  if (!/^[a-z][a-z0-9-]*$/.test(slug ?? '')) throw new Error(`Identifiant de projet invalide : ${slug ?? '(absent)'}`);
  return join(REMAKES, slug);
};
export const gameDir = (project) => (project.game ? join(GAMES, project.game.slug) : null);

export function load(slug) {
  const dir = dirOf(slug);
  if (!existsSync(join(dir, 'project.json'))) throw new Error(`Projet inconnu : ${slug}`);
  const optional = (name, fallback) => (existsSync(join(dir, name)) ? json(join(dir, name)) : fallback);
  return {
    dir,
    project: json(join(dir, 'project.json')),
    sources: optional('sources.json', []),
    spec: optional('spec.json', { features: [], unknowns: [] }),
    measurements: optional('measurements.json', []),
  };
}
export function save(project) {
  writeJson(join(dirOf(project.slug), 'project.json'), { ...project, updatedAt: new Date().toISOString() });
}
export const list = () =>
  existsSync(REMAKES)
    ? readdirSync(REMAKES).filter((n) => existsSync(join(REMAKES, n, 'project.json'))).map((n) => load(n)).sort((a, b) => b.project.updatedAt.localeCompare(a.project.updatedAt))
    : [];

/** Crée le projet, ou rend l'existant : relancer un nom reprend le travail. */
export function start(rawName) {
  const reference = checkName(rawName);
  const slug = slugify(reference);
  const dir = dirOf(slug);
  if (existsSync(join(dir, 'project.json'))) return { slug, created: false };
  mkdirSync(join(dir, 'reference'), { recursive: true });
  const now = new Date().toISOString();
  for (const [file, [title, scope]] of Object.entries(DOCS))
    writeFileSync(join(dir, 'reference', file), `# ${title}\n\n> ${scope}\n\n| Caractéristique | Description ou valeur | Preuve |\n|---|---|---|\n`);
  writeJson(join(dir, 'sources.json'), []);
  writeJson(join(dir, 'spec.json'), { features: [], unknowns: [] });
  writeJson(join(dir, 'project.json'), {
    slug, reference, createdAt: now, updatedAt: now, game: null,
    phases: Object.fromEntries(PHASES.map((p) => [p, { state: 'à faire', note: '' }])),
    checks: {}, iterations: [], issues: [],
  });
  return { slug, created: true };
}

/** Contrôle le dossier : chaque ligne et chaque caractéristique porte une source connue ou [H]. */
export function checkDossier({ dir, sources, spec }) {
  const errors = [];
  const ids = new Set();
  for (const s of sources) {
    if (!/^S\d+$/.test(s.id ?? '')) errors.push(`source « ${s.id} » : identifiant attendu S1, S2…`);
    if (ids.has(s.id)) errors.push(`source ${s.id} en double`);
    ids.add(s.id);
    if (!/^https?:\/\//.test(s.url ?? '') && !s.file) errors.push(`source ${s.id} : url ou file manquant`);
    if (!(s.access in ACCESS)) errors.push(`source ${s.id} : access parmi ${Object.keys(ACCESS).join(', ')}`);
    if (!s.title || !s.accessed || !s.supports) errors.push(`source ${s.id} : title, accessed et supports obligatoires`);
  }
  if (!sources.length) errors.push('aucune source');
  for (const file of Object.keys(DOCS)) {
    const path = join(dir, 'reference', file);
    if (!existsSync(path)) { errors.push(`${file} absent`); continue; }
    const text = readFileSync(path, 'utf8');
    let rows = 0;
    let body = false;
    text.split('\n').forEach((line, i) => {
      if (!line.startsWith('|')) { body = false; return; }
      if (/^\|[\s:|-]+$/.test(line)) { body = true; return; }
      if (!body) return;
      rows += 1;
      const proof = line.replace(/\|\s*$/, '').split('|').at(-1);
      const cited = [...proof.matchAll(/\[(S\d+|H)\]/g)].map((m) => m[1]);
      if (!cited.length) errors.push(`${file}:${i + 1} : preuve absente, écrire [S1] ou [H]`);
      for (const c of cited) if (c !== 'H' && !ids.has(c)) errors.push(`${file}:${i + 1} : source ${c} inconnue`);
    });
    if (!rows && !/^Sans objet : \S/m.test(text)) errors.push(`${file} : vide. Le remplir, ou écrire « Sans objet : raison »`);
  }
  const seen = new Set();
  for (const f of spec.features) {
    const at = `spec ${f.id ?? '(sans id)'}`;
    if (!/^[a-z][a-z0-9-]*$/.test(f.id ?? '')) errors.push(`${at} : id en minuscules avec tirets`);
    if (seen.has(f.id)) errors.push(`${at} : en double`);
    seen.add(f.id);
    if (!f.statement || !f.category) errors.push(`${at} : statement et category obligatoires`);
    if (!(f.weight > 0)) errors.push(`${at} : weight positif attendu`);
    if (typeof f.target === 'number') { if (!(f.tolerance > 0)) errors.push(`${at} : tolerance positive attendue`); }
    else if (typeof f.target !== 'boolean') errors.push(`${at} : target nombre ou booléen`);
    if (f.basis === 'source') {
      if (!f.sources?.length) errors.push(`${at} : aucune source citée`);
      for (const s of f.sources ?? []) if (!ids.has(s)) errors.push(`${at} : source ${s} inconnue`);
    } else if (f.basis !== 'hypothese') errors.push(`${at} : basis « source » ou « hypothese »`);
  }
  if (!spec.features.length) errors.push('spec.json : aucune caractéristique');
  return errors;
}

const cell = (v) => String(v ?? '').replaceAll('|', '\\|').replace(/\s+/g, ' ');
export function writeGenerated({ dir, sources, spec }) {
  const head = (title) => `# ${title}\n\n> Généré par \`npm run remake -- check\`. Modifier \`sources.json\` ou \`spec.json\`.\n\n`;
  writeFileSync(
    join(dir, 'reference/source-evidence.md'),
    `${head('Sources et preuves')}| Id | Source | Consultation | Date | Ce qu’elle établit |\n|---|---|---|---|---|\n${sources.map((s) => `| ${s.id} | ${s.url ? `[${cell(s.title)}](${s.url})` : `${cell(s.title)} (${cell(s.file)})`} | ${ACCESS[s.access] ?? '?'} | ${cell(s.accessed)} | ${cell(s.supports)} |`).join('\n')}\n`,
  );
  const guesses = spec.features.filter((f) => f.basis === 'hypothese');
  writeFileSync(
    join(dir, 'reference/uncertainty-report.md'),
    `${head('Incertitudes')}## Hypothèses\n${guesses.map((f) => `- **${f.id}** : ${f.statement} (valeur retenue : ${f.target}${f.unit ? ` ${f.unit}` : ''})`).join('\n') || 'Aucune.'}\n\n## Informations manquantes\n${(spec.unknowns ?? []).map((u) => `- ${u}`).join('\n') || 'Aucune signalée.'}\n`,
  );
}

/** 1 dans la tolérance, puis baisse linéaire jusqu'à 0 à trois tolérances. */
export function closeness(feature, value) {
  if (typeof feature.target === 'boolean') return value === feature.target ? 1 : 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const gap = Math.abs(value - feature.target) / feature.tolerance;
  return gap <= 1 + 1e-9 ? 1 : Math.max(0, (3 - gap) / 2);
}

/**
 * fidelity : part prouvée des caractéristiques sourcées ; non mesuré compte 0.
 * coverage : part de la spécification appuyée sur une source.
 * hypotheses : conformité aux valeurs supposées. Ne dit rien de la référence.
 */
export function score(spec, measurements) {
  const rows = spec.features.map((f) => {
    const found = measurements.filter((m) => m.id === f.id);
    // Plusieurs écrans mesurés : on garde le moins bon.
    const worst = found.map((m) => ({ ...m, ratio: closeness(f, m.value) })).sort((a, b) => a.ratio - b.ratio)[0];
    return { ...f, measured: Boolean(worst), value: worst?.value ?? null, project: worst?.project ?? null, ratio: worst?.ratio ?? 0 };
  });
  const sum = (list, get) => list.reduce((total, r) => total + get(r), 0);
  const part = (list, get) => {
    const total = sum(list, (r) => r.weight);
    return total ? Math.floor((100 * sum(list, (r) => r.weight * get(r))) / total + 1e-9) : 0;
  };
  const sourced = rows.filter((r) => r.basis === 'source');
  const guessed = rows.filter((r) => r.basis === 'hypothese');
  const coverage = part(rows, (r) => (r.basis === 'source' ? 1 : 0));
  let fidelity = part(sourced, (r) => r.ratio);
  // 100 % exigerait que tout soit sourcé et mesuré.
  if (fidelity === 100 && (guessed.length || spec.unknowns?.length)) fidelity = 99;
  return { rows, fidelity, coverage, measured: part(rows, (r) => (r.measured ? 1 : 0)), hypotheses: guessed.length ? part(guessed, (r) => r.ratio) : null };
}

/** Décide si la boucle continue. */
export function verdict(project, result) {
  const reasons = [];
  if (result.fidelity < GOALS.fidelity) reasons.push(`fidélité ${result.fidelity} % (objectif ${GOALS.fidelity} %)`);
  if (result.coverage < GOALS.coverage) reasons.push(`couverture par les sources ${result.coverage} % (objectif ${GOALS.coverage} %)`);
  for (const check of ['dossier', 'originalite', 'verify', 'e2e']) if (!project.checks[check]?.ok) reasons.push(`contrôle « ${check} » non validé`);
  const open = project.issues.filter((i) => i.state === 'ouvert' && i.severity !== 'mineur');
  if (open.length) reasons.push(`${open.length} défaut(s) bloquant(s) ou majeur(s)`);
  if (!reasons.length) return { state: 'atteint', reasons };
  const last = project.iterations.slice(-GOALS.stallAfter - 1);
  const stalled = last.length > GOALS.stallAfter && last.at(-1).fidelity - last[0].fidelity < GOALS.minGain && last.at(-1).openIssues >= last[0].openIssues;
  return { state: stalled ? 'bloqué' : 'continuer', reasons };
}

export function reportMarkdown(project, result, decision) {
  const line = (r) => `| ${r.id} | ${r.basis === 'source' ? r.sources.join(', ') : 'hypothèse'} | ${r.target}${r.unit ? ` ${r.unit}` : ''}${r.tolerance ? ` ± ${r.tolerance}` : ''} | ${r.measured ? r.value : 'non mesuré'} | ${r.measured ? `${Math.round(r.ratio * 100)} %` : '–'} |`;
  return `# Rapport de fidélité : ${project.reference}

> Généré par \`npm run remake -- test ${project.slug}\`. Compare le gameplay. L’apparence, les noms, les niveaux et la musique du jeu sont volontairement originaux.

- Fidélité prouvée : **${result.fidelity} %** (caractéristiques sourcées ; non mesuré = 0)
- Spécification appuyée sur une source : **${result.coverage} %**
- Caractéristiques mesurées : ${result.measured} %
- Conformité aux hypothèses : ${result.hypotheses === null ? 'sans objet' : `${result.hypotheses} %`} (ne prouve rien sur la référence)
- Boucle : **${decision.state}**${decision.reasons.length ? `\n${decision.reasons.map((r) => `  - ${r}`).join('\n')}` : ''}

| Caractéristique | Preuve | Référence | Mesuré | Accord |
|---|---|---|---|---|
${result.rows.map(line).join('\n')}

## Défauts ouverts
${project.issues.filter((i) => i.state === 'ouvert').map((i) => `- ${i.id} (${i.severity}) : ${i.title}${i.detail ? `\n  \`${cell(i.detail).replaceAll('`', '’').slice(0, 300)}\`` : ''}`).join('\n') || 'Aucun.'}
`;
}
