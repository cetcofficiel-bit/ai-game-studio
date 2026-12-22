/** Contenu du jeu, séparé des règles : équilibrer = modifier ce fichier. */
export type Resource = 'energy' | 'parts';
export type BuildingId = 'panel' | 'press' | 'depot';

export interface BuildingDef {
  name: string;
  description: string;
  cost: Partial<Record<Resource, number>>;
  /** Coût multiplié par ce facteur à chaque exemplaire construit. */
  growth: number;
  /** Production par seconde et par exemplaire ; négatif = consommation. */
  rates: Partial<Record<Resource, number>>;
  storage?: number;
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  panel: {
    name: 'Panneau',
    description: 'Produit de l’énergie.',
    cost: { parts: 10 },
    growth: 1.25,
    rates: { energy: 1 },
  },
  press: {
    name: 'Presse',
    description: 'Consomme de l’énergie pour produire des pièces.',
    cost: { parts: 15 },
    growth: 1.3,
    rates: { energy: -2, parts: 0.5 },
  },
  depot: {
    name: 'Dépôt',
    description: 'Augmente la capacité de stockage.',
    cost: { parts: 25 },
    growth: 1.5,
    rates: {},
    storage: 100,
  },
};

export interface EventChoice {
  label: string;
  effects: Partial<Record<Resource, number>>;
}
export interface EventDef {
  id: string;
  text: string;
  choices: readonly EventChoice[];
}

/** Événements narratifs à choix, tirés au sort pendant la partie. */
export const EVENTS: readonly EventDef[] = [
  {
    id: 'storm',
    text: 'Un orage approche de l’atelier.',
    choices: [
      { label: 'Couper les machines (−10 énergie)', effects: { energy: -10 } },
      { label: 'Renforcer le toit (−8 pièces)', effects: { parts: -8 } },
    ],
  },
  {
    id: 'visitor',
    text: 'Une voisine propose d’échanger de l’énergie contre des pièces.',
    choices: [
      { label: 'Accepter (−20 énergie, +10 pièces)', effects: { energy: -20, parts: 10 } },
      { label: 'Refuser', effects: {} },
    ],
  },
];

export const RULES = {
  tickSeconds: 0.25,
  baseStorage: 100,
  eventEverySeconds: 60,
  maxOfflineSeconds: 8 * 3600,
  start: { energy: 20, parts: 40 },
} as const;
