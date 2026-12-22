import { expect, openGame, test } from './studio-fixtures';

test('le jeu démarre, sans erreur ni débordement', async ({ page }) => {
  await openGame(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'défilement horizontal').toBeLessThanOrEqual(0);
  // Les erreurs de console et les requêtes en échec sont contrôlées par la fixture.
});

test('la boucle tient son budget CPU', async ({ page }) => {
  await openGame(page);
  await page.waitForTimeout(1500);
  const perf = await page.evaluate(() => window.__GAME__?.perf?.() ?? null);
  test.skip(perf === null, 'ce jeu ne mesure pas sa boucle');
  // Seuil large : garde-fou contre une régression grave. Le rendu logiciel des machines de test
  // est bien plus lent qu'un GPU ; l'objectif réel (16 ms) se mesure sur un vrai appareil.
  expect(perf!.average).toBeLessThan(33);
});
