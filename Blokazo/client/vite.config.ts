import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { simHash } from '../shared/simhash.mjs';

export default defineConfig({
  resolve: { alias: { '@shared': fileURLToPath(new URL('../shared/src', import.meta.url)) } },
  define: { __SIM_HASH__: JSON.stringify(simHash()) },
  server: { port: 5173, host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
