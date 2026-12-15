import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = { '/api': { target: 'http://127.0.0.1:' + (process.env.CITADEL_API_PORT || '8000'), ws: true } };

export default defineConfig({
  publicDir: false,
  server: { proxy },
  preview: { proxy },
  build: { rollupOptions: { output: { manualChunks: { ethers: ['ethers'] } } } },
  plugins: [
    react(),
    {
      name: 'font-license-notices',
      async generateBundle() {
        for (const font of ['vt323', 'ibm-plex-mono', 'ibm-plex-sans', 'space-mono', 'space-grotesk']) {
          const source = await readFile(new URL('./node_modules/@fontsource/' + font + '/LICENSE', import.meta.url), 'utf8');
          this.emitFile({ type: 'asset', fileName: 'licenses/' + font + '.txt', source });
        }
      }
    }
  ]
});
