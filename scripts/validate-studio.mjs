#!/usr/bin/env node
// Vérifie que chaque composant de l'atelier existe, est complet et cohérent.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { listFiles, parseFrontmatter, STUDIO, TEMPLATES } from './lib.mjs';

const SKILLS = ['game-analyzer', 'gameplay-engineer', 'physics-engineer', 'animation-engineer', 'level-designer', 'asset-manager', 'browser-tester', 'multiplayer-engineer', 'game-optimizer', 'game-quality-control', 'remake', 'reference-research'];
/** Skills externes, copiés sans modification : voir THIRD-PARTY.md. */
const VENDORED = ['web-game-playtest', 'platformer', 'puzzle', 'game-feel', 'camera-systems', 'threejs-debug-profiler'];
const AGENTS = ['game-analyst', 'gameplay-developer', 'physics-developer', 'visual-developer', 'qa-tester', 'technical-lead'];
const EXPECTED_TEMPLATES = ['phaser-2d', 'react-sim', 'three-colyseus-multiplayer', 'three-rapier-3d'];
const TOOLS = new Set(['Agent', 'Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash', 'Skill', 'WebSearch', 'WebFetch']);

const errors = [];
const at = (...p) => join(STUDIO, ...p);
const read = (...p) => readFileSync(at(...p), 'utf8');
const need = (condition, message) => condition || errors.push(message);
const sameList = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// Skills
const skillDirs = [...new Set(listFiles(at('.claude/skills')).map((f) => f.split('/')[0]))];
need(sameList(skillDirs, [...SKILLS, ...VENDORED]), `Skills attendus : ${[...SKILLS, ...VENDORED].join(', ')} ; trouvés : ${skillDirs.join(', ')}`);
for (const name of skillDirs) {
  const where = `.claude/skills/${name}/SKILL.md`;
  if (!existsSync(at(where))) {
    errors.push(`${where} absent`);
    continue;
  }
  if (VENDORED.includes(name)) {
    need(existsSync(at(`.claude/skills/${name}/LICENSE`)), `${name} : licence absente`);
    need(read('THIRD-PARTY.md').includes(`\`${name}\``), `${name} : attribution absente de THIRD-PARTY.md`);
    continue;
  }
  const parsed = parseFrontmatter(read(where));
  if (!parsed) {
    errors.push(`${where} : en-tête illisible`);
    continue;
  }
  need(parsed.data.name === name, `${where} : « name » différent du dossier`);
  const length = parsed.data.description?.length ?? 0;
  need(length >= 80 && length <= 1000, `${where} : description de ${length} caractères (80 à 1000)`);
  need(parsed.data.description?.includes('À utiliser'), `${where} : la description ne dit pas quand l'utiliser`);
  for (const title of ['Objectif', 'Procédure', 'Critères de réussite', 'Vérification'])
    need(new RegExp(`^## ${title}`, 'm').test(parsed.body), `${where} : section « ${title} » absente`);
}

// Agents
const agentNames = listFiles(at('.claude/agents')).map((f) => f.replace(/\.md$/, ''));
need(sameList(agentNames, AGENTS), `Agents attendus : ${AGENTS.join(', ')} ; trouvés : ${agentNames.join(', ')}`);
for (const name of agentNames) {
  const where = `.claude/agents/${name}.md`;
  const parsed = parseFrontmatter(read(where));
  if (!parsed) {
    errors.push(`${where} : en-tête illisible`);
    continue;
  }
  need(parsed.data.name === name, `${where} : « name » différent du fichier`);
  need(parsed.data.description?.length >= 80, `${where} : description trop courte`);
  for (const skill of parsed.data.skills ?? []) need(SKILLS.includes(skill), `${where} : Skill inconnu « ${skill} »`);
  for (const tool of (parsed.data.tools ?? '').split(',').map((t) => t.trim()))
    need(TOOLS.has(tool), `${where} : outil inconnu « ${tool} »`);
}

// Réglages et hooks
try {
  const settings = JSON.parse(read('.claude/settings.json'));
  for (const event of ['SessionStart', 'PreToolUse', 'SubagentStop']) {
    const commands = (settings.hooks?.[event] ?? []).flatMap((group) => group.hooks.map((h) => h.command));
    need(commands.length > 0, `settings.json : hook ${event} absent`);
    for (const command of commands) {
      const file = /\.claude\/hooks\/[\w.-]+/.exec(command)?.[0];
      need(file && existsSync(at(file)), `settings.json : script introuvable pour ${event} (${command})`);
      if (file?.endsWith('.sh') && existsSync(at(file)))
        need(statSync(at(file)).mode & 0o100, `${file} n'est pas exécutable`);
    }
  }
} catch (e) {
  errors.push(`settings.json illisible : ${e.message}`);
}

// Modèles
need(sameList(TEMPLATES, EXPECTED_TEMPLATES), `Modèles trouvés : ${TEMPLATES.join(', ')}`);
const reference = JSON.parse(read('templates/phaser-2d/package.json'));
for (const t of TEMPLATES) {
  for (const f of ['package.json', 'package-lock.json', 'index.html', 'playwright.config.ts', '.claude/rules/engine.md', 'tests/e2e/gameplay.spec.ts'])
    need(existsSync(at('templates', t, f)), `templates/${t}/${f} absent`);
  const pkg = JSON.parse(read('templates', t, 'package.json'));
  need(pkg.name === '__GAME_SLUG__', `templates/${t}/package.json : nom sans jeton`);
  need(pkg.studio?.budget?.codeGzipKb > 0, `templates/${t}/package.json : budget absent`);
  for (const script of ['dev', 'build', 'build:e2e', 'verify', 'test', 'test:e2e', 'check:assets', 'check:budget'])
    need(pkg.scripts[script], `templates/${t}/package.json : script « ${script} » absent`);
  for (const dep of ['typescript', 'vite', 'vitest', '@playwright/test'])
    need(pkg.devDependencies[dep] === reference.devDependencies[dep], `templates/${t} : version de ${dep} différente des autres modèles`);
  need(read('.claude/skills/game-analyzer/SKILL.md').includes(`\`${t}\``), `game-analyzer ne mentionne pas le modèle ${t}`);
  need(read('.github/workflows/studio.yml').includes(t), `studio.yml ne vérifie pas le modèle ${t}`);
}

// Liens internes de la documentation
const markdown = ['CLAUDE.md', 'README.md', ...listFiles(at('docs')).map((f) => `docs/${f}`), ...listFiles(at('.claude')).filter((f) => f.endsWith('.md')).map((f) => `.claude/${f}`)];
for (const file of markdown)
  for (const [, link] of read(file).matchAll(/\]\((?!https?:|#)([^)#]+)[^)]*\)/g))
    need(existsSync(at(dirname(file), link)), `${file} : lien mort vers ${link}`);

if (errors.length) {
  console.error(`Atelier : ${errors.length} problème(s)\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Atelier valide : ${skillDirs.length} Skills dont ${VENDORED.length} externes, ${agentNames.length} agents, ${TEMPLATES.length} modèles, ${markdown.length} documents.`);
