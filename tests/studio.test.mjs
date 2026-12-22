import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { listFiles, STUDIO, TEMPLATES } from '../scripts/lib.mjs';

const root = mkdtempSync(join(tmpdir(), 'studio-test-'));
after(() => rmSync(root, { recursive: true, force: true }));
const run = (command, args, options = {}) => spawnSync(command, args, { encoding: 'utf8', ...options });
const script = (name, ...args) => run(process.execPath, [join(STUDIO, 'scripts', name), ...args]);
const create = (slug, ...args) => {
  const out = join(root, slug);
  const result = script('create-game.mjs', slug, '-o', out, '--no-git', ...args);
  return { out, ...result };
};

describe('create-game', () => {
  for (const template of TEMPLATES) {
    test(`crée un jeu complet depuis ${template}`, () => {
      const { out, status, stderr } = create(`jeu-${template}`, '-t', template, '--title', 'L’île perdue');
      assert.equal(status, 0, stderr);
      for (const f of ['CLAUDE.md', 'docs/GDD.md', 'docs/QA-REPORT.md', '.studio.json', '.claude/settings.json', '.claude/rules/engine.md', '.claude/skills/game-analyzer/SKILL.md', '.github/workflows/ci.yml', 'src/studio/loop.ts'])
        assert.ok(existsSync(join(out, f)), f);
      assert.ok(!existsSync(join(out, 'CLAUDE.template.md')));
      const left = listFiles(out).filter((f) => /__(GAME_SLUG|GAME_TITLE|TEMPLATE)__/.test(readFileSync(join(out, f), 'utf8')));
      assert.deepEqual(left, [], 'jetons non remplacés');
      assert.equal(JSON.parse(readFileSync(join(out, 'package-lock.json'), 'utf8')).name, `jeu-${template}`);
      assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /L’île perdue/);
    });
  }

  test('refuse un nom, un titre, un modèle ou un dossier invalide', () => {
    assert.equal(create('Mauvais Nom', '-t', 'phaser-2d').status, 1);
    assert.equal(create('ok', '-t', 'unity').status, 1);
    assert.equal(create('ok', '-t', 'phaser-2d', '--title', '<script>').status, 1);
    assert.equal(create('ok', '-t', 'phaser-2d', '--title', "l'ile").status, 1);
    assert.equal(script('create-game.mjs', 'ok', '-t', 'phaser-2d', '-o', join(STUDIO, 'jeu')).status, 1);
    mkdirSync(join(root, 'plein'));
    writeFileSync(join(root, 'plein/important.txt'), 'x');
    assert.equal(create('plein', '-t', 'phaser-2d').status, 1);
    assert.deepEqual(readdirSync(join(root, 'plein')), ['important.txt']);
  });

  test('prépare les branches main et develop dans un dépôt cloné vide', () => {
    const out = join(root, 'depot');
    execFileSync('git', ['init', '-q', '-b', 'main', out]);
    const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
    const result = run(process.execPath, [join(STUDIO, 'scripts/create-game.mjs'), 'depot', '-t', 'react-sim', '-o', out], { env });
    assert.equal(result.status, 0, result.stderr);
    const branches = execFileSync('git', ['-C', out, 'branch', '--format=%(refname:short)'], { encoding: 'utf8' });
    assert.deepEqual(branches.trim().split('\n').sort(), ['develop', 'main']);
    assert.equal(execFileSync('git', ['-C', out, 'status', '--porcelain'], { encoding: 'utf8' }), '');
  });
});

test('sync-game met à jour, conserve les modifications locales et respecte --dry-run', () => {
  const { out } = create('synchro', '-t', 'phaser-2d');
  const manifestPath = join(out, '.studio.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  // Simule un fichier venu d'une ancienne version de l'atelier.
  const old = 'src/studio/rng.ts';
  writeFileSync(join(out, old), 'ancienne version');
  manifest.files[old] = execFileSync('sha256sum', [join(out, old)], { encoding: 'utf8' }).split(' ')[0];
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const edited = 'src/studio/audio.ts';
  writeFileSync(join(out, edited), 'modifié dans le jeu');
  rmSync(join(out, '.claude/rules/git.md'));

  assert.match(script('sync-game.mjs', out, '--dry-run').stdout, /rng\.ts/);
  assert.equal(readFileSync(join(out, old), 'utf8'), 'ancienne version');

  const result = script('sync-game.mjs', out);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(out, old), 'utf8'), readFileSync(join(STUDIO, 'templates/_shared', old), 'utf8'));
  assert.equal(readFileSync(join(out, edited), 'utf8'), 'modifié dans le jeu');
  assert.ok(!existsSync(join(out, '.claude/rules/git.md')), 'suppression volontaire respectée');
  assert.match(result.stdout, /conservé[\s\S]*audio\.ts/);
  assert.match(script('sync-game.mjs', out).stdout, /audio\.ts/, 'le conflit reste signalé');
  assert.equal(script('sync-game.mjs', out, '--force').status, 0);
  assert.match(script('sync-game.mjs', out).stdout, /Déjà à jour/);
});

describe('hook file-lease', () => {
  const project = join(root, 'projet');
  mkdirSync(project, { recursive: true });
  const env = { ...process.env, CLAUDE_PROJECT_DIR: project };
  const hookPath = join(STUDIO, '.claude/hooks/file-lease.mjs');
  const payload = (file, agent_id, agent_type) =>
    JSON.stringify({ hook_event_name: 'PreToolUse', cwd: project, tool_name: 'Edit', tool_input: { file_path: join(project, file) }, agent_id, agent_type });
  const edit = (...args) => {
    const { status, stdout, stderr } = run(process.execPath, [hookPath], { env, input: payload(...args) });
    assert.equal(status, 0, stderr);
    return stdout ? JSON.parse(stdout).hookSpecificOutput : null;
  };
  const stop = (agent_id) =>
    run(process.execPath, [hookPath], { env, input: JSON.stringify({ hook_event_name: 'SubagentStop', cwd: project, agent_id }) });

  test('réserve un fichier, refuse les autres, libère à la fin', () => {
    assert.equal(edit('src/a.ts', 'A', 'gameplay-developer'), null);
    assert.equal(edit('src/a.ts', 'A', 'gameplay-developer'), null);
    const refused = edit('src/a.ts', 'B', 'visual-developer');
    assert.equal(refused.permissionDecision, 'deny');
    assert.match(refused.permissionDecisionReason, /gameplay-developer/);
    assert.equal(edit('src/a.ts').permissionDecision, 'deny', 'session principale aussi');
    assert.equal(edit('src/b.ts', 'B', 'visual-developer'), null);
    stop('A');
    assert.equal(edit('src/a.ts', 'B', 'visual-developer'), null);
    stop('B');
  });

  test('la session principale écrit sans réserver', () => {
    assert.equal(edit('src/c.ts'), null);
    assert.equal(edit('src/c.ts', 'A', 'gameplay-developer'), null);
    stop('A');
  });

  test('limite l’analyste et le testeur à leur domaine', () => {
    assert.equal(edit('src/x.ts', 'Q', 'qa-tester').permissionDecision, 'deny');
    assert.equal(edit('tests/e2e/x.spec.ts', 'Q', 'qa-tester'), null);
    assert.equal(edit('docs/GDD.md', 'Q', 'qa-tester').permissionDecision, 'deny');
    assert.equal(edit('docs/GDD.md', 'G', 'game-analyst'), null);
    assert.equal(edit('src/x.ts', 'G', 'game-analyst').permissionDecision, 'deny');
  });

  test('un seul gagnant quand huit agents visent le même fichier en même temps', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        new Promise((resolve) => {
          const child = spawn(process.execPath, [hookPath], { env });
          let out = '';
          child.stdout.on('data', (d) => (out += d));
          child.on('close', () => resolve(out === ''));
          child.stdin.end(payload('src/course.ts', `agent-${i}`, 'gameplay-developer'));
        }),
      ),
    );
    assert.equal(results.filter(Boolean).length, 1);
  });
});

test('hook session-start : inactif hors du cloud et sans verrou de dépendances', () => {
  const hook = join(STUDIO, '.claude/hooks/session-start.sh');
  const local = { ...process.env, CLAUDE_PROJECT_DIR: root };
  delete local.CLAUDE_CODE_REMOTE;
  assert.equal(run(hook, [], { env: local }).status, 0);
  assert.equal(run(hook, [], { env: { ...local, CLAUDE_CODE_REMOTE: 'true' } }).status, 0);
  assert.ok(!existsSync(join(root, 'node_modules')));
});

describe('contrôles livrés avec les jeux', () => {
  const tools = join(STUDIO, 'templates/_shared/scripts/studio');

  test('check-assets refuse un fichier non déclaré ou une licence interdite', () => {
    const dir = join(root, 'assets');
    mkdirSync(join(dir, 'public'), { recursive: true });
    writeFileSync(join(dir, 'public/a.png'), 'x');
    const check = (assets) => {
      writeFileSync(join(dir, 'assets.manifest.json'), JSON.stringify({ assets }));
      return run(process.execPath, [join(tools, 'check-assets.mjs')], { cwd: dir });
    };
    const base = { path: 'public/a.png', author: 'Zoé' };
    assert.match(check([]).stderr, /absent de/);
    assert.match(check([{ ...base, license: 'CC-BY-NC-4.0', source: 'https://x.y' }]).stderr, /non autorisée/);
    assert.match(check([{ ...base, license: 'CC-BY-4.0', source: 'https://x.y' }]).stderr, /crédit/);
    assert.match(check([{ ...base, license: 'CC0-1.0' }]).stderr, /source/);
    assert.equal(check([{ ...base, license: 'original' }]).status, 0);
  });

  test('check-budget refuse un build trop lourd ou contenant le pont de test', () => {
    const dir = join(root, 'budget');
    mkdirSync(join(dir, 'dist'), { recursive: true });
    const check = (code, codeGzipKb) => {
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ studio: { budget: { codeGzipKb, totalMb: 1 } } }));
      writeFileSync(join(dir, 'dist/a.js'), code);
      return run(process.execPath, [join(tools, 'check-budget.mjs')], { cwd: dir });
    };
    assert.equal(check('let a=1', 1).status, 0);
    assert.match(check('window.__GAME__={}', 1).stderr, /pont de test/);
    assert.match(check('let a=1', 0.001).stderr, /code compressé/);
  });

  test('deploy-pages publie, conserve les autres versions, supprime une préversion', () => {
    const remote = join(root, 'pages.git');
    execFileSync('git', ['init', '-q', '--bare', remote]);
    const env = { ...process.env, PAGES_REMOTE: remote, GIT_CONFIG_GLOBAL: '/dev/null' };
    const deploy = (...args) => run(join(tools, 'deploy-pages.sh'), args, { env, cwd: root });
    const site = (name) => {
      const dir = join(root, `site-${name}`);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'index.html'), name);
      writeFileSync(join(dir, `${name}.js`), name);
      return dir;
    };
    const tree = () => execFileSync('git', ['-C', remote, 'ls-tree', '-r', '--name-only', 'gh-pages'], { encoding: 'utf8' }).trim().split('\n').sort();

    for (const args of [['publish', site('pr'), 'previews/pr-3'], ['publish', site('v1'), '.'], ['publish', site('dev'), 'develop'], ['publish', site('v2'), '.']]) {
      const r = deploy(...args);
      assert.equal(r.status, 0, r.stderr);
    }
    assert.deepEqual(tree(), ['.nojekyll', 'develop/dev.js', 'develop/index.html', 'index.html', 'previews/pr-3/index.html', 'previews/pr-3/pr.js', 'v2.js']);
    assert.equal(deploy('remove', 'previews/pr-3').status, 0);
    assert.ok(!tree().some((f) => f.startsWith('previews')));
    assert.match(deploy('remove', 'previews/pr-3').stdout, /Rien à publier/);
    assert.equal(deploy('publish', site('x'), '../evil').status, 2);
  });
});

test('la validation de l’atelier passe', () => {
  const r = script('validate-studio.mjs');
  assert.equal(r.status, 0, r.stderr);
});
