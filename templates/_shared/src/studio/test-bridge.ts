export interface GameBridge {
  /** Vrai quand le jeu est jouable (ressources chargées, premier rendu fait). */
  ready: boolean;
  /** État lisible par les tests. Données simples, sérialisables. */
  snapshot: () => Record<string, unknown>;
  /** Coût CPU de la boucle, en millisecondes. */
  perf?: () => { average: number; p95: number };
}

declare global {
  interface Window {
    __GAME__?: GameBridge;
  }
}

/**
 * Publie l'état du jeu pour Playwright, en développement et dans le build e2e.
 * Le build de production élimine ce code ; `npm run check:budget` le vérifie.
 */
export function exposeBridge(bridge: Omit<GameBridge, 'ready'>): void {
  if (import.meta.env.MODE !== 'production') {
    window.__GAME__ = { ready: true, ...bridge };
  }
}
