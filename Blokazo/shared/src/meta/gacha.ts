// Capsules (gacha) — SKINS ONLY, NO REAL MONEY. Capsules are bought with coins earned by playing.
// Rates: Común 60 % · Raro 28 % · Épico 9 % · Legendario 2.7 % · Mítico 0.3 %.
// A ten-capsule pull guarantees at least one Épico or better. A Legendario (or Mítico) is guaranteed
// on the 80th capsule without one (pity, reset by any Legendario/Mítico). Duplicates become fragments,
// which buy a chosen skin in the Collection. Pure and seeded: the same state always rolls the same.
import { ROSTER } from '../characters/index.ts';
import type { Rarity } from '../characters/types.ts';

export const RARITIES: Rarity[] = ['comun', 'raro', 'epico', 'legendario', 'mitico'];
export const RATES: Record<Rarity, number> = { comun: 0.6, raro: 0.28, epico: 0.09, legendario: 0.027, mitico: 0.003 };
export const PITY = 80;
export const COST_ONE = 100;
export const COST_TEN = 900;
/** fragments granted by a duplicate */
export const DUP_FRAGS: Record<Rarity, number> = { comun: 5, raro: 15, epico: 50, legendario: 150, mitico: 400 };
/** fragment price of a chosen skin in the Collection */
export const FRAG_PRICE: Record<Rarity, number> = { comun: 40, raro: 120, epico: 360, legendario: 1000, mitico: 2600 };

export interface GachaState { seed: number; pity: number; owned: string[]; frags: number; pulls: number }
export interface PullResult { skin: string; char: string; index: number; rarity: Rarity; dup: boolean; frags: number; pity: boolean; guaranteed: boolean }

export const skinKey = (char: string, index: number) => `${char}:${index}`;

/** Every skin that can come out of a capsule (each fighter's default skin is always owned). */
export function pool(): Record<Rarity, { char: string; index: number }[]> {
  const out: Record<Rarity, { char: string; index: number }[]> = { comun: [], raro: [], epico: [], legendario: [], mitico: [] };
  for (const c of ROSTER) c.skins.forEach((s, i) => { if (i > 0) out[s.rarity].push({ char: c.id, index: i }); });
  return out;
}
export function defaultOwned(): string[] { return ROSTER.map((c) => skinKey(c.id, 0)); }

function rnd(st: GachaState): number {
  // mulberry32 step
  let a = (st.seed = (st.seed + 0x6d2b79f5) >>> 0);
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

function rollRarity(st: GachaState, min: Rarity = 'comun'): Rarity {
  const allowed = RARITIES.slice(RARITIES.indexOf(min));
  const total = allowed.reduce((s, r) => s + RATES[r], 0);
  let x = rnd(st) * total;
  for (const r of allowed) { x -= RATES[r]; if (x < 0) return r; }
  return allowed[allowed.length - 1];
}

function grant(st: GachaState, rarity: Rarity, flags: { pity: boolean; guaranteed: boolean }): PullResult {
  const list = pool()[rarity];
  const pick = list[Math.floor(rnd(st) * list.length)];
  const key = skinKey(pick.char, pick.index);
  const dup = st.owned.includes(key);
  const frags = dup ? DUP_FRAGS[rarity] : 0;
  if (dup) st.frags += frags; else st.owned.push(key);
  st.pulls++;
  st.pity = rarity === 'legendario' || rarity === 'mitico' ? 0 : st.pity + 1;
  return { skin: key, char: pick.char, index: pick.index, rarity, dup, frags, ...flags };
}

/** Open `n` capsules (1 or 10), mutating the state. */
export function pull(st: GachaState, n: 1 | 10): PullResult[] {
  const out: PullResult[] = [];
  for (let i = 0; i < n; i++) {
    let rarity: Rarity;
    let pity = false, guaranteed = false;
    if (st.pity + 1 >= PITY) { rarity = rollRarity(st, 'legendario'); pity = true; }
    else rarity = rollRarity(st);
    // ten-pull guarantee: the last capsule is at least Épico if none came out before
    if (n === 10 && i === 9 && !out.some((r) => RARITIES.indexOf(r.rarity) >= 2) && RARITIES.indexOf(rarity) < 2) { rarity = rollRarity(st, 'epico'); guaranteed = true; }
    out.push(grant(st, rarity, { pity, guaranteed }));
  }
  return out;
}

/** Buy a specific skin with fragments. Returns false if not affordable or already owned. */
export function craft(st: GachaState, char: string, index: number): boolean {
  const c = ROSTER.find((r) => r.id === char);
  const s = c?.skins[index];
  if (!c || !s) return false;
  const key = skinKey(char, index);
  if (st.owned.includes(key) || st.frags < FRAG_PRICE[s.rarity]) return false;
  st.frags -= FRAG_PRICE[s.rarity];
  st.owned.push(key);
  return true;
}
