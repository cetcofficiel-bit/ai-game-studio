# Moteur : Phaser 4 + TypeScript + Vite (jeux 2D)

- `src/core/` : règles du jeu en fonctions pures, **sans import de Phaser**, testées par Vitest.
- `src/scenes/` : scènes Phaser. Elles lisent les entrées, appellent `core`, affichent le résultat.
- `src/levels/` : données de niveaux, validées par `parseLevel` au chargement et en test.
- La physique Arcade tourne à pas fixe (60 Hz). Toute logique de mouvement va dans l'événement `worldstep`, jamais dans `update()`.
- Entrées : `ActionInput` de `src/studio`, pas le clavier de Phaser (désactivé dans `main.ts`).
- Son : `Sfx` de `src/studio`. Pour des fichiers audio, réactiver l'audio de Phaser et déclarer chaque fichier dans `assets.manifest.json`.
- Physique riche (rotations, articulations, piles d'objets) : passer à Matter (`physics: { default: 'matter' }`), inclus dans Phaser.
- Importer avec `import * as Phaser from 'phaser'` : le paquet n'a pas d'export par défaut.
- Objets nombreux (tirs, particules) : groupes avec réutilisation (`get` / `killAndHide`), jamais `create` + `destroy` en rafale.
- Nettoyer dans `shutdown` tout écouteur posé hors de la scène.
