// Scripted UI flow with Playwright: open a URL, then run steps (waits, key presses, clicks, JS, screenshots).
//   node tools/flow.mjs outdir "?screen=menu" steps.json [--w=1600 --h=900 --video --mobile --locale=es-ES]
// steps: [{ "wait": 2000 }, { "until": "__app.current.el.className.includes('match')", "timeout": 60000 },
//         { "key": "Enter" }, { "click": ".mm-item" }, { "eval": "..." }, { "shot": "name" }]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = require(execSync('npm root -g').toString().trim() + '/playwright');

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => args.includes(`--${k}`);
const [out, query, stepsFile] = args.filter((a) => !a.startsWith('--'));
mkdirSync(out, { recursive: true });
const steps = JSON.parse(readFileSync(stepsFile, 'utf8'));
const base = opt('base', 'http://localhost:5173/');
const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctxOpts = flag('mobile') ? { ...devices['Pixel 7'], locale: opt('locale', 'es-ES') } : { viewport: { width: Number(opt('w', 1600)), height: Number(opt('h', 900)) }, deviceScaleFactor: 1, locale: opt('locale', 'es-ES') };
if (flag('video')) ctxOpts.recordVideo = { dir: out, size: ctxOpts.viewport ?? { width: 1600, height: 900 } };
const ctx = await browser.newContext(ctxOpts);
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
const t0 = Date.now();
await page.goto(base + query);
await page.waitForFunction('window.__app', null, { timeout: 120000 });
for (const s of steps) {
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.until) await page.waitForFunction(s.until, null, { timeout: s.timeout ?? 120000, polling: 250 });
  if (s.key) { for (const k of [].concat(s.key)) { await page.keyboard.down(k); await page.waitForTimeout(s.hold ?? 60); await page.keyboard.up(k); await page.waitForTimeout(80); } }
  if (s.type) await page.keyboard.type(s.type, { delay: 50 });
  if (s.click) await page.click(s.click);
  if (s.tap) await page.tap(s.tap);
  if (s.eval) console.log('eval:', JSON.stringify(await page.evaluate(s.eval)));
  if (s.shot) { await page.screenshot({ path: `${out}/${s.shot}.png`, timeout: 180000 }); console.log(s.shot, ((Date.now() - t0) / 1000).toFixed(1) + 's'); }
}
const video = page.video();
await page.close();
if (video) { const p = await video.path(); renameSync(p, `${out}/flow.webm`); console.log('video', `${out}/flow.webm`); }
await ctx.close();
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await browser.close();
