---
name: game-analyzer
description: Analyse un cahier des charges de jeu et produit un Game Design Document chiffré, avec le choix du modèle technique. À utiliser au début de tout projet de jeu, quand on décrit une idée de jeu, ou quand une mécanique est ambiguë.
---
# Analyse et conception

## Objectif
Transformer une demande en GDD que des développeurs peuvent coder et tester sans interprétation.

## Procédure
1. Relever dans la demande : genre, public, plateformes, durée d'une partie, contraintes, références. Marquer chaque point **demandé**, **déduit** ou **à trancher**.
2. Écrire la boucle de jeu en une phrase : « le joueur *fait* X pour *obtenir* Y, ce qui lui permet Z ». Si elle ne tient pas, le concept n'est pas prêt.
3. Des références, extraire des principes (rythme, type de défi, retour d'information). Ne reprendre aucun contenu : voir la règle `assets.md`.
4. Lister les mécaniques. Pour chacune : déclencheur, règle, valeurs, retour visuel et sonore, cas limites, façon de la tester.
5. Classer : **cœur** (le jeu n'existe pas sans), **important**, **plus tard**. Le prototype ne contient que le cœur.
6. Choisir le modèle avec le tableau ci-dessous et noter la raison.
7. Remplir `docs/GDD.md` depuis [GDD.template.md](GDD.template.md). Mettre à jour `docs/STATUS.md`.
8. Poser trois questions au plus, uniquement si la réponse change l'architecture ou le cœur du jeu. Sinon, décider et l'écrire.

## Choix du modèle
| Besoin dominant | Modèle |
|---|---|
| Plateforme, arcade, tir, puzzle, physique 2D | `phaser-2d` |
| Espace 3D, objets physiques, véhicule, exploration, un joueur | `three-rapier-3d` |
| Gestion, simulation, narration, cartes, beaucoup d'interface | `react-sim` |
| Plusieurs joueurs en temps réel | `three-colyseus-multiplayer` |

Cas mixtes : choisir selon ce qui occupe l'écran et le processeur la plupart du temps. Jeu de gestion avec carte animée : `react-sim` et un canvas. Jeu 2D en réseau : partir de `three-colyseus-multiplayer` et remplacer `src/view/` par Phaser. Si aucun modèle ne convient, le dire et proposer une autre base.

## Critères de réussite
- Chaque mécanique du cœur a des valeurs chiffrées et un critère de test.
- Condition de victoire, d'échec et raison de rejouer explicites.
- Commandes définies pour clavier et tactile.
- Liste de ce qui est hors périmètre.

## Vérification
Relire le GDD en se demandant pour chaque mécanique : « deux développeurs coderaient-ils la même chose ? » Si non, préciser. Vérifier qu'aucun champ du modèle de document ne reste vide sans la mention « sans objet ».
