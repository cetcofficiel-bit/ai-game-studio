import { describe, expect, it } from 'vitest';
import { Rng, seedFromUrl } from '../../../src/studio/rng';

describe('Rng', () => {
  it('donne la même suite pour la même graine et reprend après sauvegarde', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
    const resumed = new Rng(a.getState());
    expect(resumed.next()).toBe(a.next());
  });

  it('respecte les bornes et couvre toutes les valeurs', () => {
    const rng = new Rng(1);
    const seen = new Set(Array.from({ length: 500 }, () => rng.int(1, 6)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('seedFromUrl', () => {
  it('lit la graine de l’adresse et ignore une valeur invalide', () => {
    expect(seedFromUrl('?seed=42')).toBe(42);
    expect(Number.isInteger(seedFromUrl('?seed=abc'))).toBe(true);
  });
});
