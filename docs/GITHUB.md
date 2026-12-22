# GitHub

## Un dépôt par jeu
1. Créer un dépôt vide sur GitHub, puis le cloner à côté de l'atelier.
2. Y générer le jeu : `npm run create-game -- mon-jeu -t phaser-2d -o ../mon-jeu`. Un dossier qui ne contient que `.git` est accepté.
3. Envoyer les deux branches :

```bash
git push -u origin main develop
```

## Branches
| Branche | Rôle | En ligne |
|---|---|---|
| `main` | version publiée | `https://<compte>.github.io/<jeu>/` |
| `develop` | intégration | `…/<jeu>/develop/` |
| `feature/…`, `fix/…`, `claude/…` | travail, par PR vers `develop` | `…/<jeu>/previews/pr-N/` |

## Automatisation, dans chaque jeu
- `ci.yml` : `npm run verify` et Playwright sur chaque PR, sur `main` et sur `develop`. Rapport conservé 7 jours en cas d'échec.
- `preview.yml` : publie dans la branche `gh-pages`, écrit le lien dans la PR, supprime la préversion à la fermeture.

Les sauvegardes d'une préversion sont séparées de celles du jeu publié, qui partage la même adresse d'origine.

## Réglages à faire une fois par dépôt
1. Après la première publication : **Settings → Pages → Deploy from a branch → `gh-pages` / racine**.
2. **Settings → Branches** : protéger `main` et `develop`, exiger « Vérifications » et « Tests navigateur ».
3. Multijoueur : héberger le serveur avec le `Dockerfile`, puis créer la variable de dépôt `VITE_SERVER_URL` (**Settings → Secrets and variables → Actions → Variables**).

GitHub Pages est gratuit pour un dépôt public. Un dépôt privé demande une offre payante.

## Dans l'atelier
`studio.yml` valide la structure, teste les scripts et vérifie les quatre modèles à chaque PR et sur `main`.
