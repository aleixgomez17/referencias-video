// Deterministic gameplay capture: loads a fight in lockstep mode, feeds scripted inputs frame by
// frame, screenshots every `--every` frames and assembles a 60/every fps video with ffmpeg.
// node tools/capture.mjs out.mp4 "<query>" script.json [--every=2] [--w=1280 --h=720] [--shots=dir]
// script.json: [{ "n": 30, "p1": "R", "p2": "L+A" }, ...]  tokens: L R U D (stick), A attack, B special,
// J jump, S shield, G grab, X smash, T taunt, SU super, '-' neutral. Missing players get neutral.
// Without a script file the 3rd argument may be inline JSON. { "eval": "js" } runs code in the page first.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [out, query, scriptArg] = args.filter((a) => !a.startsWith('--'));
const every = Number(opt('every', 2)), W = Number(opt('w', 1280)), H = Number(opt('h', 720));
const shots = opt('shots', '');
const base = opt('base', 'http://localhost:5173/');
const script = JSON.parse(existsSync(scriptArg) ? readFileSync(scriptArg, 'utf8') : scriptArg);
const ENV_NOISE = /GPU stall due to ReadPixels/;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !ENV_NOISE.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
await page.goto(`${base}${query}${query.includes('lockstep') ? '' : '&lockstep'}`);
await page.waitForFunction('window.__game?.ready && window.__input', null, { timeout: 300000 });
const dir = mkdtempSync(join(tmpdir(), 'cap-'));
if (shots) mkdirSync(shots, { recursive: true });
let idx = 0, frame = 0;
const t0 = Date.now();
for (const seg of script) {
  if (seg.eval) await page.evaluate(seg.eval);
  let left = seg.n ?? 0;
  while (left > 0) {
    const k = Math.min(every, left);
    await page.evaluate(([k, seg]) => {
      const { encodeInput, BTN } = window.__input;
      const enc = (s) => {
        if (!s || s === '-') return encodeInput(0, 0, 0);
        let x = 0, y = 0, b = 0;
        for (const t of s.split('+')) {
          if (t === 'L') x = -1; else if (t === 'R') x = 1; else if (t === 'U') y = 1; else if (t === 'D') y = -1;
          else if (t === 'A') b |= BTN.ATTACK; else if (t === 'B') b |= BTN.SPECIAL; else if (t === 'J') b |= BTN.JUMP;
          else if (t === 'S') b |= BTN.SHIELD; else if (t === 'G') b |= BTN.GRAB; else if (t === 'X') b |= BTN.SMASH;
          else if (t === 'T') b |= BTN.TAUNT; else if (t === 'SU') b |= BTN.SUPER;
        }
        return encodeInput(x, y, b);
      };
      const g = window.__game;
      const inputs = g.match.fighters.map((_, i) => enc(seg['p' + (i + 1)]));
      // tap semantics: a token list prefixed with '!' is only held on the first frame of the segment
      g.advance(k, inputs);
    }, [k, seg]);
    left -= k; frame += k;
    const f = join(dir, `f${String(idx++).padStart(5, '0')}.png`);
    await page.screenshot({ path: f });
    if (shots && seg.shot) copyFileSync(f, join(shots, `${seg.shot}.png`));
  }
}
const info = await page.evaluate(() => window.__game.match.fighters.map((f) => ({ st: f.st, x: +f.x.toFixed(2), y: +f.y.toFixed(2), dmg: +f.dmg.toFixed(1), stocks: f.stocks })));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(60 / every), '-i', join(dir, 'f%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]);
if (shots) copyFileSync(join(dir, `f${String(idx - 1).padStart(5, '0')}.png`), join(shots, 'last.png'));
rmSync(dir, { recursive: true });
console.log(out, `${frame} frames, ${idx} shots, ${((Date.now() - t0) / 1000).toFixed(0)}s`, JSON.stringify(info));
console.log(errors.length ? 'CONSOLE:\n' + errors.join('\n') : 'console clean');
await browser.close();
