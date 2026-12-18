// Gallery screenshots + optional video (dev server must be running).
// Usage: node tools/shots.mjs [outDir] [--video] [--chars=volkan,kometa] [--grid] [--base=http://localhost:5173/]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = args.find((a) => !a.startsWith('--')) ?? 'artifacts/shots';
const video = args.includes('--video');
const grid = args.includes('--grid');
const only = opt('chars', null)?.split(',') ?? null;
const W = Number(opt('w', 1600)), H = Number(opt('h', 900));
const base = opt('base', 'http://localhost:5173/');
fs.mkdirSync(out, { recursive: true });

const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, ...(video ? { recordVideo: { dir: out, size: { width: W, height: H } } } : {}) });
const errors = [];
const open = async (q) => {
  const page = await ctx.newPage();
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  await page.goto(base + q);
  await page.waitForFunction(() => window.__gallery?.ready, null, { timeout: 300000 });
  return page;
};
const page = await open('?');
const roster = await page.evaluate(() => window.__roster.map((c) => c.id));
for (const id of only ?? roster) {
  const i = roster.indexOf(id);
  if (i < 0) continue;
  await page.evaluate((k) => window.__gallery.select(k), i);
  await page.waitForTimeout(video ? 4000 : 2500);
  await page.screenshot({ path: path.join(out, `${String(i + 1).padStart(2, '0')}_${id}.png`) });
}
await page.close();
if (grid) {
  for (let g = 0; g < roster.length; g += 5) {
    const p = await open(`?view=grid&chars=${roster.slice(g, g + 5).join(',')}&still&ui=0`);
    await p.waitForTimeout(2000);
    await p.screenshot({ path: path.join(out, `lineup_${g / 5 + 1}.png`) });
    await p.close();
  }
}
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await ctx.close();
await browser.close();
