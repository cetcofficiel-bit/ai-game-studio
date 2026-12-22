# Claude Code Web

## Déjà configuré dans le dépôt
- `.claude/settings.json` : commandes de test autorisées, fichiers `.env` interdits en lecture, hooks.
- `session-start.sh` : installe les dépendances d'un jeu au démarrage, seulement si elles ont changé. La session attend la fin de l'installation, pour que les tests soient utilisables tout de suite.
- Playwright : le Chromium préinstallé est trouvé automatiquement. Aucun téléchargement.

## Réseau
Les registres npm et GitHub suffisent. Aucun autre domaine n'est nécessaire.

## Une session, un dépôt
Ouvrir une session avec **le seul dépôt du jeu**. Quand une session contient plusieurs dépôts, les réglages, permissions et hooks du projet ne sont pas chargés.

Pour créer ou synchroniser un jeu depuis l'atelier, les deux dépôts sont nécessaires : le faire dans une session dédiée, puis travailler dans une session du jeu.

## Rôle du Technical Lead
Selon la configuration, un sous-agent ne peut pas en lancer d'autres. La session principale tient donc ce rôle, comme l'indique le `CLAUDE.md` du jeu. Sur un ordinateur, `claude --agent technical-lead` donne le même résultat, avec les instructions de l'agent à la place de celles par défaut.

## Première demande type
> Voici le cahier des charges : … Suis la méthode de l'atelier. Commence par le GDD, puis montre-moi un prototype du cœur du jeu.
