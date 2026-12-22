# Architecture et méthode

## Principe
L'atelier fabrique des dépôts de jeux. À la création, un jeu reçoit, dans cet ordre : `templates/_shared`, puis le modèle choisi, puis `.claude/`. Le fichier `.studio.json` retient l'empreinte de chaque fichier venu de l'atelier.

`sync-game` compare ces empreintes : un fichier non modifié est mis à jour, un fichier modifié dans le jeu est conservé et signalé. Relire avec `--dry-run` d'abord.

| Géré par l'atelier | Propriété du jeu |
|---|---|
| `.claude/` sauf `rules/engine.md` | `src/` hors `src/studio/` |
| `src/studio/`, `scripts/studio/` | `docs/`, `CLAUDE.md`, `README.md` |
| `playwright.studio.ts`, `tests/*/studio*` | configurations, workflows, dépendances |

## Couches d'un jeu
1. **`src/core/`** : règles pures. Ni moteur de rendu, ni DOM. Testées par Vitest.
2. **`src/scenes/`, `src/view/`, `src/ui/`** : affichage. Lit l'état, ne décide de rien.
3. **`src/studio/`** : boucle, entrées, sauvegarde, hasard, son, mesure, pont de test.

Le pont `window.__GAME__` donne l'état du jeu à Playwright. Il n'existe pas dans le build publié ; `check:budget` le vérifie.

## Dix étapes
| Étape | Qui | Skill | Preuve |
|---|---|---|---|
| 1. Analyser le cahier des charges | Game Analyst | game-analyzer | exigences classées |
| 2. Écrire le GDD | Game Analyst | game-analyzer | `docs/GDD.md` |
| 3. Définir les mécaniques | Game Analyst | game-analyzer, level-designer | valeurs et tests prévus |
| 4. Choisir le moteur | Technical Lead | game-analyzer | raison dans le GDD |
| 5. Prototype | Gameplay, Physics | gameplay-engineer, physics-engineer | cœur jouable |
| 6. Tester le gameplay | QA Tester | browser-tester | tests et défauts |
| 7. Améliorer les systèmes | Gameplay, Physics | selon le système | mesures avant et après |
| 8. Ressources originales | Visual Developer | asset-manager, animation-engineer | `assets.manifest.json` |
| 9. Contenus et progression | Analyst, Gameplay | level-designer | niveaux terminables |
| 10. Qualité finale | QA Tester | game-quality-control, game-optimizer | `docs/QA-REPORT.md` |

## Éviter les conflits entre agents
1. Le Technical Lead attribue des fichiers distincts à chaque agent.
2. Le hook `file-lease.mjs` réserve un fichier au premier sous-agent qui l'édite et refuse les autres jusqu'à sa fin, 20 minutes au plus.
3. Le Game Analyst n'écrit que dans `docs/`, le QA Tester que dans `tests/` et ses rapports.

Limite : le hook contrôle les outils d'édition, pas une commande Bash qui écrirait dans un fichier. Réservation oubliée après une interruption : supprimer `.claude/.leases/`.

## Ajouter un modèle
Créer `templates/<nom>/` avec au moins `package.json`, `index.html`, `playwright.config.ts`, `src/`, `tests/` et `.claude/rules/engine.md`. Lancer `npm run validate`, puis `npm run verify:templates -- <nom> --update-lock`. Ajouter la ligne au tableau de `game-analyzer`.
