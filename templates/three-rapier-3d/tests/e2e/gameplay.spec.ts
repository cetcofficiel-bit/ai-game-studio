import { expect, expectState, openGame, snapshot, test, waitReady } from './studio-fixtures';

interface State {
  player: { x: number; y: number; z: number };
  crates: { x: number; y: number; z: number }[];
  grounded: boolean;
  jumps: number;
  delivered: number;
  wins: number;
}

test('le joueur se déplace, saute et pousse une caisse', async ({ page }) => {
  await openGame(page);
  const start = await expectState<State>(page, (s) => s.grounded, 'au sol');
  await page.keyboard.press('Space');
  await expectState<State>(page, (s) => s.jumps === 1, 'il saute');
  await expectState<State>(page, (s) => s.grounded, 'il retombe');

  await page.keyboard.down('ArrowUp');
  await expectState<State>(page, (s) => s.crates[0]!.z < start.crates[0]!.z - 1, 'la caisse avance');
  await expectState<State>(page, (s) => s.delivered === 1, 'la caisse atteint la zone', 20_000);
  await expect(page.getByText('Caisses 1/2')).toBeVisible();
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyR');
  await expectState<State>(page, (s) => Math.abs(s.player.z - start.player.z) < 0.1, 'recommencer replace tout');
});

test('les boutons tactiles fonctionnent', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'réservé au mobile');
  await openGame(page);
  const forward = page.getByRole('button', { name: 'Avancer' });
  await expect(forward).toBeVisible();
  await forward.dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
  await expectState<State>(page, (s) => s.player.z < 5, 'il avance');
  await forward.dispatchEvent('pointerup', { pointerId: 1 });
});

test('le record survit au rechargement et s’affiche', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() =>
    localStorage.setItem(
      '__GAME_SLUG__:prod:main',
      JSON.stringify({ version: 1, savedAt: 0, data: { bestTime: 21.4, wins: 3 } }),
    ),
  );
  await page.reload();
  await waitReady(page);
  expect((await snapshot<State>(page)).wins).toBe(3);
  await expect(page.getByText('record 21.4 s')).toBeVisible();
});
