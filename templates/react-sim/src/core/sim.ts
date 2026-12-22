import { Rng } from '../studio/rng';
import { BUILDINGS, EVENTS, RULES, type BuildingId, type Resource } from './content';

/** État complet de la partie : données simples, sauvegardables telles quelles. */
export interface SimState {
  time: number;
  resources: Record<Resource, number>;
  buildings: Record<BuildingId, number>;
  eventId: string | null;
  nextEventAt: number;
  rng: number;
}

export type Command = { type: 'build'; id: BuildingId } | { type: 'choose'; index: number };

const RESOURCES: readonly Resource[] = ['energy', 'parts'];
const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

export function newGame(seed: number): SimState {
  return {
    time: 0,
    resources: { ...RULES.start },
    buildings: { panel: 1, press: 0, depot: 0 },
    eventId: null,
    nextEventAt: RULES.eventEverySeconds,
    rng: seed >>> 0,
  };
}

export const capacity = (s: SimState): number =>
  RULES.baseStorage + BUILDING_IDS.reduce((sum, id) => sum + s.buildings[id] * (BUILDINGS[id].storage ?? 0), 0);

export function costOf(s: SimState, id: BuildingId): Partial<Record<Resource, number>> {
  const { cost, growth } = BUILDINGS[id];
  const factor = growth ** s.buildings[id];
  return Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.ceil(n * factor)]));
}

const canPay = (s: SimState, cost: Partial<Record<Resource, number>>): boolean =>
  RESOURCES.every((r) => s.resources[r] >= (cost[r] ?? 0));

export const canBuild = (s: SimState, id: BuildingId): boolean => canPay(s, costOf(s, id));

export function canChoose(s: SimState, index: number): boolean {
  const choice = EVENTS.find((e) => e.id === s.eventId)?.choices[index];
  return choice !== undefined && RESOURCES.every((r) => s.resources[r] + (choice.effects[r] ?? 0) >= 0);
}

/** Production nette par seconde, en tenant compte du manque d'énergie. */
export function ratesOf(s: SimState): Record<Resource, number> & { efficiency: number } {
  let produced = 0;
  let consumed = 0;
  for (const id of BUILDING_IDS) {
    const energy = (BUILDINGS[id].rates.energy ?? 0) * s.buildings[id];
    if (energy >= 0) produced += energy;
    else consumed -= energy;
  }
  // Stock vide : les consommateurs tournent au ralenti, l'énergie ne devient jamais négative.
  const available = produced + s.resources.energy / RULES.tickSeconds;
  const efficiency = consumed === 0 ? 1 : Math.min(1, available / consumed);
  const parts = BUILDING_IDS.reduce((sum, id) => {
    const def = BUILDINGS[id].rates;
    const factor = (def.energy ?? 0) < 0 ? efficiency : 1;
    return sum + (def.parts ?? 0) * s.buildings[id] * factor;
  }, 0);
  return { energy: produced - consumed * efficiency, parts, efficiency };
}

/** Un pas de simulation de durée fixe. Fonction pure. */
export function tick(s: SimState): SimState {
  const dt = RULES.tickSeconds;
  const rates = ratesOf(s);
  const cap = capacity(s);
  const resources = { ...s.resources };
  for (const r of RESOURCES) resources[r] = clamp(resources[r] + rates[r] * dt, 0, cap);
  const next: SimState = { ...s, resources, time: s.time + dt };
  if (next.eventId === null && next.time >= next.nextEventAt) {
    const rng = new Rng(next.rng);
    next.eventId = rng.pick(EVENTS).id;
    next.rng = rng.getState();
  }
  return next;
}

/** Applique une décision du joueur. Une commande impossible laisse l'état inchangé. */
export function apply(s: SimState, command: Command): SimState {
  if (command.type === 'build') {
    if (!canBuild(s, command.id)) return s;
    const resources = add(s, costOf(s, command.id), -1);
    return { ...s, resources, buildings: { ...s.buildings, [command.id]: s.buildings[command.id] + 1 } };
  }
  const choice = EVENTS.find((e) => e.id === s.eventId)?.choices[command.index];
  if (!choice || !canChoose(s, command.index)) return s;
  return {
    ...s,
    resources: add(s, choice.effects, 1),
    eventId: null,
    nextEventAt: s.time + RULES.eventEverySeconds,
  };
}

/** Rattrape le temps passé hors du jeu, plafonné, sans événement pendant l'absence. */
export function catchUp(s: SimState, seconds: number): SimState {
  const ticks = Math.floor(Math.min(Math.max(0, seconds), RULES.maxOfflineSeconds) / RULES.tickSeconds);
  let next: SimState = { ...s, nextEventAt: Infinity };
  for (let i = 0; i < ticks; i += 1) next = tick(next);
  return { ...next, eventId: s.eventId, nextEventAt: Math.max(s.nextEventAt, next.time + 10) };
}

export function isSimState(data: unknown): data is SimState {
  if (typeof data !== 'object' || data === null) return false;
  const s = data as SimState;
  const amount = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  return (
    amount(s.time) &&
    amount(s.nextEventAt) &&
    amount(s.rng) &&
    (s.eventId === null || EVENTS.some((e) => e.id === s.eventId)) &&
    typeof s.resources === 'object' &&
    s.resources !== null &&
    RESOURCES.every((r) => amount(s.resources[r])) &&
    typeof s.buildings === 'object' &&
    s.buildings !== null &&
    BUILDING_IDS.every((id) => Number.isInteger(s.buildings[id]) && s.buildings[id] >= 0)
  );
}

function add(s: SimState, delta: Partial<Record<Resource, number>>, sign: 1 | -1): Record<Resource, number> {
  const cap = capacity(s);
  const result = { ...s.resources };
  for (const r of RESOURCES) result[r] = clamp(result[r] + sign * (delta[r] ?? 0), 0, cap);
  return result;
}

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
