import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import pkg from './package.json' with { type: 'json' };

// React and every dependency stay external, so the app installs one copy of each
const external = [...Object.keys(pkg.peerDependencies), ...Object.keys(pkg.dependencies)];

export default defineConfig({
  publicDir: false,
  plugins: [viteReact()],
  build: {
    lib: {
      // helpers is its own entry so a server can import it without React and Tiptap
      entry: { index: 'src/index.js', helpers: 'src/helpers.js' },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
      cssFileName: 'style',
    },
    sourcemap: true,
    minify: false,
    rolldownOptions: {
      external: (id) => external.some((name) => id === name || id.startsWith(`${name}/`)),
    },
  },
});
