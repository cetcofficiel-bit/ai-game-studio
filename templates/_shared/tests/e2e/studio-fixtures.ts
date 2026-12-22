import { test as base, expect, type Page } from '@playwright/test';
import type { GameBridge } from '../../src/studio/test-bridge';

declare global {
  interface Window {
    __GAME__?: GameBridge;
  }
}

/** Échoue si une page affiche une erreur ou rate une requête pendant le test. */
export const test = base.extend<{ failOnPageErrors: void }>({
  failOnPageErrors: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(`exception : ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(`console : ${m.text()}`);
      });
      page.on('response', (r) => {
        if (r.status() >= 400) problems.push(`HTTP ${r.status()} : ${r.url()}`);
      });
      await use();
      expect(problems, 'erreurs relevées dans la page').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function openGame(page: Page, path = './'): Promise<void> {
  await page.goto(path);
  await waitReady(page);
}

export async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__GAME__?.ready === true, undefined, { timeout: 20_000 });
}

export async function snapshot<T>(page: Page): Promise<T> {
  return (await page.evaluate(() => window.__GAME__!.snapshot())) as T;
}

/** Attend qu'une condition sur l'état du jeu devienne vraie. */
export async function expectState<T>(
  page: Page,
  check: (state: T) => boolean,
  message: string,
  timeout = 10_000,
): Promise<T> {
  let last: T | undefined;
  await expect
    .poll(
      async () => {
        last = await snapshot<T>(page);
        return check(last);
      },
      { message, timeout, intervals: [50] },
    )
    .toBe(true);
  return last as T;
}
