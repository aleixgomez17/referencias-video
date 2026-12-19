// Screenshot one or more gallery/game URLs.
// node tools/snap.mjs out.png "?c=volkan&still" [out2.png "?..."] [--w=1600 --h=900 --wait=1500 --ready=__gallery.ready]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const pairs = args.filter((a) => !a.startsWith('--'));
const W = Number(opt('w', 1600)), H = Number(opt('h', 900)), wait = Number(opt('wait', 1500));
const base = opt('base', 'http://localhost:5173/');
const ready = opt('ready', '__gallery.ready');
const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: opt('locale', 'es-ES') });
const errors = [];
for (let i = 0; i < pairs.length; i += 2) {
  const page = await ctx.newPage();
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  const t0 = Date.now();
  await page.goto(base + pairs[i + 1]);
  await page.waitForFunction(`window.${ready}`, null, { timeout: 300000 });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: pairs[i] });
  console.log(pairs[i], ((Date.now() - t0) / 1000).toFixed(1) + 's');
  await page.close();
}
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await browser.close();
