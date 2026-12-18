// Per-character physics constants derived from the data sheet (CharacterDef.stats) in sim units.
// Data sheet speeds are "decimetres per frame": multiply by 0.1 to get u/frame.
import { ROSTER } from '../characters/index.ts';
import type { CharacterDef } from '../characters/types.ts';

export interface Phys {
  c: CharacterDef;
  walk: number; run: number; dash: number; air: number; airAcc: number;
  g: number; fall: number; ff: number;
  jumpV: number; hopV: number; djV: number;
  jumpsquat: number; traction: number; jumps: number;
  w: number; h: number; weight: number;
  float: boolean; glide: boolean;
  reach: number;
}

const K = 0.1;
const cache = new Map<number, Phys>();

export function phys(ci: number): Phys {
  let p = cache.get(ci);
  if (p) return p;
  const c = ROSTER[ci];
  const s = c.stats;
  const g = s.gravity * K; // u/f²
  const v = (h: number) => Math.sqrt(2 * g * h);
  // hurtbox: data heights run 1.6–2.6; keep the sim body slimmer than the silhouette
  const h = c.body.height * 0.82, w = Math.min(0.95, Math.max(0.55, c.body.width * 0.6));
  p = {
    c,
    walk: s.walk * K, run: s.run * K, dash: s.dashInitial * K, air: s.air * K, airAcc: s.airAccel * K,
    g, fall: s.fall * K, ff: s.fastFall * K,
    jumpV: v(s.jumpH), hopV: v(s.hopH), djV: v(s.jumpH * 0.88),
    jumpsquat: s.jumpsquat, traction: s.traction * K, jumps: s.jumps,
    w, h, weight: s.weight,
    float: !!s.float, glide: !!s.glide,
    reach: 0.75 + c.ratings.range * 0.07,
  };
  cache.set(ci, p);
  return p;
}
