---
name: physics-engineer
description: Conçoit et règle la physique d'un jeu - saut, course, collisions, caisses, véhicules, projectiles - avec Phaser Arcade, Matter ou Rapier. À utiliser quand un déplacement flotte, tremble, traverse les murs, dépend de la fréquence d'écran ou manque de précision.
---
# Physique et sensations

## Objectif
Un mouvement stable, identique sur toutes les machines, et réglé pour le plaisir plutôt que pour le réalisme.

## Procédure
1. Partir des sensations voulues, en chiffres : hauteur de saut `h`, durée de montée `t`, vitesse, temps d'arrêt.
2. En déduire les constantes : gravité `g = 2h / t²`, vitesse de saut `v = 2h / t`.
3. Choisir le corps : personnage **cinématique** (contrôle exact), décor **fixe**, objets **dynamiques**, zones **capteurs**.
4. Tout calculer à pas fixe. Le rendu interpole.
5. Ajouter les aides invisibles : temps de grâce au bord (80–100 ms), saut mémorisé (100–120 ms), saut variable, gravité plus forte en descente.
6. Régler une constante à la fois, mesurer, noter la valeur dans l'objet de réglages (`PLATFORMER`, `TUNING`).
7. Tester les extrêmes : contre un mur, dans un angle, sur une arête, objet empilé, vitesse maximale, onglet mis en arrière-plan.

## Diagnostic
| Symptôme | Cause probable |
|---|---|
| Traverse les murs | vitesse × dt supérieure à l'épaisseur : CCD, murs plus épais ou vitesse plafonnée |
| Tremble au sol | téléportation d'un corps dynamique, ou rendu sans interpolation |
| Accroche entre deux tuiles | un corps par tuile : fusionner les segments |
| Plus rapide sur écran 144 Hz | logique dans la boucle de rendu |
| Plus rapide en diagonale | vecteur non normalisé, ou accélération appliquée axe par axe |
| Empilement instable | rapport de masse supérieur à 10, échelle hors de 0,1 – 50 m |

## Critères de réussite
- Hauteur de saut mesurée à 5 % près de la valeur du GDD.
- Même trajectoire à 30, 60 et 144 images par seconde.
- Aucun objet ne sort de l'aire de jeu après 60 s d'entrées aléatoires.
- Corps au repos immobiles.

## Vérification
Tests unitaires avec le vrai moteur (Rapier tourne dans Node) ou la fonction de mouvement pure : hauteur, arrêt, mur, diagonale, déterminisme. Puis essai manuel au clavier **et** au tactile.
