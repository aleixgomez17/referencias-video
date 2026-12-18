// Usage: node tools/shots.mjs [url] [outDir] [--video] [--chars=volkan,kometa] [--grid]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/';
const out = args.find((a) => !a.startsWith('http') && !a.startsWith('--')) ?? 'artifacts/shots';
const video = args.includes('--video');
const grid = args.includes('--grid');
const charsArg = args.find((a) => a.startsWith('--chars='));
const only = charsArg ? charsArg.slice(8).split(',') : null;
const W = Number((args.find((a) => a.startsWith('--w=')) ?? '--w=1600').slice(4));
const H = Number((args.find((a) => a.startsWith('--h=')) ?? '--h=900').slice(4));
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, ...(video ? { recordVideo: { dir: out, size: { width: W, height: H } } } : {}) });
const page = await ctx.newPage();
const errors = [];
// Headless SwiftShader composites WebGL canvases in software and logs this for ANY WebGL page
// (verified with a blank clear-colour canvas). It is environment noise, not a game warning.
const ENV_NOISE = /GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels/;
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
await page.goto(url);
await page.waitForFunction(() => window.__gallery?.ready, null, { timeout: 180000 });
const roster = await page.evaluate(() => window.__roster.map((c) => c.id));
const ids = only ?? roster;
for (const id of ids) {
  const i = roster.indexOf(id.toLowerCase());
  if (i < 0) continue;
  await page.evaluate((k) => window.__gallery.select(k), i);
  await page.waitForTimeout(video ? 4500 : 2200);
  await page.screenshot({ path: path.join(out, `${String(i + 1).padStart(2, '0')}_${id}.png`) });
}
if (grid) {
  await page.evaluate(() => window.__gallery.setView('todos'));
  await page.waitForTimeout(video ? 6000 : 3000);
  await page.screenshot({ path: path.join(out, `grid.png`) });
}
const info = await page.evaluate(() => window.__gallery.info);
console.log('info', JSON.stringify(info));
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await ctx.close();
await browser.close();
