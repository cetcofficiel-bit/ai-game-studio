import { studioPlaywright } from './playwright.studio';

const port = Number(process.env.E2E_PORT ?? 4173);
const serverPort = port + 1000;

export default studioPlaywright({
  port,
  webServer: [
    {
      command: 'npm run start:server',
      env: { PORT: String(serverPort) },
      port: serverPort,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run build:e2e && npm run preview -- --outDir dist-e2e --port ${port} --strictPort`,
      env: { VITE_SERVER_URL: `http://localhost:${serverPort}` },
      url: `http://localhost:${port}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
