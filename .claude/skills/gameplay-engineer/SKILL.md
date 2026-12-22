---
name: gameplay-engineer
description: Programme les mécaniques, états, entrées, progression et sauvegardes d'un jeu navigateur, en code pur testé. À utiliser pour ajouter ou corriger une règle de jeu, un score, un inventaire, une vague d'ennemis, un menu de partie ou une sauvegarde.
---
# Mécaniques de jeu

## Objectif
Des règles exactes, lisibles, testées, qui donnent un jeu cohérent et agréable à contrôler.

## Procédure
1. Lire la mécanique dans `docs/GDD.md` et `.claude/rules/engine.md`.
2. Écrire l'état comme des données simples et la règle comme une fonction : `(état, action, dt) → état`. Dans `src/core/`, sans moteur ni DOM.
3. Écrire le test : cas normal, deux cas limites, un cas interdit.
4. Brancher les entrées par **actions** avec `ActionInput`. `isDown` pour maintenir, `consumePressed` pour un appui unique.
5. Donner un retour à chaque action du joueur en moins de 100 ms : mouvement, son ou effet.
6. Traiter les transitions : début, pause, mort, victoire, nouvelle partie. `input.clear()` à chaque changement d'écran.
7. Sauvegarder avec `SaveStore` aux moments clés et sur `pagehide`, pas à chaque image.
8. Exposer dans `exposeBridge` l'état nécessaire aux tests Playwright.

## Outils de `src/studio`
| Besoin | Module |
|---|---|
| Boucle à pas fixe | `loop.ts` |
| Clavier, tactile, manette | `input.ts`, `touch.ts` |
| Sauvegarde versionnée | `save.ts` |
| Hasard rejouable | `rng.ts` |
| Effets sonores sans fichier | `audio.ts` |

## Pièges
- `Math.random()` ou `Date.now()` dans une règle : impossible à rejouer et à tester. Passer par `Rng` et le temps simulé.
- Minuteur `setTimeout` pour du gameplay : il ignore la pause. Compter en temps simulé.
- Changer la forme d'une sauvegarde sans augmenter `version` : les parties existantes sont perdues.
- Utiliser `event.key` : casse les claviers AZERTY. Utiliser `event.code`.

## Critères de réussite
- La mécanique fait ce que dit le GDD, avec ses valeurs.
- Le jeu peut être gagné, perdu et recommencé sans recharger la page.
- Recharger la page conserve la progression.
- Même graine et mêmes entrées : même résultat.

## Vérification
`npm test`, puis `npm run test:e2e`, puis jouer la mécanique dans le navigateur. Casser volontairement la règle : le test doit échouer.
