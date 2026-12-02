import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The playground imports the widget straight from ../src, so it always shows the code in this checkout.
// base './' keeps asset paths relative, so it deploys to GitHub Pages under any repository name.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    // The widget starts with a "use client" directive for Next.js. It means nothing in a plain Vite app.
    rollupOptions: { onwarn(warning, warn) { if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning); } },
  },
});
