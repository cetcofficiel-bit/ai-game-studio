---
name: game-quality-control
description: Contrôle final d'un jeu - fonctionnalités, contrôles, sauvegarde, mobile, performances, droits - avec verdict motivé. À utiliser avant de déclarer un jeu ou une étape terminée et avant toute fusion vers main.
---
# Contrôle qualité

## Objectif
Décider, preuves à l'appui, si le jeu peut être publié.

## Procédure
1. Lancer `npm run verify` puis `npm run test:e2e`. Un échec arrête le contrôle : verdict **refusé**.
2. Reprendre `docs/GDD.md` mécanique par mécanique et essayer chacune dans le navigateur. Noter le résultat observé, pas supposé.
3. Dérouler la liste ci-dessous.
4. Classer les défauts : **bloquant** (empêche de jouer, perd une sauvegarde, problème de droits), **majeur** (gêne nette), **mineur**.
5. Remplir `docs/QA-REPORT.md` depuis [QA-REPORT.template.md](QA-REPORT.template.md).
6. Verdict : **accepté** sans bloquant ni majeur ; **accepté avec réserves** si le Technical Lead assume des majeurs par écrit ; **refusé** sinon.

## Liste de contrôle
**Jeu** : début, fin et nouvelle partie sans recharger · toutes les mécaniques du cœur actives · aucun bouton sans effet · but compris en moins de 30 s.
**Contrôles** : clavier, tactile · appuis simultanés · perte de focus sans touche bloquée · pause quand l'onglet est caché.
**Écrans** : 360×640, 768×1024, 1920×1080, rotation en cours de partie · rien de coupé ni caché par les boutons tactiles.
**Sauvegarde** : rechargement, sauvegarde abîmée, stockage refusé, ancienne version migrée.
**Technique** : console sans erreur · mémoire stable · budget respecté · chargement signalé.
**Accessibilité** : textes lisibles, contraste, animations réduites, information jamais donnée par la seule couleur, son coupable.
**Droits** : `check:assets` passe, crédits affichés, rien de reconnaissable d'un jeu existant.

## Critères de réussite
- Chaque ligne porte **oui**, **non** ou **non testé**, avec une preuve. « Non testé » n'est pas « oui ».
- Le contrôle est fait par quelqu'un qui n'a pas écrit le code.

## Vérification
Tirer au sort trois lignes « oui » et les refaire. Si l'une est fausse, recommencer le contrôle.
