---
name: asset-manager
description: Crée, choisit, optimise et déclare images, modèles 3D, sons, musiques et polices d'un jeu dans le respect des licences. À utiliser dès qu'un fichier visuel ou sonore entre dans le projet ou qu'une question de droits se pose.
---
# Ressources

## Objectif
Des ressources originales ou correctement licenciées, légères, et toutes traçables.

## Procédure
1. Préférer ce qui est généré par le code : formes, `generateTexture`, SVG, géométries, sons `Sfx`. Aucun droit à gérer, poids nul.
2. Sinon, créer une ressource originale pour le jeu, puis seulement chercher une ressource libre.
3. Pour une ressource externe, lire la licence **sur la page d'origine**. Une copie sur un autre site ne prouve rien.
4. Optimiser : images en WebP ou SVG, atlas pour les sprites ; textures 3D de 2048 px au plus ; modèles GLB ; musique en Opus ou MP3 à 96–128 kb/s avec une boucle propre.
5. Placer dans `public/` (chargé par adresse) ou `src/assets/` (importé), nom en minuscules avec tirets.
6. Déclarer dans `assets.manifest.json` :
   ```json
   { "path": "public/audio/theme.ogg", "author": "Nom", "license": "CC-BY-4.0",
     "source": "https://…", "credit": "« Theme » par Nom, CC BY 4.0" }
   ```
7. Afficher les crédits exigés dans le jeu.

## Interdits
- Contenu extrait d'un jeu existant, même modifié, et tout personnage ou logo reconnaissable.
- Licence absente, NC, ND ou « usage personnel ».
- Image générée qui imite un personnage ou un artiste vivant nommé.
- Police sans licence web (préférer OFL, ou la police du système).

## Critères de réussite
- `npm run check:assets` passe et chaque entrée a été vérifiée à la source.
- Poids total sous `studio.budget.totalMb`.
- Style cohérent : même palette, même épaisseur de trait, même échelle de pixels.

## Vérification
`npm run check:assets`, `npm run build && npm run check:budget`, puis une capture du jeu : aucune ressource manquante, étirée ou floue.
