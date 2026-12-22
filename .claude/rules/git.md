# Branches

- `main` : version publiée. `develop` : intégration. Travail dans `feature/<sujet>`, `fix/<sujet>` ou `claude/<sujet>`, jamais directement sur `main`.
- Une PR vise `develop`. Elle doit passer la CI et être essayée dans sa préversion.
- Publier : PR de `develop` vers `main`, après le contrôle qualité final.
- Commits petits, message à l'impératif qui dit ce qui change pour le joueur ou le développeur.
- Une session Claude Code Web = un dépôt de jeu. Avec plusieurs dépôts, les réglages et hooks du projet ne sont pas chargés.
