---
name: game-optimizer
description: Mesure et améliore les performances d'un jeu navigateur - images par seconde, saccades, mémoire, poids, temps de chargement. À utiliser quand un jeu rame, chauffe, charge lentement, dépasse son budget, ou avant publication.
---
# Optimisation

## Objectif
60 images par seconde sur un téléphone de milieu de gamme et un chargement court, sans perte visible.

## Procédure
1. **Mesurer d'abord.** Noter la valeur de départ : `window.__GAME__.perf()` (coût CPU par image), `npm run check:budget` (poids), `renderer.info` (appels de dessin, triangles).
2. Trouver le facteur limitant : processeur (simulation), carte graphique (pixels, dessins), mémoire (saccades régulières) ou réseau (chargement).
3. Corriger **une** cause, mesurer à nouveau, garder seulement si le gain est réel.
4. Ajouter un garde-fou : budget dans `package.json` ou seuil dans un test.

## Leviers, du plus rentable au moins rentable
| Limite | Leviers |
|---|---|
| Appels de dessin | `InstancedMesh`, atlas, géométries fusionnées, matériaux partagés |
| Pixels | `setPixelRatio` plafonné, moins de transparence superposée, une seule ombre |
| Processeur | grille spatiale au lieu de tout comparer, fréquence réduite pour l'IA, corps au repos |
| Mémoire | objets réutilisés, aucun `new` par image dans les boucles chaudes, `dispose()` |
| Poids | chargement différé des niveaux, images WebP, dépendance inutile retirée |
| React | moins de rendus : sélection fine, composants séparés, canvas pour le dense |

## Repères
- Budget d'une image : 16,6 ms, dont 4 ms de simulation et 6 ms de préparation du rendu.
- 150 appels de dessin et 200 000 triangles par image sur mobile.
- Mémoire stable après cinq parties enchaînées.

## Critères de réussite
- Mesures avant et après écrites, prises dans les mêmes conditions.
- `check:budget` passe et le test CPU aussi.
- Aucun changement de gameplay.

## Vérification
`npm run verify && npm run test:e2e`. Le rendu des tests est logiciel : il compare des versions entre elles, mais ne donne pas les images par seconde réelles. Le dire, et demander une mesure sur un vrai téléphone quand elle compte.
