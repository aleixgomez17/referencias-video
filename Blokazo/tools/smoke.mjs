// Smoke test of every screen: opens each deep link, waits for the screen to settle, takes a small
// screenshot and fails (exit 1) on any console error/warning or page error.
//   node tools/smoke.mjs [outdir=artifacts/smoke] [--base=http://localhost:5173/] [--w=960 --h=540] [--mobile|--landscape] [--only=menu,match]
// Needs `npm run dev` (or a build served by `npm start` with --base=http://localhost:2567/).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = require(execSync('npm root -g').toString().trim() + '/playwright');

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = args.find((a) => !a.startsWith('--')) ?? 'artifacts/smoke';
const base = opt('base', 'http://localhost:5173/');
const mobile = args.includes('--mobile') || args.includes('--landscape');
const device = args.includes('--landscape') ? 'Pixel 7 landscape' : 'Pixel 7';
const only = opt('only', '').split(',').filter(Boolean);
mkdirSync(out, { recursive: true });

const SCREENS = [
  ['menu', '?screen=menu'],
  ['select', '?screen=select&p1=lumina&p2=torque'],
  ['stage', '?screen=stage'],
  ['settings', '?screen=settings'],
  ['modes', '?screen=modes'],
  ['capsules', '?screen=capsules'],
  ['collection', '?screen=collection'],
  ['missions', '?screen=missions'],
  ['tourney', '?screen=tourney'],
  ['online', '?screen=online'],
  ['replays', '?screen=replays'],
  ['match', '?screen=versus&p1=espinal&p2=prisma&cpu2=4&stage=templo', 'match'],
  ['training', '?screen=versus&mode=training&p1=glitch&p2=baluarte&cpu2=1', 'match'],
  ['tutorial', '?screen=versus&mode=tutorial&p1=volkan&p2=raiz&cpu2=1', 'match'],
];
const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(mobile ? { ...devices[device], locale: 'es-ES' } : { viewport: { width: Number(opt('w', 960)), height: Number(opt('h', 540)) }, deviceScaleFactor: 1, locale: 'es-ES' });
const fails = [];
for (const [name, q, until] of SCREENS.filter(([n]) => !only.length || only.includes(n))) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  const t0 = Date.now();
  try {
    await page.goto(base + q);
    await page.waitForFunction('window.__app && __app.current && __app.current.el.classList.contains("in")', null, { timeout: 180000 });
    // a match is reached through the VS screen; wait until its game has loaded
    if (until === 'match') await page.waitForFunction('__app.current.p && __app.current.p.game && __app.current.p.game.ready', null, { timeout: 400000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}${mobile ? (device.includes('landscape') ? '_l' : '_m') : ''}.png`, timeout: 180000 });
  } catch (e) { errors.push('[smoke] ' + String(e.message).split('\n')[0]); }
  console.log(`${errors.length ? '✗' : '✓'} ${name.padEnd(11)} ${((Date.now() - t0) / 1000).toFixed(1)}s${errors.length ? '\n    ' + errors.join('\n    ') : ''}`);
  if (errors.length) fails.push(name);
  await page.close();
}
await browser.close();
console.log(fails.length ? `FAILED: ${fails.join(', ')}` : `all screens clean`);
process.exit(fails.length ? 1 : 0);
