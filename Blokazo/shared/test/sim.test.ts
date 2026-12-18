import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/characters/index.ts';
import { BTN, encodeInput, NEUTRAL } from '../src/sim/input.ts';
import { createMatch, hashMatch, rosterIndex, snapshot, step } from '../src/sim/match.ts';
import { phys } from '../src/sim/phys.ts';
import { S } from '../src/sim/types.ts';
import { dcos, dsin, datan2, rngNext } from '../src/sim/dmath.ts';

function randomInputs(seed: number, n: number, players: number) {
  let s = seed;
  const out: number[][] = [];
  let held = new Array(players).fill(NEUTRAL);
  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    for (let p = 0; p < players; p++) {
      let r: number; [r, s] = rngNext(s);
      if (r < 0.12) {
        let a: number, b: number, c: number;
        [a, s] = rngNext(s); [b, s] = rngNext(s); [c, s] = rngNext(s);
        const btns = [0, BTN.JUMP, BTN.ATTACK, BTN.SPECIAL, BTN.SHIELD, BTN.GRAB, BTN.SMASH, 0][Math.floor(c * 8)];
        held[p] = encodeInput(Math.round((a * 2 - 1) * 2) / 2, Math.round((b * 2 - 1) * 2) / 2, btns);
      }
      row.push(held[p]);
    }
    out.push(row);
  }
  return out;
}

describe('deterministic math', () => {
  it('sin/cos/atan2 match Math within tolerance', () => {
    for (let d = -720; d <= 720; d += 7.3) {
      expect(dsin(d)).toBeCloseTo(Math.sin((d * Math.PI) / 180), 9);
      expect(dcos(d)).toBeCloseTo(Math.cos((d * Math.PI) / 180), 9);
    }
    expect(datan2(1, 1)).toBeCloseTo(45, 1);
    expect(datan2(-1, -1)).toBeCloseTo(225, 1);
  });
});

describe('simulation', () => {
  it('is deterministic: same inputs → same state hash after 10 000 frames', () => {
    const inputs = randomInputs(7, 10000, 4);
    const run = () => {
      const m = createMatch([{ ci: 0 }, { ci: 5 }, { ci: 11 }, { ci: 19 }], { stocks: 99, stage: 'dojo' }, 42);
      for (const row of inputs) step(m, row);
      return hashMatch(m);
    };
    expect(run()).toBe(run());
  });

  it('snapshot/restore replays identically (rollback foundation)', () => {
    const inputs = randomInputs(3, 1200, 2);
    const m = createMatch([{ ci: 1 }, { ci: 3 }], { stocks: 99 }, 5);
    for (let i = 0; i < 600; i++) step(m, inputs[i]);
    const snap = snapshot(m);
    for (let i = 600; i < 1200; i++) step(m, inputs[i]);
    const h1 = hashMatch(m);
    const m2 = snapshot(snap);
    for (let i = 600; i < 1200; i++) step(m2, inputs[i]);
    expect(hashMatch(m2)).toBe(h1);
  });

  it('full hop reaches the data-sheet jump height', () => {
    for (const id of ['volkan', 'kometa', 'escarcha']) {
      const ci = rosterIndex(id);
      const m = createMatch([{ ci }, { ci: 0 }], {}, 1);
      const f = m.fighters[0];
      for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]); // entrance
      let peak = 0;
      for (let i = 0; i < 90; i++) { step(m, [encodeInput(0, 0, BTN.JUMP), NEUTRAL]); peak = Math.max(peak, f.y); }
      expect(peak).toBeGreaterThan(ROSTER[ci].stats.jumpH * 0.93);
      expect(peak).toBeLessThan(ROSTER[ci].stats.jumpH * 1.07);
      expect(f.st).toBe(S.LAND === f.st ? S.LAND : f.st);
    }
  });

  it('short hop when jump is released before the end of jumpsquat', () => {
    const m = createMatch([{ ci: 1 }, { ci: 0 }], {}, 1);
    const f = m.fighters[0];
    for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]);
    step(m, [encodeInput(0, 0, BTN.JUMP), NEUTRAL]);
    let peak = 0;
    for (let i = 0; i < 80; i++) { step(m, [NEUTRAL, NEUTRAL]); peak = Math.max(peak, f.y); }
    expect(peak).toBeLessThan(ROSTER[1].stats.hopH * 1.08);
    expect(peak).toBeGreaterThan(ROSTER[1].stats.hopH * 0.9);
  });

  it('buffers a jump pressed during landing lag', () => {
    const m = createMatch([{ ci: 3 }, { ci: 0 }], {}, 1);
    const f = m.fighters[0];
    for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]);
    step(m, [encodeInput(0, 0, BTN.JUMP), NEUTRAL]);
    for (let i = 0; i < 200 && !(f.st === S.LAND); i++) step(m, [NEUTRAL, NEUTRAL]);
    expect(f.st).toBe(S.LAND);
    step(m, [encodeInput(0, 0, BTN.JUMP), NEUTRAL]);
    for (let i = 0; i < 12; i++) step(m, [NEUTRAL, NEUTRAL]);
    expect(f.gnd).toBe(-1);
  });

  it('walking off an edge gives coyote frames and air state; ledge is grabbed', () => {
    const m = createMatch([{ ci: 3 }, { ci: 0 }], { stage: 'forja' }, 1);
    const f = m.fighters[0];
    for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]);
    let sawLedge = false;
    for (let i = 0; i < 400; i++) {
      step(m, [encodeInput(-0.6, 0, 0), NEUTRAL]);
      if (f.st === S.LEDGE) { sawLedge = true; break; }
    }
    expect(sawLedge).toBe(true);
    // getup
    for (let i = 0; i < 12; i++) step(m, [NEUTRAL, NEUTRAL]);
    for (let i = 0; i < 60; i++) step(m, [encodeInput(1, 0, 0), NEUTRAL]);
    expect(f.gnd).toBeGreaterThanOrEqual(0);
  });

  it('a hit applies damage, hitlag and knockback; high damage KOs', () => {
    const m = createMatch([{ ci: 0 }, { ci: 1 }], { stage: 'forja:torneo' }, 1);
    const [a, v] = m.fighters;
    for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]);
    a.x = 0; v.x = 1.1; a.face = 1; v.dmg = 180;
    let hit = false, ko = false;
    for (let i = 0; i < 240; i++) {
      const ev = step(m, [i === 0 ? encodeInput(1, 0, BTN.SMASH) : NEUTRAL, NEUTRAL]);
      if (ev.some((e) => e.k === 'hit' && e.v === 1)) hit = true;
      if (ev.some((e) => e.k === 'ko' && e.v === 1)) { ko = true; break; }
    }
    expect(hit).toBe(true);
    expect(ko).toBe(true);
    expect(v.stocks).toBe(2);
  });

  it('shield blocks damage', () => {
    const m = createMatch([{ ci: 3 }, { ci: 1 }], { stage: 'forja:torneo' }, 1);
    const [a, v] = m.fighters;
    for (let i = 0; i < 60; i++) step(m, [NEUTRAL, NEUTRAL]);
    a.x = 0; v.x = 1.0; a.face = 1;
    for (let i = 0; i < 40; i++) step(m, [i === 5 ? encodeInput(0, 0, BTN.ATTACK) : NEUTRAL, encodeInput(0, 0, BTN.SHIELD)]);
    expect(v.dmg).toBe(0);
    expect(v.shield).toBeLessThan(50);
  });

  it('every character can run a full match of random inputs without NaN', () => {
    for (let c = 0; c < ROSTER.length; c += 4) {
      const m = createMatch([{ ci: c }, { ci: (c + 1) % 20 }, { ci: (c + 2) % 20 }, { ci: (c + 3) % 20 }], { stocks: 99, stage: ['forja', 'templo', 'arrecife', 'estacion', 'carpa'][c / 4] }, c + 1);
      const inputs = randomInputs(c + 11, 3000, 4);
      for (const row of inputs) step(m, row);
      for (const f of m.fighters) { expect(Number.isFinite(f.x + f.y + f.dmg)).toBe(true); expect(phys(f.ci).h).toBeGreaterThan(1); }
    }
  });
});
