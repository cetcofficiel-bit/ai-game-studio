# AI GAME STUDIO

Atelier de développement de jeux navigateur avec Claude Code : quatre modèles techniques, dix Skills, six agents, tests automatiques et mise en ligne.

## Créer un jeu

```bash
npm run create-game -- mon-jeu --template phaser-2d --title "Mon jeu"
```

| Modèle | Pour | Base |
|---|---|---|
| `phaser-2d` | plateforme, arcade, puzzle, physique 2D | Phaser 4 |
| `three-rapier-3d` | 3D avec physique | Three.js, Rapier |
| `react-sim` | gestion, simulation, narration | React 19 |
| `three-colyseus-multiplayer` | temps réel à plusieurs | Three.js, Colyseus 0.18 |

Chaque jeu créé possède déjà : boucle à pas fixe, clavier, tactile et manette, sauvegarde versionnée, tests unitaires, Playwright sur ordinateur et mobile, contrôle du poids et des licences, CI et préversions en ligne.

## Contenu

```
.claude/
  agents/      6 agents : Technical Lead, Analyst, Gameplay, Physics, Visual, QA
  skills/      10 Skills, avec objectif, procédure, critères et vérification
  rules/       qualité, ressources, branches
  hooks/       installation en session cloud, un seul auteur par fichier
  settings.json
templates/
  _shared/     noyau commun, tests, Playwright, workflows GitHub
  phaser-2d/  three-rapier-3d/  react-sim/  three-colyseus-multiplayer/
scripts/       création, synchronisation, validation, vérification des modèles
tests/         tests des scripts et des hooks
docs/          architecture, workflow GitHub, Claude Code Web
```

## Documentation
- [Architecture et méthode](docs/ARCHITECTURE.md)
- [GitHub : dépôts, branches, préversions](docs/GITHUB.md)
- [Claude Code Web](docs/CLAUDE-CODE-WEB.md)

## Vérifier l'atelier

```bash
npm run validate
npm test
npm run verify:templates
```
