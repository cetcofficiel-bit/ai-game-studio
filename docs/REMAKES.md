# Remakes

## Principe
Un nom de jeu entre, un **jeu original au gameplay fidèle** sort. Commandes, règles, vitesses, rythme et difficulté suivent la référence. Titre, univers, personnages, dessins, interface, niveaux et musique sont inventés.

## Lancer
| Où | Comment |
|---|---|
| Claude Code Web | session sur ce dépôt, puis `/remake Nom du jeu` |
| Tableau de bord en ligne | bouton : ouvre Claude Code Web avec la demande écrite, à envoyer |
| Ordinateur | `npm run studio`, puis `http://127.0.0.1:4300` : le bouton lance Claude Code directement |

Plusieurs projets avancent en parallèle : une session par projet sur le web, trois à la fois sur un ordinateur. Relancer un nom reprend le projet.

## Données d'un projet, `remakes/<projet>/`
| Fichier | Contenu |
|---|---|
| `project.json` | phases, contrôles, tours, défauts |
| `sources.json` | sources et façon dont chacune a été consultée |
| `spec.json` | caractéristiques vérifiables : valeur, tolérance, poids, preuve |
| `reference/` | les dix documents ; `source-evidence.md` et `uncertainty-report.md` sont générés |
| `measurements.json`, `captures/`, `fidelity-report.md` | résultat du dernier test |

Le jeu est créé dans `../remake-games/<jeu>` (`STUDIO_GAMES_DIR` pour changer). `npm run remake -- save <projet>` l'envoie sur la branche `game/<jeu>` de l'atelier ; `open` le récupère. Pour lui donner son propre dépôt, voir [GITHUB.md](GITHUB.md).

## Score
- **Fidélité prouvée** : accord pondéré entre valeurs sourcées et valeurs mesurées en jeu par Playwright. Une caractéristique non mesurée compte zéro.
- **Couverture** : part de la spécification appuyée sur une source. Une fidélité haute avec une couverture basse prouve peu.
- Les hypothèses ont un score à part. 100 % est impossible tant qu'il reste une hypothèse ou une information manquante.

La boucle s'arrête à 85 % de fidélité, 60 % de couverture, contrôles validés et aucun défaut majeur. Elle se déclare bloquée après trois tours sans progrès. Seuils : `GOALS` dans `scripts/remake-lib.mjs`.

Les captures se regardent, elles ne donnent pas de note : l'apparence est originale, une comparaison de pixels avec la référence n'aurait pas de sens.

## Mettre le tableau de bord en ligne
1. **Settings → Pages → Source : GitHub Actions** (une fois).
2. Le workflow `dashboard.yml` publie à chaque changement sur `main`, et construit les jeux des branches `game/…` pour l'aperçu.

Dépôt public : le site et les dossiers d'analyse sont publics.

## Limites
- Une vidéo en ligne n'est pas téléchargée et sa page ne vaut pas visionnage. Vitesses et durées restent souvent des hypothèses sans vidéo fournie par la personne.
- Claude Code Web : la recherche fonctionne, mais ouvrir une page dépend de l'accès réseau de l'environnement. Un site refusé est noté, pas contourné.
- Lancement depuis l'ordinateur : Claude Code travaille sans demander confirmation pour `npm`, `git`, l'édition de fichiers et la recherche dans l'atelier et le dossier des jeux. Il consomme l'abonnement ou le crédit du compte.
- L'originalité est contrôlée automatiquement pour le titre et le nom de la référence seulement. Dessins, niveaux et sons demandent un regard humain avant publication.
- Le hook d'écriture `file-lease.mjs` ne couvre pas le dossier des jeux pendant une session de l'atelier.
