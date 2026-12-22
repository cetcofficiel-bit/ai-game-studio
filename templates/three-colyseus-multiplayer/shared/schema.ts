import { schema, t, type SchemaType } from '@colyseus/schema';

export const Player = schema(
  {
    name: t.string(),
    // float64 : la prédiction du client doit retomber exactement sur la valeur du serveur.
    x: t.float64(),
    z: t.float64(),
    score: t.uint16(),
    color: t.uint8(),
    connected: t.boolean(),
    lastSeq: t.number(),
  },
  'Player',
);
export type Player = SchemaType<typeof Player>;

export const Orb = schema({ x: t.float32(), z: t.float32() }, 'Orb');
export type Orb = SchemaType<typeof Orb>;

export const ArenaState = schema({ players: t.map(Player), orbs: t.array(Orb) }, 'ArenaState');
export type ArenaState = SchemaType<typeof ArenaState>;
