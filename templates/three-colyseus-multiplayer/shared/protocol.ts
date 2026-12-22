/** Règles communes au client et au serveur. Aucun import de navigateur ni de Node. */
export const ROOM_NAME = 'arena';

export const RULES = {
  tickRate: 30,
  maxPlayers: 8,
  arenaHalf: 12,
  speed: 7,
  orbCount: 6,
  pickupRadius: 0.9,
  /** Commandes en attente acceptées par joueur : au-delà, elles sont ignorées. */
  maxQueuedInputs: 10,
  /** Retard rattrapable, en pas : absorbe la gigue du réseau sans permettre d'accélérer. */
  maxCredit: 6,
  reconnectSeconds: 20,
} as const;

export const TICK = 1 / RULES.tickRate;

export interface MoveInput {
  /** Numéro croissant : le serveur renvoie le dernier traité. */
  seq: number;
  x: number;
  z: number;
}

export interface Position {
  x: number;
  z: number;
}

/** Contrôle toute donnée reçue d'un client. Null si elle est invalide. */
export function readInput(raw: unknown): MoveInput | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { seq, x, z } = raw as Partial<MoveInput>;
  if (!Number.isSafeInteger(seq) || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { seq: seq as number, x: clamp(x as number, 1), z: clamp(z as number, 1) };
}

export function readName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  // Lettres, chiffres, espace, tiret : pas de caractères invisibles ni de balises.
  return (
    text
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .slice(0, 16) || 'Joueur'
  );
}

/** Code de salle : deux joueurs avec le même code se retrouvent ensemble. Vide = partie publique. */
export function readCode(raw: unknown): string {
  return typeof raw === 'string'
    ? raw
        .replace(/[^a-z0-9-]/gi, '')
        .slice(0, 24)
        .toLowerCase()
    : '';
}

/** Un pas de déplacement. Le client et le serveur exécutent exactement ce code. */
export function move(p: Position, input: Pick<MoveInput, 'x' | 'z'>): Position {
  const length = Math.hypot(input.x, input.z);
  const scale = length > 1 ? 1 / length : 1;
  const step = RULES.speed * TICK * scale;
  return { x: clamp(p.x + input.x * step, RULES.arenaHalf), z: clamp(p.z + input.z * step, RULES.arenaHalf) };
}

const clamp = (n: number, limit: number): number => Math.max(-limit, Math.min(limit, n));
