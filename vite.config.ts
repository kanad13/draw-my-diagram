import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // Remove Vite's modulepreload loader so the single HTML runs cleanly from file:// without external chunk fetches.
    viteSingleFile({ removeViteModuleLoader: true }),
  ],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    emptyOutDir: true,
  },
});
