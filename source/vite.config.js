import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: '../web/carreras',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
  },
});
