---
name: remake
description: Part du seul nom d'un jeu de référence et mène tout le travail - recherche, spécification, jeu original au gameplay fidèle, tests, comparaison, corrections. À utiliser pour « /remake Nom du jeu », « lance un remake de… » ou la reprise d'un projet de remakes/.
argument-hint: <nom du jeu>
---
# Remake

## Objectif
Livrer un jeu jouable dont les **règles, sensations, rythme et difficulté** suivent la référence, preuves à l'appui. C'est un **jeu original** : nom, personnages, graphisme, interface, niveaux, textes et musique lui sont propres. L'annoncer à la personne dès le premier message.

Demande reçue : $ARGUMENTS

## Ce qui se reproduit, ce qui se crée
| Suivre la référence | Créer |
|---|---|
| commandes, règles, objectifs | titre, univers, personnages |
| vitesses, sauts, inertie, délais | dessins, couleurs, silhouettes, animations |
| rythme, courbe de difficulté, ordre des mécaniques | plan de chaque niveau |
| informations données par l'interface | aspect et textes de l'interface |
| moments où un son répond à une action | sons et musiques |

Changer deux détails d'un personnage ou d'un niveau existant ne le rend pas original : partir d'une autre idée. Si la personne demande une copie des contenus, garder cette méthode et le dire. Si elle fournit ses propres fichiers, les utiliser et noter leur origine dans `assets.manifest.json`.

## Procédure
Avancer sans demander d'analyse à la personne. Mettre à jour chaque phase : `npm run remake -- phase <projet> <phase> "en cours"`, puis `fait`.

1. **Départ.** `npm run remake -- start "<nom>"`, puis `status`. Un projet existant se reprend là où il s'est arrêté ; `open` récupère son jeu.
2. **analyse.** Confier la recherche au `game-analyst` avec le Skill `reference-research`. Si plusieurs jeux portent ce nom et que rien ne tranche, poser cette seule question.
3. **specification.** `npm run remake -- check <projet>` doit passer. Choisir le modèle avec le tableau de `game-analyzer`. Inventer le titre et l'univers.
4. **developpement.** `npm run remake -- create <projet> -t <modèle> --title "<titre original>"`. Le jeu est dans `../remake-games/<jeu>`. Remplir son `docs/GDD.md` depuis `spec.json`, sans nommer la référence. Suivre ensuite `.claude/agents/technical-lead.md`. Skills utiles : `platformer`, `puzzle`, `game-feel`, `camera-systems`, `threejs-debug-profiler`. Commencer par le cœur jouable.
5. **test.** Le `qa-tester` écrit un test Playwright par caractéristique mesurable (voir ci-dessous). Commit dans le jeu, puis `npm run remake -- test <projet>`.
6. **comparaison.** Lire `remakes/<projet>/fidelity-report.md`, regarder les captures, noter les défauts constatés avec `issue <projet> add`.
7. **correction.** Corriger d'abord les défauts bloquants, puis les caractéristiques au poids le plus fort et à l'accord le plus faible. Retourner à **test**.
8. **livraison.** Quand la boucle indique « atteint » : Skill `game-quality-control`, puis `npm run remake -- save <projet>`, et commit de `remakes/<projet>/` dans l'atelier.

Enregistrer (`save` et commit) à la fin de chaque tour de boucle : une session cloud est effacée après inactivité.

## Mesurer
Dans `tests/e2e/`, avec la fixture `measure` ; l'identifiant est celui de `spec.json` :
```ts
test('hauteur de saut', async ({ page, measure }) => {
  await openGame(page);
  // … vraies commandes, lecture par snapshot() …
  measure('hauteur-saut', hauteur / TAILLE_HEROS);
});
```
- Mesurer ce que fait le jeu, jamais recopier la constante du code ni la valeur attendue.
- Un temps se lit dans le temps simulé exposé par `snapshot()`, pas à l'horloge du test.
- Hasard : passer par `Rng` avec `seedFromUrl()`, et ouvrir `openGame(page, './?seed=42')`.
- `await capture(page, 'saut')` garde une image pour le rapport.

## Arrêt de la boucle
- **atteint** : fidélité prouvée ≥ 85 %, couverture ≥ 60 %, contrôles validés, aucun défaut bloquant ni majeur.
- **bloqué** : trois tours sans progrès. Marquer la phase « bloqué » avec la raison et poser une question précise.
- Couverture trop basse faute de sources : le dire. Une vidéo enregistrée par la personne est alors l'aide la plus utile.

Ne pas baisser un poids, élargir une tolérance ou changer une cible pour gagner des points. Une cible ne change que si une source le justifie.

## Critères de réussite
- La personne n'a donné que le nom du jeu.
- Chaque caractéristique est sourcée ou marquée hypothèse, et mesurée ou signalée comme non mesurée.
- Le jeu se joue du début à la fin et ne contient ni nom ni contenu de la référence.

## Vérification
`npm run remake -- status <projet>`. Rapport final : score avec sa couverture, hypothèses restantes, défauts ouverts, ce qui n'a pas été testé. Ne jamais annoncer 100 %.
