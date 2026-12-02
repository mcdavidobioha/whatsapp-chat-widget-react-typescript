import { defineConfig } from 'vite';

// Builds the dependency-free <script> tag bundle: dist/standalone.global.js (+ .map).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'es2018',
    minify: true,
    sourcemap: true,
    lib: {
      entry: 'src/standalone.ts',
      name: 'WhatsAppChatWidgetBundle',
      formats: ['iife'],
      fileName: () => 'standalone.global.js',
    },
  },
});
