import { Client, type Room } from '@colyseus/sdk';
import type { Server } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createGameServer } from '../../server/app';
import { ROOM_NAME, RULES } from '../../shared/protocol';
import type { ArenaState } from '../../shared/schema';

const PORT = 20_000 + Math.floor(Math.random() * 20_000);
type Arena = Room<unknown, ArenaState>;
let server: Server;

beforeAll(async () => {
  server = createGameServer();
  await server.listen(PORT);
});
afterAll(() => server.gracefullyShutdown(false));

const join = async (name: unknown, code = ''): Promise<Arena> => {
  const client = new Client(`http://localhost:${PORT}`);
  const room = (await client.joinOrCreate(ROOM_NAME, { name, code })) as unknown as Arena;
  await vi.waitFor(() => expect(room.state.players?.get(room.sessionId)).toBeDefined());
  return room;
};
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('ArenaRoom, avec de vraies connexions', () => {
  it('réunit deux joueurs et retire celui qui part', async () => {
    const a = await join('Ana');
    const b = await join('Bo');
    await vi.waitFor(() => expect(a.state.players.size).toBe(2));
    expect(a.state.players.get(b.sessionId)?.name).toBe('Bo');
    await b.leave();
    await vi.waitFor(() => expect(a.state.players.size).toBe(1));
    await a.leave();
  });

  it('déplace le joueur, sans dépasser la vitesse permise même en envoyant trop de commandes', async () => {
    const a = await join('Tricheur');
    const me = a.state.players.get(a.sessionId)!;
    const start = me.x;
    // Vers le bord le plus éloigné : au moins 12 m libres, plus que la distance permise en une seconde.
    const x = start > 0 ? -999 : 999;
    const began = performance.now();
    for (let seq = 1; seq <= 60; seq += 1) {
      a.send('move', { seq, x, z: 0 });
      if (seq % 2 === 0) await wait(1000 / RULES.tickRate);
    }
    const seconds = (performance.now() - began) / 1000;
    const travelled = Math.abs(me.x - start);
    expect(travelled).toBeGreaterThan(RULES.speed * 0.7);
    expect(travelled).toBeLessThan(RULES.speed * (seconds + (RULES.maxCredit + 2) / RULES.tickRate));
    await a.leave();
  });

  it('garde la place d’un joueur coupé, qui retrouve sa partie', async () => {
    const a = await join('Ana');
    const b = await join('Bo');
    const token = b.reconnectionToken;
    await b.leave(false);
    await vi.waitFor(() => expect(a.state.players.get(b.sessionId)?.connected).toBe(false));
    const back = (await new Client(`http://localhost:${PORT}`).reconnect(token)) as unknown as Arena;
    expect(back.sessionId).toBe(b.sessionId);
    await vi.waitFor(() => expect(a.state.players.get(b.sessionId)?.connected).toBe(true));
    await back.leave();
    await a.leave();
  });

  it('sépare les salles par code', async () => {
    const [a, b, c] = await Promise.all([join('A', 'rouge'), join('B', 'bleu'), join('C', 'rouge')]);
    expect(a.roomId).not.toBe(b.roomId);
    expect(a.roomId).toBe(c.roomId);
    await Promise.all([a.leave(), b.leave(), c.leave()]);
  });

  it('survit à des messages malformés', async () => {
    const a = await join(null);
    const me = a.state.players.get(a.sessionId)!;
    const before = me.x;
    for (const bad of [null, 'x', { seq: 'a' }, { seq: 1, x: null, z: 0 }]) a.send('move', bad);
    await wait(150);
    expect(me.x).toBe(before);
    expect(me.name).toBe('Joueur');
    await a.leave();
  });
});
