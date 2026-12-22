import { Client, type Room } from '@colyseus/sdk';
import { readCode, ROOM_NAME } from '../../shared/protocol';
import type { ArenaState } from '../../shared/schema';

export type ArenaConnection = Room<unknown, ArenaState>;

function serverUrl(): string {
  const configured = import.meta.env.VITE_SERVER_URL;
  if (configured) return configured;
  return `${location.protocol}//${location.hostname}:2567`;
}

export async function joinArena(name: string): Promise<ArenaConnection> {
  const client = new Client(serverUrl());
  // Adresse partagée entre amis : ?salle=mon-code
  const code = readCode(new URLSearchParams(location.search).get('salle'));
  const room = (await client.joinOrCreate(ROOM_NAME, { name, code })) as unknown as ArenaConnection;
  // Onglet fermé : départ volontaire, la place est libérée sans attendre le délai de reconnexion.
  window.addEventListener('pagehide', () => void room.leave(), { once: true });
  return room;
}
