import { describe, expect, it } from 'vitest';
import { move, readCode, readInput, readName, RULES, TICK } from '../../shared/protocol';
import { Interpolator } from '../../src/net/interpolation';
import { Prediction } from '../../src/net/prediction';

describe('protocole', () => {
  it('rejette les entrées invalides et borne les autres', () => {
    for (const bad of [null, 'x', {}, { seq: 1, x: NaN, z: 0 }, { seq: 1.5, x: 0, z: 0 }, { seq: 1, x: '1', z: 0 }])
      expect(readInput(bad)).toBeNull();
    expect(readInput({ seq: 1, x: 500, z: -500 })).toEqual({ seq: 1, x: 1, z: -1 });
  });

  it('nettoie les pseudos', () => {
    expect(readName('<b>Zoé</b>')).toBe('bZoéb');
    expect(readName('  ')).toBe('Joueur');
    expect(readName({})).toBe('Joueur');
    expect(readName('a'.repeat(50))).toHaveLength(16);
  });

  it('nettoie les codes de salle', () => {
    expect(readCode('Mon Code!')).toBe('moncode');
    expect(readCode(null)).toBe('');
  });

  it('borne la vitesse, diagonale comprise, et l’arène', () => {
    const p = move({ x: 0, z: 0 }, { x: 1, z: 1 });
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(RULES.speed * TICK);
    expect(move({ x: RULES.arenaHalf, z: 0 }, { x: 1, z: 0 }).x).toBe(RULES.arenaHalf);
  });
});

describe('réseau côté client', () => {
  it('prédit puis retombe sur la position du serveur', () => {
    const client = new Prediction({ x: 0, z: 0 });
    let server = { x: 0, z: 0 };
    const sent = Array.from({ length: 10 }, () => client.push(1, 0));
    for (const input of sent.slice(0, 6)) server = move(server, input);
    const predicted = { ...client.position };
    client.reconcile(server, 6);
    expect(client.waiting).toBe(4);
    expect(client.position.x).toBeCloseTo(predicted.x, 10);
  });

  it('interpole entre deux états et tient la dernière position', () => {
    const it_ = new Interpolator(100);
    expect(it_.at(0)).toBeNull();
    it_.push({ x: 0, z: 0 }, 1000);
    it_.push({ x: 10, z: 0 }, 1100);
    expect(it_.at(1150)?.x).toBeCloseTo(5);
    expect(it_.at(5000)?.x).toBe(10);
  });
});
