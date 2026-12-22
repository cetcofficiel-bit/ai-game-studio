import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME } from '../shared/protocol';
import { ArenaRoom } from './ArenaRoom';

export function createGameServer(): Server {
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ pingInterval: 5000, pingMaxRetries: 3, maxPayload: 4096 }),
  });
  server.define(ROOM_NAME, ArenaRoom).filterBy(['code']);
  return server;
}
