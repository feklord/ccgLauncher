import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        // Dois preloads independentes: o da interface e o de volume das páginas de jogo.
        input: {
          index: resolve('src/preload/index.ts'),
          'game-audio': resolve('src/preload/game-audio.ts'),
        },
      },
    },
  },
  renderer: {
    plugins: [react()],
  },
});
