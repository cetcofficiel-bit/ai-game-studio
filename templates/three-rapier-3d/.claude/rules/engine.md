# Moteur : Three.js + Rapier (jeux 3D physiques)

- `src/core/` : monde physique et règles, **sans import de Three.js**. Les tests l'exécutent dans Node avec le vrai moteur Rapier.
- `src/view/` : rendu seul. Il lit des poses et n'écrit jamais dans la physique.
- Pas physique fixe (1/60 s) dans `FixedStepLoop`, rendu interpolé entre les deux derniers pas.
- Rapier pèse environ 1,2 Mo compressé (WebAssembly) : le budget de code en tient compte, et la page affiche « Chargement… » en attendant.
- Unités : mètres, kilogrammes, secondes. Un personnage mesure environ 1,7 m. Des échelles hors de 0,1 – 50 m rendent la physique instable.
- Personnage : corps cinématique + `KinematicCharacterController`. Objets : corps dynamiques.
- Projectile ou objet rapide : `setCcdEnabled(true)`, sinon il traverse les murs.
- `world.free()` au changement de niveau ; `geometry`, `material`, `texture` et `renderer` : `dispose()`.
- Plus de 50 objets identiques : `InstancedMesh`. Limite visée : 150 appels de dessin par image.
- `setPixelRatio` plafonné à 2 ; une seule lumière avec ombres.
- Modèles : glTF/GLB déclarés dans `assets.manifest.json`, textures en puissance de deux de 2048 px au plus.
