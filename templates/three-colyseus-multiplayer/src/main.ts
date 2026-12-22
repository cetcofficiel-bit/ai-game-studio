import { RULES, type Position } from '../shared/protocol';
import { joinArena, type ArenaConnection } from './net/connection';
import { Interpolator } from './net/interpolation';
import { Prediction } from './net/prediction';
import { ActionInput } from './studio/input';
import { FixedStepLoop } from './studio/loop';
import { CostMeter } from './studio/perf';
import { SaveStore, saveKey } from './studio/save';
import './studio/studio.css';
import { exposeBridge } from './studio/test-bridge';
import { mountTouchControls } from './studio/touch';
import './style.css';
import { SceneView } from './view/scene';

type Action = 'left' | 'right' | 'up' | 'down';
const app = document.getElementById('app')!;
const profile = new SaveStore<{ name: string }>({
  key: saveKey('profile'),
  version: 1,
  defaults: () => ({ name: '' }),
  validate: (d): d is { name: string } =>
    typeof d === 'object' && d !== null && typeof (d as { name: unknown }).name === 'string',
});

function showJoin(): void {
  const form = document.createElement('form');
  form.className = 'join';
  form.innerHTML = `
    <h1>__GAME_TITLE__</h1>
    <label for="name">Votre pseudo</label>
    <input id="name" maxlength="16" autocomplete="nickname" />
    <button>Jouer</button>
    <p role="alert"></p>`;
  const name = form.querySelector('input')!;
  const button = form.querySelector('button')!;
  const alert = form.querySelector('[role=alert]')!;
  name.value = profile.load().data.name;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    button.disabled = true;
    alert.textContent = '';
    joinArena(name.value)
      .then((room) => {
        profile.save({ name: name.value });
        form.remove();
        play(room);
      })
      .catch(() => {
        alert.textContent = 'Serveur injoignable. Réessayez dans un instant.';
        button.disabled = false;
      });
  });
  app.append(form);
  exposeBridge({ snapshot: () => ({ screen: 'join' }) });
}

function play(room: ArenaConnection): void {
  const input = new ActionInput<Action>(
    {
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
    },
    { left: [14], right: [15], up: [12], down: [13] },
  );
  const detachInput = input.attach();
  const unmountTouch = mountTouchControls(app, input, [
    { action: 'up', label: '▲', name: 'Avancer', side: 'left' },
    { action: 'down', label: '▼', name: 'Reculer', side: 'left' },
    { action: 'left', label: '◀', name: 'Gauche', side: 'right' },
    { action: 'right', label: '▶', name: 'Droite', side: 'right' },
  ]);
  const scores = document.createElement('ol');
  scores.className = 'hud scores';
  app.append(scores);

  const view = new SceneView(app);
  const cost = new CostMeter();
  const remotes = new Map<string, Interpolator>();
  let prediction: Prediction | null = null;
  let previous: Position = { x: 0, z: 0 };
  let status = 'connected';
  let scoresKey = '';

  const publishToTests = (): void => {
    exposeBridge({
      snapshot: () => ({
        screen: 'play',
        status,
        id: room.sessionId,
        local: prediction?.position ?? null,
        waiting: prediction?.waiting ?? 0,
        orbs: [...room.state.orbs].map((o) => ({ x: o.x, z: o.z })),
        players: [...room.state.players.entries()].map(([id, p]) => ({
          id,
          name: p.name,
          x: p.x,
          z: p.z,
          score: p.score,
        })),
      }),
      perf: () => cost.report(),
    });
  };

  const onState = (): void => {
    const now = performance.now();
    room.state.players.forEach((player, id) => {
      if (id === room.sessionId) {
        if (!prediction) {
          // Le premier état arrive après la connexion : rien n'est lisible avant.
          prediction = new Prediction(player);
          previous = prediction.position;
          publishToTests();
        }
        prediction.reconcile(player, player.lastSeq);
      } else {
        const remote = remotes.get(id) ?? new Interpolator();
        remote.push(player, now);
        remotes.set(id, remote);
      }
    });
    for (const id of remotes.keys()) if (!room.state.players.has(id)) remotes.delete(id);
  };
  room.onStateChange(onState);

  const updateScores = (): void => {
    const rows = [...room.state.players.entries()].sort(([, a], [, b]) => b.score - a.score);
    const key = status + rows.map(([, p]) => `${p.name}|${p.score}|${p.connected}`).join('/');
    if (key === scoresKey) return;
    scoresKey = key;
    const items = rows.map(([id, p]) => {
      const li = document.createElement('li');
      li.textContent = `${p.name}${id === room.sessionId ? ' (vous)' : ''} : ${p.score}`;
      li.classList.toggle('is-away', !p.connected);
      return li;
    });
    if (status === 'reconnecting') {
      const li = document.createElement('li');
      li.textContent = 'Connexion perdue, nouvelle tentative…';
      items.unshift(li);
    }
    scores.replaceChildren(...items);
  };

  const loop = new FixedStepLoop({
    stepHz: RULES.tickRate,
    meter: cost,
    update: () => {
      if (!prediction || status !== 'connected') return;
      previous = prediction.position;
      const x = input.axis('left', 'right');
      const z = input.axis('up', 'down');
      if (x !== 0 || z !== 0) room.send('move', prediction.push(x, z));
    },
    render: (alpha, frameDt) => {
      input.pollGamepad();
      if (!prediction) return;
      const now = performance.now();
      const local = {
        x: previous.x + (prediction.position.x - previous.x) * alpha,
        z: previous.z + (prediction.position.z - previous.z) * alpha,
      };
      const players = [...room.state.players.entries()].map(([id, p]) => {
        const at = id === room.sessionId ? local : (remotes.get(id)?.at(now) ?? p);
        return { id, x: at.x, z: at.z, color: p.color, connected: p.connected };
      });
      view.render(players, [...room.state.orbs], room.sessionId, now / 1000, frameDt);
      updateScores();
    },
  });
  loop.start();

  room.onDrop(() => (status = 'reconnecting'));
  room.onReconnect(() => (status = 'connected'));
  room.onLeave(() => {
    loop.stop();
    detachInput();
    unmountTouch();
    app.replaceChildren();
    showJoin();
  });
}

showJoin();
