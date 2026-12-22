---
name: multiplayer-engineer
description: Conçoit le multijoueur temps réel avec Colyseus - serveur autoritaire, salles, synchronisation, prédiction, interpolation, reconnexion, triche. À utiliser pour ajouter une mécanique en réseau, corriger un décalage ou mettre un serveur en ligne.
---
# Multijoueur

## Objectif
Une partie juste et fluide pour tous, même avec du retard, des coupures ou un client modifié.

## Procédure
1. Décider qui a autorité : toujours le serveur. Le client envoie une **intention**, reçoit un **état**.
2. Écrire la règle dans `shared/` en fonction pure, utilisée par le serveur et par la prédiction du client.
3. Ajouter au schéma (`shared/schema.ts`) le strict nécessaire à l'affichage, avec le plus petit type exact.
4. Valider le message à l'entrée : type, bornes, fréquence, droit de faire l'action maintenant. Invalide = ignoré.
5. Joueur local : prédire, puis rejouer les commandes non confirmées. Autres joueurs : interpoler 100 ms dans le passé.
6. Prévoir arrivée en cours de partie, coupure (`onDrop`, `allowReconnection`), départ, salle vide, salle pleine.
7. Afficher l'état de la connexion au joueur.

## Triche : questions à se poser pour chaque message
Peut-il être envoyé 100 fois par seconde ? Avec une valeur énorme, négative ou `NaN` ? Par un joueur mort, ou qui n'est pas à portée ? Révèle-t-il une information que le joueur ne devrait pas avoir ?

## Mise en ligne
- Client statique : GitHub Pages. Serveur : tout hébergeur de conteneurs qui accepte les WebSockets, avec le `Dockerfile` fourni.
- Un site en `https` exige un serveur en `https`. Renseigner la variable de dépôt `VITE_SERVER_URL`.
- Plusieurs processus : pilote et présence Redis de Colyseus. Inutile au départ.

## Critères de réussite
- Deux navigateurs voient la même partie ; positions identiques à l'arrêt.
- Jouable avec 150 ms de latence simulée (`server.simulateLatency`).
- Messages invalides sans effet ni plantage.
- Une coupure de 5 s ne fait pas perdre la partie.

## Vérification
`npm test` (serveur réel et vrais clients dans `tests/unit/server.test.ts`), `npm run test:e2e` (deux navigateurs), puis un essai avec latence simulée.
