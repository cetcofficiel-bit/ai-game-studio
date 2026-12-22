import { markdown, node } from './markdown.js';

const $ = (id) => document.getElementById(id);
let data = { projects: [], phases: [] };
let selected = decodeURIComponent(location.hash.slice(1));
let drawn = '';
const openDocs = new Set();

const PHASE_NAMES = { analyse: 'Analyse', specification: 'Spécification', developpement: 'Développement', test: 'Test', comparaison: 'Comparaison', correction: 'Correction', livraison: 'Livraison' };
const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const section = (title, ...children) => node('section', { class: 'block' }, node('h3', {}, title), ...children);
const say = (text, link) => $('message').replaceChildren(text, ...(link ? [' ', node('a', { href: link, target: '_blank', rel: 'noopener' }, 'Ouvrir Claude Code Web')] : []));

function drawList() {
  $('projects').replaceChildren(
    ...data.projects.map((p) =>
      node('li', {}, node('a', { href: `#${p.slug}`, 'aria-current': p.slug === selected ? 'true' : null },
        node('strong', {}, p.reference),
        node('span', {}, p.running ? 'en cours' : p.iterations.length ? `fidélité ${p.result.fidelity} %` : date(p.createdAt))))),
  );
  if (!data.projects.length) $('projects').append(node('li', { class: 'muted' }, 'Aucun projet. Donner un nom de jeu pour commencer.'));
}

function drawFidelity(p) {
  if (!p.iterations.length) return node('p', { class: 'muted' }, 'Pas encore mesurée. Le rapport apparaît après le premier test.');
  const stat = (value, label) => node('div', { class: 'stat' }, node('b', {}, value), node('span', {}, label));
  const rows = p.result.rows.map((r) => node('tr', {},
    node('td', {}, r.statement),
    node('td', {}, r.basis === 'source' ? r.sources.join(', ') : 'hypothèse'),
    node('td', {}, typeof r.target === 'boolean' ? (r.target ? 'oui' : 'non') : `${r.target} ${r.unit ?? ''}`),
    node('td', {}, !r.measured ? 'non mesuré' : typeof r.value === 'boolean' ? (r.value ? 'oui' : 'non') : String(Math.round(r.value * 1000) / 1000)),
    node('td', {}, r.measured ? `${Math.round(r.ratio * 100)} %` : '–')));
  return node('div', {},
    node('div', { class: 'stats' }, stat(`${p.result.fidelity} %`, 'fidélité prouvée du gameplay'), stat(`${p.result.coverage} %`, 'spécification sourcée'), stat(`${p.result.measured} %`, 'mesuré en jeu')),
    node('p', {}, `Boucle : ${p.decision.state}. ${p.decision.reasons.join(' ; ')}`),
    node('div', { class: 'scroll' }, node('table', {}, node('thead', {}, node('tr', {}, ...['Caractéristique', 'Preuve', 'Référence', 'Mesuré', 'Accord'].map((t) => node('th', {}, t)))), node('tbody', {}, ...rows))),
    node('p', { class: 'muted' }, `Tours : ${p.iterations.map((i) => `${i.fidelity} %`).join(' → ')}`));
}

function drawDetail() {
  const p = data.projects.find((x) => x.slug === selected) ?? data.projects[0];
  // Redessiner seulement si le projet a changé : l'aperçu garde sa partie en cours.
  const next = JSON.stringify(p ?? null);
  if (next === drawn) return;
  drawn = next;
  if (!p) return $('detail').replaceChildren();
  const issues = p.issues.filter((i) => i.state === 'ouvert');
  const parts = [
    node('div', { class: 'title' },
      node('h2', {}, p.game ? p.game.title : 'Jeu à créer'),
      node('p', { class: 'muted' }, `Référence : ${p.reference}${p.game ? `, modèle ${p.game.template}` : ''}. Commencé le ${date(p.createdAt)}.`)),
    section('Progression',
      node('ol', { class: 'phases' }, ...data.phases.map((name) => node('li', { 'data-state': p.phases[name].state }, node('b', {}, PHASE_NAMES[name]), node('span', {}, p.phases[name].state), p.phases[name].note ? node('small', {}, p.phases[name].note) : ''))),
      ...(p.running || p.activity.length ? [node('div', { class: 'activity' }, ...p.activity.slice(-3).map((t) => node('p', {}, t.slice(0, 600))))] : []),
      p.running ? node('button', { type: 'button', class: 'plain', onclick: () => post('api/stop', { slug: p.slug }) }, 'Arrêter') : node('button', { type: 'button', class: 'plain', onclick: () => launch(p.reference) }, 'Reprendre ce projet')),
    section('Aperçu du jeu', p.preview
      ? node('div', {}, node('iframe', { src: p.preview, title: `Aperçu de ${p.game.title}`, allow: 'gamepad; fullscreen; autoplay' }), node('a', { href: p.preview, target: '_blank', rel: 'noopener' }, 'Ouvrir en grand'))
      : node('p', { class: 'muted' }, 'Disponible dès que le jeu est construit.')),
    section('Rapport de fidélité', drawFidelity(p)),
    section(`Problèmes détectés (${issues.length})`, issues.length
      ? node('ul', { class: 'issues' }, ...issues.map((i) => node('li', {}, node('b', {}, i.severity), ` ${i.title}`, i.detail ? node('pre', {}, i.detail) : '')))
      : node('p', { class: 'muted' }, 'Aucun problème ouvert.')),
    ...(p.captures.length ? [section('Captures', node('div', { class: 'shots' }, ...p.captures.map((src) => node('img', { src, alt: src.split('/').at(-1).replace('.png', ''), loading: 'lazy' }))))] : []),
    section(`Analyse (${p.sources} source${p.sources > 1 ? 's' : ''})`, ...p.docs.map((d) => {
      const key = `${p.slug}/${d.file}`;
      return node('details', { open: openDocs.has(key) ? '' : null, ontoggle: (e) => openDocs[e.target.open ? 'add' : 'delete'](key) }, node('summary', {}, d.file), d.text ? markdown(d.text) : node('p', { class: 'muted' }, 'Pas encore généré.'));
    })),
  ];
  $('detail').replaceChildren(...parts);
}

async function refresh() {
  const response = await fetch('data.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Données indisponibles');
  data = await response.json();
  if (!data.projects.some((p) => p.slug === selected)) selected = data.projects[0]?.slug ?? '';
  drawList();
  drawDetail();
}

async function post(url, payload) {
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error);
  await refresh();
  return answer;
}

async function launch(name) {
  if (data.canLaunch) {
    try {
      const { slug } = await post('api/remakes', { name });
      location.hash = slug;
      say('Remake lancé. La progression s’affiche ici.');
    } catch (e) {
      say(e.message);
    }
    return;
  }
  const query = new URLSearchParams({ prompt: `/remake ${name}` });
  if (data.repo) query.set('repositories', data.repo);
  const url = `https://claude.ai/code?${query.toString().replaceAll('+', '%20')}`;
  window.open(url, '_blank', 'noopener');
  say('Claude Code Web s’ouvre avec la demande déjà écrite : il reste à l’envoyer.', url);
}

$('launch').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('name').value.trim();
  if (name) launch(name);
});
window.addEventListener('hashchange', () => {
  selected = decodeURIComponent(location.hash.slice(1));
  drawList();
  drawDetail();
});
refresh().catch((e) => say(e.message));
setInterval(() => { if (data.mode === 'local' && !document.hidden) refresh().catch(() => say('Le serveur du studio ne répond plus.')); }, 4000);
