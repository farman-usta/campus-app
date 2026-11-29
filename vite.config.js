import { defineConfig } from 'vite';

// base './' makes every built asset path relative, which the Android WebView needs.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
