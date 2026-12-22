import type { Page } from '@playwright/test';
import { expect, expectState, openGame, snapshot, test } from './studio-fixtures';

interface State {
  screen: 'join' | 'play';
  id: string;
  local: { x: number; z: number } | null;
  waiting: number;
  players: { id: string; name: string; x: number; z: number; score: number }[];
}

async function join(page: Page, name: string, code: string): Promise<State> {
  await openGame(page, `./?salle=${code}`);
  await page.getByLabel('Votre pseudo').fill(name);
  await page.getByRole('button', { name: 'Jouer' }).click();
  return expectState<State>(page, (s) => s.screen === 'play' && s.local !== null, `${name} est entré`);
}

/** Une salle par essai : les tests en parallèle ne se croisent pas. */
const newCode = (): string => `test-${Math.random().toString(36).slice(2, 10)}`;

test('deux joueurs se voient et l’un voit bouger l’autre', async ({ page, browser, baseURL }) => {
  const code = newCode();
  const a = await join(page, 'Ana', code);
  const context = await browser.newContext({ baseURL });
  const other = await context.newPage();
  const b = await join(other, 'Bo', code);
  await expectState<State>(page, (s) => s.players.some((p) => p.id === b.id), 'Ana voit Bo');

  const from = b.local!;
  const key = from.x > 0 ? 'ArrowLeft' : 'ArrowRight';
  await other.keyboard.down(key);
  await expectState<State>(
    page,
    (s) => Math.abs((s.players.find((p) => p.id === b.id)?.x ?? from.x) - from.x) > 1.5,
    'Ana voit Bo se déplacer',
  );
  await other.keyboard.up(key);

  // Une fois tout traité, la prédiction locale et le serveur sont d'accord.
  const settled = await expectState<State>(other, (s) => s.waiting === 0, 'toutes les commandes sont traitées');
  const onServer = settled.players.find((p) => p.id === b.id)!;
  expect(settled.local!.x).toBeCloseTo(onServer.x, 5);

  await context.close();
  const perf = await page.evaluate(() => window.__GAME__!.perf!());
  expect(perf.average, 'coût CPU moyen d’une image').toBeLessThan(33);
  expect((await snapshot<State>(page)).id).toBe(a.id);
});

test('le pseudo est retenu', async ({ page }) => {
  await join(page, 'Zoé', newCode());
  await page.reload();
  await expect(page.getByLabel('Votre pseudo')).toHaveValue('Zoé');
});

test('les boutons tactiles déplacent le joueur', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'réservé au mobile');
  const me = await join(page, 'Mobi', newCode());
  const name = me.local!.z > 0 ? 'Avancer' : 'Reculer';
  await page.getByRole('button', { name }).dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
  await expectState<State>(page, (s) => Math.abs(s.local!.z - me.local!.z) > 1, 'il se déplace');
});
