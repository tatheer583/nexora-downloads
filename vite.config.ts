import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const initialReleases = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, 'public', 'releases.json'), 'utf8'),
);

// Configured cleanly for GitHub Pages subpath: https://tatheer583.github.io/nexora-downloads/
export default defineConfig({
  base: '/nexora-downloads/',
  define: {
    __INITIAL_RELEASES_MANIFEST__: JSON.stringify(initialReleases),
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'framer-motion', 'lucide-react'],
        },
      },
    },
  },
});
