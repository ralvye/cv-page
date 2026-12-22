import { rmSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Universo es la página principal. No se vacía web/ porque ahí también viven los juegos.
  plugins: [
    {
      name: 'limpiar-assets',
      apply: 'build',
      buildStart: () => rmSync(new URL('../web/assets', import.meta.url), { recursive: true, force: true }),
    },
  ],
  build: {
    outDir: '../web',
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
  },
});
