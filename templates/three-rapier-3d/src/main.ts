import { initPhysics, PhysicsWorld, type Pose } from './core/world';
import { progressStore } from './progress';
import { Sfx } from './studio/audio';
import { ActionInput } from './studio/input';
import { FixedStepLoop } from './studio/loop';
import { CostMeter } from './studio/perf';
import './studio/studio.css';
import { exposeBridge } from './studio/test-bridge';
import { mountTouchControls } from './studio/touch';
import './style.css';
import { SceneView } from './view/scene';

type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'restart';
const app = document.getElementById('app')!;

async function main(): Promise<void> {
  await initPhysics();
  const input = new ActionInput<Action>(
    {
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
      jump: ['Space'],
      restart: ['KeyR'],
    },
    { left: [14], right: [15], up: [12], down: [13], jump: [0], restart: [9] },
  );
  input.attach();
  mountTouchControls(app, input, [
    { action: 'up', label: '▲', name: 'Avancer', side: 'left' },
    { action: 'down', label: '▼', name: 'Reculer', side: 'left' },
    { action: 'left', label: '◀', name: 'Gauche', side: 'left' },
    { action: 'right', label: '▶', name: 'Droite', side: 'left' },
    { action: 'jump', label: '⤒', name: 'Sauter', side: 'right' },
    { action: 'restart', label: '↻', name: 'Recommencer', side: 'right' },
  ]);
  const sfx = new Sfx();
  sfx.unlockOn();
  const hud = document.createElement('p');
  hud.className = 'hud';
  document.getElementById('loading')?.remove();
  app.append(hud);

  const progress = progressStore.load().data;
  const poses = (w: PhysicsWorld): Pose[] => [w.playerPose, ...w.cratePoses];
  let world = new PhysicsWorld();
  let current = poses(world);
  let previous = current;
  let facing = 0;
  const view = new SceneView(app, world.total);
  const cost = new CostMeter();

  const restart = (): void => {
    world.dispose();
    world = new PhysicsWorld();
    current = poses(world);
    previous = current;
    input.clear();
  };

  const loop = new FixedStepLoop({
    meter: cost,
    update: () => {
      const x = input.axis('left', 'right');
      const z = input.axis('up', 'down');
      if (x !== 0 || z !== 0) facing = Math.atan2(-x, -z);
      const before = { jumps: world.jumps, delivered: world.delivered, won: world.won };
      world.step({ x, z, jumpPressed: input.consumePressed('jump') });
      previous = current;
      current = poses(world);
      if (world.jumps > before.jumps) sfx.play({ from: 220, to: 440, duration: 0.12 });
      if (world.delivered > before.delivered) sfx.play({ from: 520, to: 780, duration: 0.2 });
      if (world.won && !before.won) {
        progress.wins += 1;
        progress.bestTime = Math.min(progress.bestTime ?? Infinity, world.time);
        progressStore.save(progress);
      }
    },
    render: (alpha, frameDt) => {
      input.pollGamepad();
      if (input.consumePressed('restart')) restart();
      view.render(previous, current, alpha, frameDt, facing);
      const best = progress.bestTime === null ? '' : ` · record ${progress.bestTime.toFixed(1)} s`;
      const text = world.won
        ? `Terminé en ${world.time.toFixed(1)} s ! R pour recommencer${best}`
        : `Caisses ${world.delivered}/${world.total} · ${world.time.toFixed(1)} s${best}`;
      // Écrire dans la page coûte cher : seulement si le texte change.
      if (hud.textContent !== text) hud.textContent = text;
    },
  });
  loop.start();
  exposeBridge({
    snapshot: () => ({
      player: world.playerPose.position,
      crates: world.cratePoses.map((p) => p.position),
      grounded: world.grounded,
      jumps: world.jumps,
      delivered: world.delivered,
      won: world.won,
      wins: progress.wins,
    }),
    perf: () => cost.report(),
  });
}

main().catch((error: unknown) => {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'fatal';
  message.textContent = 'Le jeu n’a pas pu démarrer. Il demande un navigateur récent avec WebGL 2 activé.';
  app.replaceChildren(message);
});
