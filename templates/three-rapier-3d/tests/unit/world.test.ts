import { beforeAll, describe, expect, it } from 'vitest';
import { GOAL, initPhysics, PhysicsWorld, TUNING, type Controls } from '../../src/core/world';

const still: Controls = { x: 0, z: 0, jumpPressed: false };
const run = (w: PhysicsWorld, steps: number, input: Partial<Controls> = {}): void => {
  for (let i = 0; i < steps; i += 1) w.step({ ...still, ...input });
};

beforeAll(() => initPhysics());

describe('PhysicsWorld', () => {
  it('pose le joueur au sol sans le faire vibrer', () => {
    const w = new PhysicsWorld();
    run(w, 60);
    const y = w.playerPose.position.y;
    run(w, 60);
    expect(w.grounded).toBe(true);
    expect(Math.abs(w.playerPose.position.y - y)).toBeLessThan(0.005);
    w.dispose();
  });

  it('ne va pas plus vite en diagonale', () => {
    const distance = (x: number, z: number): number => {
      const w = new PhysicsWorld();
      run(w, 30);
      const a = w.playerPose.position;
      run(w, 30, { x, z });
      const b = w.playerPose.position;
      w.dispose();
      return Math.hypot(b.x - a.x, b.z - a.z);
    };
    // 5 % : marge laissée au contrôleur de personnage de Rapier.
    expect(Math.abs(distance(1, 1) / distance(1, 0) - 1)).toBeLessThan(0.05);
  });

  it('saute à la hauteur prévue, une seule fois', () => {
    const w = new PhysicsWorld();
    run(w, 60);
    const ground = w.playerPose.position.y;
    w.step({ ...still, jumpPressed: true });
    let top = ground;
    for (let i = 0; i < 90; i += 1) {
      w.step({ ...still, jumpPressed: i === 15 });
      top = Math.max(top, w.playerPose.position.y);
    }
    const expected = TUNING.jumpSpeed ** 2 / (2 * -TUNING.gravity);
    expect(w.jumps).toBe(1);
    expect(Math.abs(top - ground - expected)).toBeLessThan(0.2);
    w.dispose();
  });

  it('ne traverse pas les murs', () => {
    const w = new PhysicsWorld();
    run(w, 600, { x: 1 });
    expect(w.playerPose.position.x).toBeLessThan(TUNING.floorSize / 2 - 0.5);
    w.dispose();
  });

  it('pousse une caisse jusque dans la zone, où elle reste stable', () => {
    const w = new PhysicsWorld();
    run(w, 30);
    for (let i = 0; i < 900 && w.delivered === 0; i += 1) w.step({ ...still, z: -1 });
    run(w, 60);
    const crate = w.cratePoses[0]!.position;
    expect(w.delivered).toBe(1);
    expect(w.won).toBe(false);
    expect(crate.y).toBeGreaterThan(0.4);
    expect(crate.y).toBeLessThan(0.8);
    w.dispose();
  });

  it('est déterministe', () => {
    const play = (): unknown => {
      const w = new PhysicsWorld();
      run(w, 40, { z: -1, x: -0.2 });
      run(w, 80, { z: -1 });
      const result = [w.playerPose, ...w.cratePoses];
      w.dispose();
      return result;
    };
    expect(play()).toEqual(play());
  });

  it('place la zone cible à l’intérieur de l’aire', () => {
    expect(Math.abs(GOAL.z) + GOAL.halfSize).toBeLessThan(TUNING.floorSize / 2);
  });
});
