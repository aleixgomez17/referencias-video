// Fingerprint of the deterministic simulation sources (sim rules + character data). Two builds with
// different fingerprints would desync online, so the server refuses mismatched clients. Used by the
// Vite config (baked into the client), the room server and tools; never shipped as source.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./src/', import.meta.url));
const DIRS = ['sim', 'characters'];

export function simHash() {
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d).sort()) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.ts')) files.push(p); } };
  for (const d of DIRS) walk(join(ROOT, d));
  let h = 0x811c9dc5;
  for (const f of files) {
    const s = f.slice(ROOT.length).replace(/\\/g, '/') + '\n' + readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(36);
}
