#!/usr/bin/env node
// Un fichier n'a qu'un auteur à la fois, et certains agents n'écrivent que dans leur domaine.
//   PreToolUse (Edit, Write) : réserve le fichier pour le sous-agent, ou refuse.
//   SubagentStop : libère les fichiers du sous-agent.
// La session principale ne réserve rien, mais ne peut pas écrire dans un fichier réservé.
// Limite : une écriture faite par une commande Bash n'est pas contrôlée.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const LEASE_MS = 20 * 60 * 1000;
/** Agents limités à certains chemins. Les autres écrivent partout dans le projet. */
const SCOPES = {
  'game-analyst': /^(docs|remakes)\//,
  'qa-tester': /^(tests\/|docs\/(QA-REPORT|STATUS)\.md$)/,
};

const input = JSON.parse(readFileSync(0, 'utf8'));
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const dir = join(root, '.claude/.leases');
const agent = input.agent_id;

const read = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const deny = (reason) => {
  console.log(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }),
  );
  process.exit(0);
};

if (input.hook_event_name === 'SubagentStop') {
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    process.exit(0);
  }
  for (const name of names) if (read(join(dir, name))?.agent === agent) rmSync(join(dir, name), { force: true });
  process.exit(0);
}

const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
if (!target) process.exit(0);
const path = relative(root, isAbsolute(target) ? target : resolve(input.cwd ?? root, target)).split(sep).join('/');
// Hors du projet (brouillons) : rien à protéger.
if (path.startsWith('..') || isAbsolute(path)) process.exit(0);

const scope = agent ? SCOPES[input.agent_type] : undefined;
if (scope && !scope.test(path)) {
  deny(`${input.agent_type} n'écrit pas dans ${path}. Décrire la modification dans le compte rendu : le Technical Lead la confiera au bon agent.`);
}

const file = join(dir, `${createHash('sha256').update(path).digest('hex').slice(0, 32)}.json`);
const held = read(file);
if (held && held.agent !== agent && Date.now() - held.at < LEASE_MS) {
  deny(`${path} est en cours de modification par ${held.type}. Travailler sur un autre fichier, ou signaler le conflit au Technical Lead.`);
}
if (!agent) process.exit(0);

const lease = JSON.stringify({ agent, type: input.agent_type ?? 'un sous-agent', path, at: Date.now() });
mkdirSync(dir, { recursive: true });
if (held) {
  writeFileSync(file, lease);
} else {
  try {
    // « wx » échoue si un autre agent vient de créer la réservation : pas de course possible.
    writeFileSync(file, lease, { flag: 'wx' });
  } catch {
    const winner = read(file);
    if (winner?.agent !== agent) deny(`${path} vient d'être pris par ${winner?.type ?? 'un autre agent'}.`);
  }
}
