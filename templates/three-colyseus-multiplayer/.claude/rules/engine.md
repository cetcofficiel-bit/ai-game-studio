# Moteur : Three.js + Colyseus 0.18 (jeux 3D multijoueurs)

- `shared/` : règles et schémas communs. Aucun import de navigateur ni de Node. Le client et le serveur exécutent le même `move()`.
- `server/` : autorité unique. Le client envoie des intentions (`move`), jamais une position, un score ou un résultat.
- `src/net/` : prédiction du joueur local, interpolation des autres. `src/view/` : rendu seul.
- Tout message reçu passe par un lecteur de validation (`readInput`, `readName`). Un message invalide est ignoré, sans exception.
- État synchronisé : `schema({ … }, 'Nom')` et `t.*`. Pas de décorateurs `@type`, incompatibles avec Vite. SDK client : `@colyseus/sdk` (et non `colyseus.js`).
- Simulation à pas fixe (`setFixedTimestep`), même fréquence que l'envoi des commandes.
- Débit : crédits par joueur dans `ArenaRoom`. Toute nouvelle action répétée passe par le même budget.
- Salles : `?salle=code` dans l'adresse réunit des amis (`filterBy(['code'])`). Les tests utilisent un code unique.
- Ne synchroniser que ce qui s'affiche. Information secrète (main de cartes, brouillard) : `.view()` et `StateView`.
- Coupure : `onDrop` + `allowReconnection`. Départ définitif : `onLeave`.
- Tester avec de vraies connexions (`tests/unit/server.test.ts`) et deux navigateurs (Playwright).
- Mise en ligne : client statique + serveur Node (`Dockerfile`). GitHub Pages n'héberge que le client ; son adresse de serveur est la variable de dépôt `VITE_SERVER_URL`, en `https://`.
- Physique 3D partagée : ajouter Rapier **côté serveur**, et ne synchroniser que les poses.
