import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/core/content';
import {
  apply,
  canBuild,
  capacity,
  catchUp,
  costOf,
  isSimState,
  newGame,
  ratesOf,
  tick,
  type SimState,
} from '../../src/core/sim';

const run = (s: SimState, seconds: number): SimState => {
  let next = s;
  for (let i = 0; i < seconds / RULES.tickSeconds; i += 1) next = tick(next);
  return next;
};

describe('simulation', () => {
  it('est déterministe : même graine, même partie', () => {
    expect(run(newGame(5), 120)).toEqual(run(newGame(5), 120));
  });

  it('produit selon les bâtiments et respecte la capacité', () => {
    expect(run(newGame(1), 10).resources.energy).toBeCloseTo(RULES.start.energy + 10);
    const full = run(newGame(1), 1000);
    expect(full.resources.energy).toBe(capacity(full));
  });

  it('ralentit les presses sans énergie, sans jamais passer sous zéro', () => {
    const start = newGame(1);
    let s: SimState = { ...start, buildings: { ...start.buildings, press: 4 } };
    for (let i = 0; i < 400; i += 1) {
      s = tick(s);
      expect(s.resources.energy).toBeGreaterThanOrEqual(0);
    }
    expect(ratesOf(s).efficiency).toBeLessThan(0.5);
    expect(ratesOf(s).parts).toBeGreaterThan(0);
  });

  it('fait payer, augmente le coût, et refuse un achat trop cher', () => {
    const before = newGame(1);
    const price = costOf(before, 'panel').parts!;
    const after = apply(before, { type: 'build', id: 'panel' });
    expect(after.resources.parts).toBe(before.resources.parts - price);
    expect(costOf(after, 'panel').parts).toBeGreaterThan(price);
    const poor: SimState = { ...before, resources: { energy: 0, parts: 0 } };
    expect(canBuild(poor, 'panel')).toBe(false);
    expect(apply(poor, { type: 'build', id: 'panel' })).toBe(poor);
  });

  it('déclenche un événement, l’applique, puis programme le suivant', () => {
    const s = run(newGame(1), RULES.eventEverySeconds);
    expect(s.eventId).not.toBeNull();
    const done = apply(s, { type: 'choose', index: 0 });
    expect(done.eventId).toBeNull();
    expect(done.nextEventAt).toBeGreaterThan(done.time);
    expect(apply(s, { type: 'choose', index: 99 })).toBe(s);
  });

  it('rattrape l’absence, avec un plafond', () => {
    const s = newGame(1);
    expect(catchUp(s, 30).time).toBe(30);
    expect(catchUp(s, 1e9).time).toBe(RULES.maxOfflineSeconds);
    expect(catchUp(s, -50).time).toBe(0);
    expect(isSimState(JSON.parse(JSON.stringify(catchUp(s, 30))))).toBe(true);
  });

  it('refuse un état invalide', () => {
    expect(isSimState(newGame(1))).toBe(true);
    expect(isSimState({ ...newGame(1), resources: { energy: NaN, parts: 1 } })).toBe(false);
    expect(isSimState({ ...newGame(1), eventId: 'inconnu' })).toBe(false);
    expect(isSimState(null)).toBe(false);
  });
});
