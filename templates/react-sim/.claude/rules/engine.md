# Moteur : React + TypeScript + Vite (simulation, gestion, narration)

- `src/core/` : simulation pure et déterministe. Aucun import de React, ni `Date.now()`, ni `Math.random()` (utiliser `Rng` et son état sauvegardé).
- `src/core/content.ts` : données du jeu (bâtiments, événements, coûts). L'équilibrage se fait ici, pas dans les règles.
- `src/game.ts` : unique lien entre simulation, sauvegarde et React. L'état vit hors de React, lu par `useSyncExternalStore`.
- `src/ui/` : composants sans règle de jeu. Ils lisent l'état et envoient des commandes à `game.dispatch`.
- Toute action du joueur est une `Command` : testable, rejouable, sauvegardable.
- Une commande impossible renvoie le même état, et l'interface désactive le bouton correspondant.
- L'état reste du JSON simple. Une nouvelle forme d'état impose : version + 1, migration, test de migration.
- Carte ou plateau dense (plus de 500 éléments animés) : dessiner dans un `<canvas>`, garder React pour les panneaux.
- Boutons natifs, cibles de 44 px, textes lus par les lecteurs d'écran.
