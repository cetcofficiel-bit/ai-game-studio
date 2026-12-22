#!/usr/bin/env node
// Crée un jeu dans son propre dossier, prêt à devenir un dépôt GitHub.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { copyTree, hash, listFiles, managedFiles, STUDIO, TEMPLATES, VERSION } from './lib.mjs';

const USAGE = `Usage : npm run create-game -- <nom-du-jeu> --template <modèle> [--title "Titre"] [--out dossier] [--no-git]
Modèles : ${TEMPLATES.join(', ')}`;
const stop = (message) => {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(1);
};

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      template: { type: 'string', short: 't' },
      title: { type: 'string' },
      out: { type: 'string', short: 'o' },
      'no-git': { type: 'boolean', default: false },
    },
  });
} catch (e) {
  stop(e.message);
}
const [slug] = args.positionals;
const { template } = args.values;
if (!slug || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || slug.length > 40)
  stop('Nom attendu en minuscules avec tirets, 40 caractères au plus, par exemple « mon-jeu ».');
if (!TEMPLATES.includes(template)) stop(`Modèle inconnu : ${template ?? '(absent)'}.`);
const title =
  args.values.title ??
  slug
    .split('-')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
// Le titre est inséré dans du HTML, du TypeScript et du Markdown.
if (!/^[\p{L}\p{N} ’!?:,.-]{1,60}$/u.test(title))
  stop('Titre : 60 caractères au plus, lettres, chiffres et ponctuation simple (apostrophe typographique ’).');

const out = resolve(args.values.out ?? join(STUDIO, '..', slug));
if (out === STUDIO || out.startsWith(`${STUDIO}/`))
  stop('Le jeu doit être créé hors de l’atelier : il a son propre dépôt.');
// Un dépôt vide fraîchement cloné est accepté.
const present = existsSync(out) ? readdirSync(out) : [];
if (present.some((n) => n !== '.git')) stop(`${out} existe déjà et n’est pas vide.`);

mkdirSync(out, { recursive: true });
copyTree(join(STUDIO, 'templates/_shared'), out);
copyTree(join(STUDIO, 'templates', template), out);
copyTree(join(STUDIO, '.claude'), join(out, '.claude'));
renameSync(join(out, 'CLAUDE.template.md'), join(out, 'CLAUDE.md'));
writeFileSync(join(out, 'docs/GDD.md'), readFileSync(join(STUDIO, '.claude/skills/game-analyzer/GDD.template.md')));

writeFileSync(
  join(out, 'docs/QA-REPORT.md'),
  readFileSync(join(STUDIO, '.claude/skills/game-quality-control/QA-REPORT.template.md')),
);

const managed = managedFiles();
const tokens = { __GAME_SLUG__: slug, __GAME_TITLE__: title, __TEMPLATE__: template };
for (const file of listFiles(out)) {
  if (file in managed || !/\.(html|json|md|ts|tsx|css|yml)$/.test(file)) continue;
  const path = join(out, file);
  const before = readFileSync(path, 'utf8');
  let after = before;
  for (const [token, value] of Object.entries(tokens)) after = after.replaceAll(token, value);
  if (after !== before) writeFileSync(path, after);
}
writeFileSync(
  join(out, '.studio.json'),
  `${JSON.stringify(
    {
      studioVersion: VERSION,
      template,
      files: Object.fromEntries(
        Object.keys(managed)
          .sort()
          .map((f) => [f, hash(join(out, f))]),
      ),
    },
    null,
    2,
  )}\n`,
);

if (!args.values['no-git']) {
  const git = (...a) => execFileSync('git', ['-C', out, ...a], { stdio: ['ignore', 'pipe', 'inherit'] });
  if (!present.includes('.git')) git('init', '--quiet', '--initial-branch=main');
  git('add', '--all');
  git('commit', '--quiet', '-m', `Création de ${title} (AI GAME STUDIO ${VERSION}, ${template})`);
  git('branch', '-f', 'develop');
}
console.log(`Jeu créé : ${out}
Modèle : ${template}

Ensuite :
  cd ${out}
  npm ci
  npm run dev`);
