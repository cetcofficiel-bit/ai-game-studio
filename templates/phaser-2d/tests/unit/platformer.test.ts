import { describe, expect, it } from 'vitest';
import { newPlatformerState, PLATFORMER, stepPlatformer, type PlatformerInput } from '../../src/core/platformer';

const DT = 1 / 60;
const idle: PlatformerInput = { axis: 0, jumpPressed: false, jumpHeld: false };

/** Simule un saut depuis un sol à y = 0 ; renvoie la hauteur maximale. */
function jumpHeight(holdSteps: number): number {
  let s = newPlatformerState();
  let y = 0;
  let top = 0;
  for (let i = 0; i < 120; i += 1) {
    const held = i < holdSteps;
    s = stepPlatformer(s, { axis: 0, jumpPressed: i === 0, jumpHeld: held }, i === 0, DT);
    y += s.vy * DT;
    top = Math.min(top, y);
    if (y >= 0 && i > 0) break;
  }
  return -top;
}

describe('stepPlatformer', () => {
  it('atteint la vitesse de course puis s’arrête net', () => {
    let s = newPlatformerState();
    for (let i = 0; i < 12; i += 1) s = stepPlatformer(s, { ...idle, axis: 1 }, true, DT);
    expect(s.vx).toBe(PLATFORMER.runSpeed);
    for (let i = 0; i < 8; i += 1) s = stepPlatformer(s, idle, true, DT);
    expect(s.vx).toBe(0);
  });

  it('saute plus haut si le bouton est maintenu', () => {
    expect(jumpHeight(60)).toBeGreaterThan(jumpHeight(3) * 1.8);
  });

  it('accepte un saut juste après avoir quitté le bord, pas trop tard', () => {
    const jumpAfter = (steps: number): boolean => {
      let s: ReturnType<typeof stepPlatformer> = stepPlatformer(newPlatformerState(), idle, true, DT);
      for (let i = 0; i < steps; i += 1) s = stepPlatformer(s, idle, false, DT);
      return stepPlatformer(s, { ...idle, jumpPressed: true, jumpHeld: true }, false, DT).jumped;
    };
    expect(jumpAfter(3)).toBe(true);
    expect(jumpAfter(12)).toBe(false);
  });

  it('exécute à l’atterrissage un saut demandé juste avant', () => {
    let s = stepPlatformer(newPlatformerState(), { ...idle, jumpPressed: true, jumpHeld: true }, false, DT);
    expect(s.jumped).toBe(false);
    s = stepPlatformer(s, { ...idle, jumpHeld: true }, false, DT);
    s = stepPlatformer(s, { ...idle, jumpHeld: true }, true, DT);
    expect(s.jumped).toBe(true);
  });

  it('ne saute pas deux fois en l’air', () => {
    let s = stepPlatformer(newPlatformerState(), { axis: 0, jumpPressed: true, jumpHeld: true }, true, DT);
    s = stepPlatformer(s, { axis: 0, jumpPressed: true, jumpHeld: true }, false, DT);
    expect(s.jumped).toBe(false);
  });
});
