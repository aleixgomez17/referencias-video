// Bakes the 20 roster portraits into client/src/assets/portraits/<id>.png.
// Usage: (dev server running) node tools/portraits.mjs [baseUrl]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(process.execPath, '../../lib/node_modules/playwright'))); }

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'client/src/assets/portraits');
const base = process.argv[2] || 'http://localhost:5173/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await p.goto(base + '?bake&nofx');
await p.waitForFunction(() => window.__gallery && window.__gallery.ready, null, { timeout: 300000 });
const list = await p.evaluate(() => window.__gallery.bakedPortraits);
for (const { id, url } of list) {
  writeFileSync(join(out, id + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('portrait', id);
}
await b.close();
