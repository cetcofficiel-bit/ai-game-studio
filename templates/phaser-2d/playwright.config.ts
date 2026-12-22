import { studioPlaywright } from './playwright.studio';

const port = Number(process.env.E2E_PORT ?? 4173);

export default studioPlaywright({
  port,
  webServer: {
    command: `npm run build:e2e && npm run preview -- --outDir dist-e2e --port ${port} --strictPort`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
