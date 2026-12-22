import { describe, expect, it } from 'vitest';
import { parseLevel, TILE } from '../../src/core/level';
import { PLATFORMER } from '../../src/core/platformer';
import { demoLevel } from '../../src/levels/demo';

describe('niveaux', () => {
  it('lit la salle d’essai et regroupe les tuiles voisines', () => {
    expect(demoLevel.orbs).toHaveLength(3);
    expect(demoLevel.solids).toContainEqual({ x: 0, y: 10, length: 16 });
  });

  it('refuse un niveau mal formé avec un message précis', () => {
    expect(() => parseLevel('a', ['S.E', '##'])).toThrow('ligne 2');
    expect(() => parseLevel('b', ['..E'])).toThrow('départ');
    expect(() => parseLevel('c', ['S?E'])).toThrow('« ? »');
  });

  it('place chaque orbe à portée de saut d’une plateforme', () => {
    const reach = PLATFORMER.jumpSpeed ** 2 / (2 * PLATFORMER.gravity) / TILE;
    for (const orb of demoLevel.orbs) {
      const below = demoLevel.solids.filter((s) => s.y > orb.y && orb.x >= s.x - 3 && orb.x < s.x + s.length + 3);
      expect(Math.min(...below.map((s) => s.y - 1 - orb.y))).toBeLessThanOrEqual(reach);
    }
  });
});
