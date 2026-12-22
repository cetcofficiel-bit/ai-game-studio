---
name: animation-engineer
description: Crée animations, transitions, caméra, effets et retours visuels fluides pour un jeu navigateur. À utiliser quand un jeu paraît raide ou illisible, pour animer un personnage, une interface, une caméra, un impact ou une victoire.
---
# Animation et retour visuel

## Objectif
Rendre chaque action lisible et vivante, sans gêner le contrôle ni le nombre d'images par seconde.

## Procédure
1. Lister les événements du jeu qui méritent un retour : saut, atterrissage, coup, ramassage, erreur, victoire.
2. Leur donner une importance de 1 à 3. L'intensité de l'effet suit cette importance ; tout animer revient à ne rien signaler.
3. Séparer : `core` émet un changement d'état, la vue l'anime. Une animation ne retarde jamais une action du joueur.
4. Rendre tout amorti indépendant de la fréquence : `valeur += (cible - valeur) * (1 - exp(-k * dt))`.
5. Choisir les durées : retour immédiat 80–160 ms, interface 150–250 ms, moment fort 400–900 ms.
6. Personnage : états exclusifs (repos, course, saut, chute, touché) déduits de la vitesse et du contact au sol.
7. Caméra : suivi amorti, anticipation dans le sens du mouvement, secousse courte et plafonnée.
8. Respecter `prefers-reduced-motion` : supprimer secousses, flashs et grands déplacements, garder l'information.

## Règles
- N'animer en CSS que `transform` et `opacity`.
- Pas de flash répété plus de trois fois par seconde.
- Particules réutilisées, en nombre plafonné.
- Une information portée par la couleur l'est aussi par la forme, le texte ou le son.

## Critères de réussite
- Chaque action a un retour perceptible en moins de 100 ms.
- Les contrôles répondent pendant toutes les animations.
- Le personnage et les dangers restent identifiables sur une capture réduite à 25 %.
- Le coût CPU mesuré reste dans le budget.

## Vérification
Capturer une série d'images espacées de 50 ms avec Playwright pendant l'action, et les regarder : saut de position, pose figée, élément coupé. Refaire en format mobile et avec `reducedMotion: 'reduce'`.
