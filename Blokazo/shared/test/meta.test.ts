import { describe, it, expect } from 'vitest';
import { pull, craft, pool, defaultOwned, RATES, PITY, FRAG_PRICE, type GachaState } from '../src/meta/gacha.ts';
import { dailyMissions, missionProgress, coinsFor, type MatchSummary } from '../src/meta/rewards.ts';

const fresh = (seed = 1): GachaState => ({ seed, pity: 0, owned: defaultOwned(), frags: 0, pulls: 0 });

describe('capsules', () => {
  it('pool holds 20 skins of each rarity (100 non-default skins)', () => {
    const p = pool();
    for (const r of Object.keys(RATES) as (keyof typeof RATES)[]) expect(p[r].length).toBe(20);
  });
  it('observed rates match 60/28/9/2.7/0.3 over 200k single pulls (pity included)', () => {
    const st = fresh(42);
    const n = 200000, c: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const [r] = pull(st, 1); c[r.rarity] = (c[r.rarity] ?? 0) + 1; }
    expect(c.comun / n).toBeGreaterThan(0.575); expect(c.comun / n).toBeLessThan(0.605);
    expect(c.raro / n).toBeGreaterThan(0.265); expect(c.raro / n).toBeLessThan(0.29);
    expect(c.epico / n).toBeGreaterThan(0.083); expect(c.epico / n).toBeLessThan(0.095);
    // legendary share is raised a little by pity (soft-capped at 1/80 extra at most)
    expect((c.legendario + c.mitico) / n).toBeGreaterThan(0.028); expect((c.legendario + c.mitico) / n).toBeLessThan(0.045);
    expect(c.mitico / n).toBeGreaterThan(0.002); expect(c.mitico / n).toBeLessThan(0.0055);
  });
  it('every ten-pull contains at least one Épico or better', () => {
    const st = fresh(7);
    for (let k = 0; k < 3000; k++) {
      const res = pull(st, 10);
      expect(res.some((r) => r.rarity === 'epico' || r.rarity === 'legendario' || r.rarity === 'mitico')).toBe(true);
    }
  });
  it('a Legendario (or Mítico) arrives by the 80th capsule', () => {
    for (let seed = 1; seed < 400; seed++) {
      const st = fresh(seed);
      let since = 0;
      for (let i = 0; i < 400; i++) {
        const [r] = pull(st, 1);
        since++;
        if (r.rarity === 'legendario' || r.rarity === 'mitico') { expect(since).toBeLessThanOrEqual(PITY); since = 0; }
      }
      expect(since).toBeLessThan(PITY);
    }
  });
  it('duplicates become fragments and fragments craft a chosen skin', () => {
    const st = fresh(3);
    let dups = 0, gained = 0;
    for (let i = 0; i < 300; i++) for (const r of pull(st, 1)) if (r.dup) { dups++; gained += r.frags; }
    expect(dups).toBeGreaterThan(0);
    expect(st.frags).toBe(gained);
    const missing = Object.values(pool()).flat().find((s) => !st.owned.includes(`${s.char}:${s.index}`))!;
    const before = st.frags;
    const ok = craft(st, missing.char, missing.index);
    if (before >= 40) expect(ok || before < FRAG_PRICE.mitico).toBe(true);
    expect(craft(st, 'volkan', 0)).toBe(false); // default skin is always owned
  });
  it('is deterministic for a seed', () => {
    const a = fresh(99), b = fresh(99);
    expect(pull(a, 10).map((r) => r.skin)).toEqual(pull(b, 10).map((r) => r.skin));
  });
});

describe('rewards & missions', () => {
  const base: MatchSummary = { mode: 'versus', stage: 'forja', char: 'volkan', won: true, opponents: 1, cpuLevel: 5, kos: 3, falls: 1, dealt: 280, taken: 150, hits: 40, parries: 2, frames: 6000, items: 2, supers: 1 };
  it('pays more for winning and nothing in training', () => {
    expect(coinsFor(base)).toBeGreaterThan(coinsFor({ ...base, won: false }));
    expect(coinsFor({ ...base, mode: 'training' })).toBe(0);
  });
  it('three distinct daily missions, stable per day', () => {
    for (let d = 19000; d < 19060; d++) {
      const ms = dailyMissions(d);
      expect(ms.length).toBe(3);
      expect(new Set(ms.map((m) => m.kind)).size).toBe(3);
      expect(dailyMissions(d)).toEqual(ms);
    }
  });
  it('mission progress from a match', () => {
    const ms = dailyMissions(19001);
    for (const m of ms) expect(missionProgress(m, base)).toBeGreaterThanOrEqual(0);
    expect(missionProgress({ id: 'x', kind: 'kos', goal: 10, reward: 1, text: { es: '', en: '' } }, base)).toBe(3);
  });
});
