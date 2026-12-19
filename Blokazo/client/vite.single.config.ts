// Single-file build: the whole game (code, workers, fonts, generated art) in one self-contained HTML.
//   npm run build:single  →  client/dist-single/index.html
import { defineConfig, mergeConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import base from './vite.config.ts';

export default mergeConfig(base, defineConfig({
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: { outDir: 'dist-single', assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 100_000 },
}));
