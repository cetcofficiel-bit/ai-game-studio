---
name: browser-tester
description: Écrit et exécute les tests Playwright d'un jeu navigateur - commandes réelles, mobile, sauvegarde, erreurs, captures. À utiliser pour vérifier une mécanique dans le navigateur, reproduire un bug ou diagnostiquer un test instable.
---
# Tests dans le navigateur

## Objectif
Prouver que le jeu fonctionne avec de vraies commandes, sur ordinateur et sur mobile.

## Procédure
1. Lancer `npm run test:e2e`. La commande construit le jeu en mode `e2e`, le sert et teste les projets `desktop` et `mobile`.
2. Écrire les tests dans `tests/e2e/`, en important `test` et `expect` depuis `./studio-fixtures` : toute erreur de console ou requête en échec fait alors échouer le test.
3. Agir comme un joueur : `page.keyboard`, clic, `pointerdown` sur les boutons tactiles. Ne jamais modifier l'état du jeu par le pont.
4. Observer par le pont : `expectState(page, (s) => condition, 'message')`. Il attend le bon état au lieu d'un délai fixe.
5. Couvrir pour chaque mécanique : usage normal, usage interdit, rechargement de page.
6. Regarder les captures quand le rendu compte : un état correct n'empêche pas un écran noir.
7. En échec : lire le message, ouvrir la capture de `test-results/`, puis relancer ce seul test avec `--trace on`.

## Tests instables
Ordre d'enquête : délai fixe à remplacer par `expectState` ; condition vraie trop peu de temps ; vitesse du rendu logiciel ; vrai bug de concurrence dans le jeu. Ne pas ajouter de nouvel essai.

## Environnement
- Claude Code Web : Chromium est préinstallé, `playwright.studio.ts` le trouve seul. Ne pas lancer `playwright install`. `@playwright/test` est figé sur la version correspondante.
- Ailleurs : `npx playwright install chromium` une fois.
- Le rendu 3D des tests est logiciel, donc lent. Les images par seconde réelles se mesurent sur un vrai appareil.

## Critères de réussite
- Toutes les mécaniques du cœur ont un test qui échoue si on les casse.
- La suite passe trois fois de suite.
- `desktop` et `mobile` passent, sans test sauté sans raison écrite.

## Vérification
`npm run test:e2e -- --repeat-each=3` sur les nouveaux tests. Commenter la mécanique, constater l'échec, puis la rétablir.
