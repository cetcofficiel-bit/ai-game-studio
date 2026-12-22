/// <reference types="vite/client" />

/** Nom du paquet, injecté par vite.config.ts. */
declare const __GAME_ID__: string;

interface ImportMetaEnv {
  /** Isole les sauvegardes d'une préversion de celles du jeu publié. */
  readonly VITE_SAVE_SCOPE?: string;
  /** Adresse du serveur de jeu (modèle multijoueur). */
  readonly VITE_SERVER_URL?: string;
}
