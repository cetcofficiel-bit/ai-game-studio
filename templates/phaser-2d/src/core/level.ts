export const TILE = 48;

export interface Point {
  x: number;
  y: number;
}

export interface Level {
  name: string;
  width: number;
  height: number;
  /** Segments horizontaux de tuiles pleines : un seul corps physique par segment. */
  solids: { x: number; y: number; length: number }[];
  orbs: Point[];
  start: Point;
  exit: Point;
}

/**
 * Niveau en texte : `#` sol, `o` orbe, `S` départ, `E` sortie, `.` vide.
 * Lève une erreur explicite si le niveau est mal formé.
 */
export function parseLevel(name: string, rows: readonly string[]): Level {
  const width = rows[0]?.length ?? 0;
  const fail = (why: string): never => {
    throw new Error(`Niveau « ${name} » : ${why}`);
  };
  if (width === 0) fail('vide');
  const level: Omit<Level, 'start' | 'exit'> = { name, width, height: rows.length, solids: [], orbs: [] };
  const starts: Point[] = [];
  const exits: Point[] = [];

  rows.forEach((row, y) => {
    if (row.length !== width) fail(`ligne ${y + 1} de longueur ${row.length}, ${width} attendu`);
    [...row].forEach((char, x) => {
      if (char === '#') {
        const last = level.solids.at(-1);
        if (last && last.y === y && last.x + last.length === x) last.length += 1;
        else level.solids.push({ x, y, length: 1 });
      } else if (char === 'o') level.orbs.push({ x, y });
      else if (char === 'S') starts.push({ x, y });
      else if (char === 'E') exits.push({ x, y });
      else if (char !== '.') fail(`caractère inconnu « ${char} » ligne ${y + 1}`);
    });
  });
  const [start] = starts;
  const [exit] = exits;
  if (!start || starts.length !== 1) return fail('il faut exactement un départ S');
  if (!exit || exits.length !== 1) return fail('il faut exactement une sortie E');
  return { ...level, start, exit };
}
