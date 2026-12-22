import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from '../../../src/studio/loop';

function run(fps: number, seconds: number): { steps: number; x: number } {
  let x = 0;
  const loop = new FixedStepLoop({ update: (dt) => (x += 10 * dt), render: () => {} });
  for (let i = 0; i < fps * seconds; i += 1) loop.advance(1 / fps);
  return { steps: loop.steps, x };
}

describe('FixedStepLoop', () => {
  it('simule la même durée quel que soit le nombre d’images par seconde', () => {
    for (const fps of [30, 60, 75, 144]) {
      const { steps, x } = run(fps, 2);
      expect(Math.abs(steps - 120)).toBeLessThanOrEqual(1);
      expect(Math.abs(x - 20)).toBeLessThan(0.2);
    }
  });

  it('plafonne le rattrapage après un long gel et n’accumule pas de dette', () => {
    const loop = new FixedStepLoop({ maxSteps: 5, update: () => {}, render: () => {} });
    expect(loop.advance(10)).toBe(5);
    expect(loop.advance(1 / 60)).toBe(1);
  });

  it('fournit un alpha d’interpolation dans [0, 1[', () => {
    const alphas: number[] = [];
    const loop = new FixedStepLoop({ update: () => {}, render: (a) => alphas.push(a) });
    for (let i = 0; i < 100; i += 1) loop.advance(0.007);
    expect(Math.min(...alphas)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...alphas)).toBeLessThan(1);
  });
});
