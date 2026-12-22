# AI GAME STUDIO

Atelier qui produit des jeux navigateur. **Ce dépôt ne contient aucun jeu** : chaque jeu vit dans son propre dépôt, créé à partir d'ici.

## Commandes
- `npm run create-game -- mon-jeu -t phaser-2d --title "Mon jeu"` : crée un jeu à côté de l'atelier (`-o` pour choisir le dossier).
- `npm run sync-game -- ../mon-jeu [--dry-run]` : met à jour Skills, agents, règles et noyau d'un jeu.
- `npm run validate` : structure de l'atelier. `npm test` : scripts et hooks.
- `npm run verify:templates -- [modèle] [--no-e2e]` : génère chaque modèle, puis types, lint, tests, build et Playwright.

Les scripts n'ont aucune dépendance : pas de `npm install` à la racine.

## Où modifier quoi
- `templates/_shared/` : commun à tous les jeux (`src/studio/`, tests, Playwright, workflows, `CLAUDE.template.md`).
- `templates/<modèle>/` : propre à un moteur. Un fichier de même nom remplace celui de `_shared`.
- `.claude/` : Skills, agents, règles et hooks. Ils servent ici **et** sont copiés dans chaque jeu : rester général.
- Jetons remplacés à la création : `__GAME_SLUG__`, `__GAME_TITLE__`, `__TEMPLATE__`.

## Règles
- Ne pas développer de jeu ici. Un modèle montre une mécanique de chaque type, rien de plus.
- Le choix du moteur suit le tableau de `.claude/skills/game-analyzer/SKILL.md`. Aucun moteur par défaut.
- Après toute modification d'un modèle : `npm run verify:templates -- <modèle>`. Dépendances changées : ajouter `--update-lock`.
- `@playwright/test` reste sur la version du Chromium de Claude Code Web (1.63.0). TypeScript reste sous 6.1 tant que `typescript-eslint` n'accepte pas la version 7.
- Modification utile aux jeux existants : augmenter `version` dans `package.json`, puis synchroniser.

## Organisation
La session principale tient le rôle de Technical Lead : voir `.claude/agents/technical-lead.md`. Un fichier n'a qu'un auteur à la fois, le hook `file-lease.mjs` y veille.
