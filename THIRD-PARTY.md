# Composants externes

Skills copiés dans `.claude/skills/`, sans modification du contenu. Le dossier `agents/` de chacun (métadonnées pour Codex) a été retiré. La licence d'origine accompagne chaque Skill, y compris dans les jeux créés.

| Skill | Source | Version | Licence |
|---|---|---|---|
| `web-game-playtest` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | `2edd54a` | Apache-2.0, © 2026 Abhishek Barali et contributeurs |
| `platformer` | même dépôt | `2edd54a` | Apache-2.0 |
| `puzzle` | même dépôt | `2edd54a` | Apache-2.0 |
| `game-feel` | même dépôt | `2edd54a` | Apache-2.0 |
| `camera-systems` | même dépôt | `2edd54a` | Apache-2.0 |
| `threejs-debug-profiler` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | `def2d5b` | MIT, © 2026 Majid Manzarpour |

## Correspondances
- `render_game_to_text()`, attendu par `web-game-playtest`, est fourni par `src/studio/test-bridge.ts`.
- `__THREE_GAME_DIAGNOSTICS__`, cité par `threejs-debug-profiler`, n'existe pas ici : utiliser `window.__GAME__`.
- Ces Skills citent parfois des Skills voisins non installés (Godot, Unity, `threejs-aaa-*`). Ignorer ces renvois. En cas de désaccord, les règles de l'atelier priment.

## Mettre à jour
Copier le dossier depuis la source, y ajouter `LICENSE` (et `NOTICE`), changer la version ci-dessus, puis `npm run validate`.
