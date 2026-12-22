import { expect, expectState, openGame, snapshot, test, waitReady } from './studio-fixtures';

interface State {
  time: number;
  speed: number;
  resources: { energy: number; parts: number };
  buildings: { panel: number; press: number; depot: number };
}

test('le temps produit, et la pause l’arrête', async ({ page }) => {
  await openGame(page);
  await expectState<State>(page, (s) => s.time > 1 && s.resources.energy > 20, 'l’énergie monte');
  await page.getByRole('button', { name: 'Pause' }).click();
  const paused = await snapshot<State>(page);
  await page.waitForTimeout(800);
  expect((await snapshot<State>(page)).time).toBe(paused.time);
});

test('construire coûte des pièces et survit au rechargement', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: /Construire : 15 pièces/ }).click();
  await expect(page.getByTestId('count-press')).toHaveText('1');
  expect((await snapshot<State>(page)).resources.parts).toBeLessThan(40);
  await page.reload();
  await waitReady(page);
  await expect(page.getByTestId('count-press')).toHaveText('1');
});

test('un achat trop cher est désactivé', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: /Construire : 25 pièces/ }).click();
  await expect(page.getByRole('button', { name: /Construire : 38 pièces/ })).toBeDisabled();
});

test('exporter puis importer restaure la partie, un texte invalide est refusé', async ({ page }) => {
  await openGame(page);
  await page.getByText('Sauvegarde', { exact: true }).click();
  await page.getByRole('button', { name: 'Exporter' }).click();
  await page.getByRole('button', { name: /Construire : 13 pièces/ }).click();
  await expect(page.getByTestId('count-panel')).toHaveText('2');
  await page.getByRole('button', { name: 'Importer' }).click();
  await expect(page.getByTestId('count-panel')).toHaveText('1');
  await page.getByLabel('Texte de sauvegarde').fill('bonjour');
  await page.getByRole('button', { name: 'Importer' }).click();
  await expect(page.getByRole('alert')).toContainText('pas une sauvegarde');
});

test('une sauvegarde corrompue est signalée et la copie restaurée', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: /Construire : 15 pièces/ }).click();
  await page.getByRole('button', { name: /Construire : 13 pièces/ }).click();
  // Exécuté après la dernière sauvegarde de la page et avant le nouveau démarrage du jeu.
  await page.addInitScript(() => localStorage.setItem('__GAME_SLUG__:prod:main', '{cassé'));
  await page.reload();
  await waitReady(page);
  await expect(page.getByRole('status')).toContainText('copie précédente');
  await expect(page.getByTestId('count-press')).toHaveText('1');
});
