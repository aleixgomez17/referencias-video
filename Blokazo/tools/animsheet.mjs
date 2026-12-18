// Contact sheet of animation poses from the gallery's clip preview.
// node tools/animsheet.mjs out.png <charId> "idle,walk,fsmash:0/8/14/20/30" [--cols=6] [--yaw=1.15] [--w=360 --h=420]
// Clips without explicit frames get 6 frames spread over their length.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [out, id, list] = args.filter((a) => !a.startsWith('--'));
const W = Number(opt('w', 360)), H = Number(opt('h', 420)), cols = Number(opt('cols', 6)), yaw = opt('yaw', '1.15');
const base = opt('base', 'http://localhost:5173/');
const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
await page.goto(`${base}?c=${id}&anim=idle&at=0&still&ui=0&a=${yaw}&cam=full`);
await page.waitForFunction('window.__gallery?.ready', null, { timeout: 300000 });
const dir = mkdtempSync(join(tmpdir(), 'sheet-'));
let n = 0;
for (const item of list.split(',')) {
  const [clip, fr] = item.split(':');
  const len = await page.evaluate((c) => { const a = window.__gallery.slots[window.__gallery.current].anim; return a.clip(c)?.len ?? 0; }, clip);
  const frames = fr ? fr.split('/').map(Number) : Array.from({ length: 6 }, (_, i) => Math.round((len * i) / 5));
  for (const at of frames) {
    await page.evaluate(([c, t]) => { const a = window.__gallery.slots[window.__gallery.current].anim; a.preview = { clip: c, speed: 1, at: t }; }, [clip, at]);
    await page.waitForTimeout(450);
    await page.screenshot({ path: join(dir, `f${String(n++).padStart(3, '0')}.png`) });
  }
  console.log(clip, 'len', len, 'frames', frames.join('/'));
}
const rows = Math.ceil(n / cols);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, 'f%03d.png'), '-vf', `tile=${cols}x${rows}`, '-frames:v', '1', out]);
rmSync(dir, { recursive: true });
console.log(out, errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await browser.close();
