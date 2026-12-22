import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const { name } = JSON.parse(readFileSync('./package.json', 'utf8')) as { name: string };

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : le même build fonctionne à la racine et dans une préversion.
  base: './',
  plugins: [react()],
  define: { __GAME_ID__: JSON.stringify(name) },
  build: {
    target: 'es2022',
    outDir: mode === 'e2e' ? 'dist-e2e' : 'dist',
    // Les moteurs de jeu dépassent la limite par défaut ; le budget réel est dans package.json.
    chunkSizeWarningLimit: 6000,
  },
  test: { include: ['tests/unit/**/*.test.{ts,tsx}'], environment: 'node' },
}));
