import { expect, expectState, openGame, snapshot, test, waitReady } from './studio-fixtures';

interface State {
  x: number;
  y: number;
  vx: number;
  onGround: boolean;
  collected: number;
  jumps: number;
  won: boolean;
  best: number | null;
}

test('le héros court et saute au clavier', async ({ page }) => {
  await openGame(page);
  const start = await expectState<State>(page, (s) => s.onGround, 'le héros touche le sol');
  await page.keyboard.down('ArrowRight');
  await expectState<State>(page, (s) => s.x > start.x + 60, 'il avance');
  await page.keyboard.up('ArrowRight');
  await expectState<State>(page, (s) => s.vx === 0, 'il s’arrête');

  await page.keyboard.down('Space');
  await expectState<State>(page, (s) => s.jumps === 1 && !s.onGround, 'il saute');
  await page.keyboard.up('Space');
  await expectState<State>(page, (s) => s.onGround, 'il retombe');
});

test('un bloc arrête le héros, tomber dans le trou recommence le niveau', async ({ page }) => {
  await openGame(page);
  const start = await expectState<State>(page, (s) => s.onGround, 'au sol');
  await page.keyboard.down('ArrowRight');
  // Le bloc posé avant le trou arrête le héros ; il faut sauter pour passer.
  await expectState<State>(page, (s) => s.x > 13 * 48 - 40, 'il atteint le bloc');
  await page.waitForTimeout(300);
  expect((await snapshot<State>(page)).x, 'arrêté par le bloc').toBeLessThan(13 * 48);
  await page.keyboard.press('Space', { delay: 250 });
  await expectState<State>(page, (s) => s.x > 15 * 48, 'il franchit le bloc');
  await expectState<State>(page, (s) => s.x < start.x + 200, 'retour au départ après la chute');
  await page.keyboard.up('ArrowRight');
});

test('les boutons tactiles déplacent le héros', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'réservé au mobile');
  await openGame(page);
  const start = await expectState<State>(page, (s) => s.onGround, 'au sol');
  const right = page.getByRole('button', { name: 'Droite' });
  await expect(right).toBeVisible();
  await right.dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
  await expectState<State>(page, (s) => s.x > start.x + 60, 'il avance');
  await right.dispatchEvent('pointerup', { pointerId: 1 });
  await expectState<State>(page, (s) => s.vx === 0, 'il s’arrête');
});

test('le meilleur temps survit au rechargement', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    localStorage.setItem(
      '__GAME_SLUG__:prod:main',
      JSON.stringify({ version: 1, savedAt: 0, data: { best: { 'Salle d’essai': 12.5 }, muted: false } }),
    );
  });
  await page.reload();
  await waitReady(page);
  expect((await snapshot<State>(page)).best).toBe(12.5);
});
