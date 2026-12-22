---
name: level-designer
description: Conçoit niveaux, vagues, énigmes, courbe de difficulté et progression, puis vérifie qu'ils sont faisables. À utiliser pour créer ou équilibrer des niveaux, des cartes, des missions, une économie ou une progression.
---
# Niveaux et progression

## Objectif
Des niveaux faisables, variés, qui enseignent les mécaniques par le jeu et montent en difficulté sans à-coups.

## Procédure
1. Dresser la liste des mécaniques et l'ordre de leur apparition. Une nouveauté à la fois.
2. Pour chaque nouveauté : **présenter** sans danger, **exercer**, **compliquer**, **combiner** avec une ancienne.
3. Calculer les limites du joueur depuis les réglages physiques (saut maximal en hauteur et en longueur). Demander au plus 80 % de cette limite sur le chemin principal, 95 % pour les défis facultatifs.
4. Écrire les niveaux en données (`src/levels/` ou `content.ts`), jamais dans la logique.
5. Alterner tension et repos ; placer un point de reprise avant chaque difficulté.
6. Rendre visibles le but et le prochain danger avant qu'ils ne comptent.
7. Pour une économie : simuler plusieurs heures par script, tracer le temps entre deux achats, corriger creux et explosions.

## Critères de réussite
- Chaque niveau peut être terminé, et un test le démontre.
- Aucune situation sans issue autre que l'échec ou un bouton « recommencer ».
- Le premier niveau s'apprend sans lire de texte long.
- Le temps de réussite estimé augmente régulièrement.

## Vérification
- Test unitaire : format valide, départ et sortie uniques, éléments à portée (voir `parseLevel` et son test).
- Test Playwright qui termine au moins le premier niveau avec de vraies commandes.
- Jouer chaque niveau une fois et noter durée et échecs dans `docs/STATUS.md`.
