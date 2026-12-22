import { existsSync } from 'node:fs';
import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';

/** Chromium préinstallé dans Claude Code Web ; ailleurs, Playwright utilise le sien. */
const CLOUD_CHROMIUM = '/opt/pw-browsers/chromium';
const executablePath = process.env.STUDIO_CHROMIUM ?? (existsSync(CLOUD_CHROMIUM) ? CLOUD_CHROMIUM : undefined);

type WebServer = NonNullable<PlaywrightTestConfig['webServer']>;

export function studioPlaywright(options: { port: number; webServer: WebServer }): PlaywrightTestConfig {
  const isCI = Boolean(process.env.CI);
  return defineConfig({
    testDir: './tests/e2e',
    outputDir: './test-results',
    timeout: 45_000,
    forbidOnly: isCI,
    retries: isCI ? 1 : 0,
    // Le rendu 3D logiciel sature le processeur : trop de tests en parallèle fausse les délais.
    workers: 2,
    reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
    use: {
      baseURL: `http://localhost:${options.port}/`,
      trace: 'on-first-retry',
      screenshot: 'only-on-failure',
      launchOptions: {
        executablePath,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      },
    },
    projects: [
      { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
      { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ],
    webServer: options.webServer,
  });
}
