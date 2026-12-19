// Pre-renders UI art from the game itself (needs `npm run dev`): fighter bust portraits and stage
// thumbnails, written to client/src/assets/gen/ (bundled by Vite; inlined in the single-file build).
//   node tools/gen-art.mjs [--only=pt|stage] [--ids=a,b]
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(join(execFileSync('npm', ['root', '-g']).toString().trim(), 'x'));
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'client/src/assets/gen');
mkdirSync(out, { recursive: true });
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const only = arg('only');
const base = 'http://localhost:5173/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
const roster = ['volkan', 'escarcha', 'kometa', 'baluarte', 'lumina', 'glitch', 'marejada', 'cadencia', 'raiz', 'umbra', 'prisma', 'torque', 'abisal', 'azogue', 'espinal', 'morilla', 'nebulo', 'scarabeo', 'sepia', 'truena'];
const ids = arg('ids')?.split(',') ?? roster;
if (only !== 'stage') {
  for (const id of ids) {
    const t0 = Date.now();
    await page.goto(`${base}?pt=${id}&size=320`);
    await page.waitForFunction('window.__pt', null, { timeout: 300000 });
    const url = await page.evaluate('window.__pt');
    writeFileSync(join(out, `pt_${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    console.log('pt', id, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
if (only !== 'pt') {
  const stages = ['forja', 'picos', 'templo', 'catedral', 'dojo', 'arrecife', 'servidor', 'carpa', 'bosque', 'estacion'];
  const pairs = [['volkan', 'escarcha'], ['escarcha', 'kometa'], ['baluarte', 'lumina'], ['umbra', 'prisma'], ['raiz', 'cadencia'], ['marejada', 'abisal'], ['glitch', 'torque'], ['cadencia', 'morilla'], ['espinal', 'raiz'], ['kometa', 'nebulo']];
  for (const [i, st] of stages.entries()) {
    const [a, b] = pairs[i];
    await page.goto(`${base}?play&p1=${a}&p2=${b}&stage=${st}&lockstep&events=0`);
    await page.waitForFunction('window.__game?.ready', null, { timeout: 300000 });
    await page.evaluate(() => window.__game.advance(70, window.__game.match.fighters.map(() => 32639)));
    const png = join(out, `_tmp_${st}.png`);
    await page.screenshot({ path: png });
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${png}').convert('RGB'); im=im.resize((480,270), Image.LANCZOS); im.save('${join(out, `stage_${st}.webp`)}', quality=82)`]);
    execFileSync('rm', [png]);
    console.log('stage', st);
  }
}
await browser.close();
