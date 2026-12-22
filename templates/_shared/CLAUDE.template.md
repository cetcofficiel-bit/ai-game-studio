# __GAME_TITLE__

Jeu navigateur créé avec AI GAME STUDIO, modèle `__TEMPLATE__`.

## À lire selon la tâche
- `docs/GDD.md` : ce que le jeu doit être. Une mécanique absente du GDD se décide avant de se coder.
- `docs/STATUS.md` : où en est le projet, étape par étape. À tenir à jour.
- `.claude/rules/engine.md` : architecture imposée par le moteur (chargé automatiquement).

## Commandes
- `npm run dev` : développement. `npm run verify` : types, lint, format, tests unitaires, ressources, build, budget.
- `npm run test:e2e` : Playwright, ordinateur et mobile. Un seul test : `npm run test:e2e -- -g "nom"`.
- `npm run format` avant `verify` si le format échoue.

## Organisation du travail
- La session principale tient le rôle de **Technical Lead** : elle suit `.claude/agents/technical-lead.md`, découpe la mission et délègue aux agents de `.claude/agents/`.
- Les dix Skills de `.claude/skills/` portent les procédures. Charger celui qui correspond avant de commencer.
- Un fichier n'a qu'un seul auteur à la fois. Un hook refuse l'édition d'un fichier déjà pris par un autre agent.
- `src/studio/`, `scripts/studio/`, `playwright.studio.ts` et `.claude/` (sauf `rules/engine.md`) viennent de l'atelier. Corriger là-bas, puis synchroniser.

## Définition de « terminé »
Fonctionne réellement dans le navigateur, testé, `npm run verify` et `npm run test:e2e` passent. Un écran sans mécanique n'est pas une livraison.
