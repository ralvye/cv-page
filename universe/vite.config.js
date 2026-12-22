import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: '../web/universe',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
  },
  // El contenido del CV se importa desde ../source/src/content.js
  server: { fs: { allow: ['..'] } },
});
