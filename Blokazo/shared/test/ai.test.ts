import { describe, it, expect } from 'vitest';
import { createMatch, step, hashMatch, rosterIndex, NEUTRAL, S } from '../src/sim/index.ts';
import { Bot } from '../src/ai/index.ts';
import { ROSTER } from '../src/characters/index.ts';

function run(p: { c: string; cpu: number }[], frames: number, stage = 'forja', seed = 7, items = 0) {
  const m = createMatch(p.map((x) => ({ ci: rosterIndex(x.c), cpu: x.cpu })), { stocks: 3, stage, items, events: true }, seed);
  const bots = m.fighters.map((f) => (f.cpu ? new Bot(f.slot, f.cpu, seed) : null));
  for (let i = 0; i < frames && !m.over; i++) step(m, m.fighters.map((f, j) => bots[j]?.think(m) ?? NEUTRAL));
  return m;
}

describe('bots', () => {
  it('a level-9 bot beats an idle dummy', () => {
    const m = run([{ c: 'volkan', cpu: 9 }, { c: 'escarcha', cpu: 0 }], 60 * 150);
    expect(m.fighters[1].falls).toBeGreaterThanOrEqual(2);
    expect(m.fighters[0].falls).toBe(0);
  });
  it('is deterministic', () => {
    const a = run([{ c: 'kometa', cpu: 7 }, { c: 'baluarte', cpu: 5 }], 3000, 'dojo', 3, 2);
    const b = run([{ c: 'kometa', cpu: 7 }, { c: 'baluarte', cpu: 5 }], 3000, 'dojo', 3, 2);
    expect(hashMatch(a)).toBe(hashMatch(b));
  });
  it('recovers to the stage from offstage (every character)', () => {
    let fails = 0;
    for (const c of ROSTER) {
      const m = createMatch([{ ci: rosterIndex(c.id), cpu: 9 }, { ci: 0, cpu: 0 }], { stocks: 3, stage: 'forja:torneo', events: false }, 1);
      const bot = new Bot(0, 9, 1);
      const f = m.fighters[0];
      f.x = 13; f.y = 1; f.gnd = -1; f.st = S.AIR; f.jumps = 1; f.vx = 0.05; f.vy = 0;
      for (let i = 0; i < 300; i++) step(m, [bot.think(m), NEUTRAL]);
      if (f.falls > 0) fails++;
    }
    expect(fails).toBe(0);
  });
  it('higher levels beat lower levels', () => {
    let wins = 0;
    for (let s = 1; s <= 6; s++) {
      const m = run([{ c: 'volkan', cpu: 9 }, { c: 'volkan', cpu: 2 }], 60 * 240, 'forja', s);
      if (m.fighters[0].stocks > m.fighters[1].stocks) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(5);
  });
});
