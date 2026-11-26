import { fileURLToPath } from 'node:url';

import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

// `vite example` uses the source; `vite build example` uses the built package, as an app would
export default defineConfig(({ command }) => ({
  root,
  plugins: [viteReact()],
  resolve: {
    alias: {
      '@labnol/email-editor/style.css': command === 'build' ? `${root}../dist/style.css` : `${root}../src/style.css`,
      '@labnol/email-editor': command === 'build' ? `${root}../dist/index.js` : `${root}../src/index.js`,
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // The demo is one page that bundles React, Tiptap and the Markdown parser (~750 kB, ~240 kB gzipped).
    // It is only a test harness; the package itself is built separately and is far smaller.
    chunkSizeWarningLimit: 1000,
  },
}));
