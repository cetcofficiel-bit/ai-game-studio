# Exigences de qualité

- Livrer des mécaniques qui fonctionnent, pas des écrans qui les suggèrent. Aucun bouton sans effet, aucun « bientôt disponible ».
- Règles du jeu dans `src/core/`, en code pur et testé ; affichage et moteur autour.
- Simulation à pas fixe. Aucun mouvement calculé à partir du nombre d'images.
- Jouable au clavier et au tactile, de 360 px de large au grand écran. Manette quand le genre s'y prête.
- Sauvegarde par `SaveStore` : version, validation, migration. Vérifier le rechargement de page.
- Chaque mécanique a un test unitaire de sa règle et un test Playwright de son usage réel.
- Ne pas annoncer un résultat sans l'avoir observé : citer la commande lancée et ce qu'elle a donné. Un test sauté ou en échec se dit.
- Ne pas affaiblir un test pour le faire passer. S'il est faux, expliquer pourquoi avant de le corriger.
