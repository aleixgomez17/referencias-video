import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/characters/index.ts';
import { MOVE_IDS, type MoveId } from '../src/characters/types.ts';
import { activeHitboxes, knockback, startMove } from '../src/sim/combat.ts';
import { MV } from '../src/sim/fighter.ts';
import { behOf } from '../src/sim/specials.ts';
import { BTN, encodeInput, NEUTRAL } from '../src/sim/input.ts';
import { createMatch, makeCtx, rosterIndex, step } from '../src/sim/match.ts';
import { S, type Match } from '../src/sim/types.ts';
import { BAL } from '../src/sim/balance.ts';

const N = NEUTRAL;
function duel(a = 'escarcha', b = 'volkan', stage = 'dojo') {
  const m = createMatch([{ ci: rosterIndex(a) }, { ci: rosterIndex(b) }], { stage, stocks: 99 }, 1);
  for (let i = 0; i < 60; i++) step(m, [N, N]);
  return m;
}
function place(m: Match, xa: number, xb: number) {
  const [A, B] = m.fighters;
  A.x = xa; B.x = xb; A.face = xb > xa ? 1 : -1; B.face = -A.face;
  A.vx = B.vx = 0;
}
const run = (m: Match, n: number, a = N, b = N) => { for (let i = 0; i < n; i++) step(m, [a, b]); };

describe('frame data (GDD = simulation)', () => {
  const GROUND: MoveId[] = ['jab1', 'ftilt', 'utilt', 'dtilt', 'dash', 'fsmash', 'usmash', 'dsmash'];
  const AIR: MoveId[] = ['nair', 'fair', 'bair', 'uair', 'dair'];
  it('hitboxes appear on frame `startup`, last `active` frames, and the move lasts startup+active+endlag', () => {
    for (const c of ROSTER) {
      for (const id of [...GROUND, ...AIR, 'nspec', 'sspec', 'dspec'] as MoveId[]) {
        const d = c.moves[id];
        if (d.tags?.some((t) => ['projectile', 'counter', 'teleport', 'minion', 'turret', 'trap', 'zone', 'wall'].includes(t))) continue;
        const m = createMatch([{ ci: rosterIndex(c.id) }, { ci: 0 }], { stage: 'dojo', stocks: 99 }, 1);
        const b = behOf(m.fighters[0], MV[id]);
        if (b && ['shoot', 'potion', 'orbitShot', 'util', 'reflect', 'counter', 'teleport', 'tether'].includes(b.k)) continue;
        for (let i = 0; i < 60; i++) step(m, [N, N]);
        const f = m.fighters[0], o = m.fighters[1];
        o.x = 40; o.y = 0; // out of the way (no hits → no hitlag)
        const air = AIR.includes(id);
        if (air) { f.x = -12; f.y = 9; f.gnd = -1; f.st = S.AIR; f.vx = f.vy = 0; }
        startMove(f, MV[id], makeCtx(m, []));
        const frames: number[] = [];
        let end = -1;
        for (let fr = 1; fr <= 200; fr++) {
          step(m, [N, N]);
          if (activeHitboxes(f).length) frames.push(fr);
          if (f.st !== S.ATTACK && end < 0) { end = fr; break; }
        }
        const tag = `${c.id}.${id}`;
        expect(frames[0], tag).toBe(d.startup);
        expect(frames.length, tag).toBe(d.active);
        if (!(id === 'sspec' || id === 'dspec' || id === 'nspec') || f.gnd >= 0) expect(end, tag).toBe(d.startup + d.active + d.endlag);
      }
    }
  });
});

describe('knockback', () => {
  it('grows with damage and shrinks with weight', () => {
    expect(knockback(100, 10, 100, 30, 100)).toBeGreaterThan(knockback(50, 10, 100, 30, 100));
    expect(knockback(100, 10, 130, 30, 100)).toBeLessThan(knockback(100, 10, 70, 30, 100));
  });
  it('a heavyweight survives the same smash longer than a featherweight', () => {
    const koPercent = (victim: string) => {
      for (let pct = 0; pct <= 300; pct += 10) {
        const m = duel('volkan', victim, 'dojo');
        place(m, 0, 0.9);
        m.fighters[1].dmg = pct;
        startMove(m.fighters[0], MV.fsmash, makeCtx(m, []));
        let ko = false;
        // a KO counts only while still launched (not a later fall without recovery)
        for (let i = 0; i < 260 && !ko; i++) { const ev = step(m, [N, N]); ko = ev.some((e) => e.k === 'ko') && i < 140; if (i > 30 && m.fighters[1].st !== S.HITSTUN) break; }
        if (ko) return pct;
      }
      return 999;
    };
    // pure weight physics: neutralise the per-fighter balance multipliers for this measurement
    const saved = JSON.stringify(BAL);
    for (const k of Object.keys(BAL)) BAL[k] = { atk: 1, def: 1 };
    let light = 0, heavy = 0;
    try { light = koPercent('kometa'); heavy = koPercent('baluarte'); } finally { Object.assign(BAL, JSON.parse(saved)); }
    expect(light).toBeLessThan(heavy);
    expect(light).toBeGreaterThan(50);
    expect(heavy).toBeLessThan(220);
  });
});

describe('combat rules', () => {
  it('stale moves deal less damage', () => {
    const m = duel('escarcha', 'volkan');
    const A = m.fighters[0], B = m.fighters[1];
    const hits: number[] = [];
    for (let i = 0; i < 4; i++) {
      place(m, 0, 0.9); B.st = S.IDLE; B.hitstun = 0; B.kx = B.ky = 0; B.y = 0; B.gnd = 0; A.st = S.IDLE;
      A.hitlag = B.hitlag = 0;
      const before = B.dmg;
      startMove(A, MV.jab1, makeCtx(m, []));
      run(m, 30);
      hits.push(B.dmg - before);
    }
    expect(hits[0]).toBeGreaterThan(0);
    expect(hits[3]).toBeLessThan(hits[0]);
  });

  it('shield absorbs damage and wears down; a broken shield leaves you dizzy', () => {
    const m = duel('volkan', 'escarcha');
    place(m, 0, 1.4);
    const A = m.fighters[0], B = m.fighters[1];
    run(m, 4, N, encodeInput(0, 0, BTN.SHIELD));
    expect(B.st).toBe(S.SHIELD);
    const sh0 = B.shield;
    startMove(A, MV.ftilt, makeCtx(m, []));
    run(m, 20, N, encodeInput(0, 0, BTN.SHIELD));
    expect(B.dmg).toBe(0);
    expect(B.shield).toBeLessThan(sh0);
    // drain it
    B.shield = 2;
    place(m, 0, 1.4); A.st = S.IDLE;
    startMove(A, MV.ftilt, makeCtx(m, []));
    let broke = false;
    for (let i = 0; i < 40; i++) { const ev = step(m, [N, encodeInput(0, 0, BTN.SHIELD)]); broke ||= ev.some((e) => e.k === 'shieldbreak'); }
    expect(broke).toBe(true);
    run(m, 120);
    expect([S.SHIELDBREAK, S.DIZZY]).toContain(B.st);
  });

  it('parry: releasing shield right before the hit stuns the attacker', () => {
    const m = duel('volkan', 'escarcha');
    place(m, 0, 1.4);
    const A = m.fighters[0], B = m.fighters[1];
    run(m, 6, N, encodeInput(0, 0, BTN.SHIELD));
    const d = ROSTER[A.ci].moves.ftilt;
    startMove(A, MV.ftilt, makeCtx(m, []));
    run(m, d.startup - 2, N, encodeInput(0, 0, BTN.SHIELD));
    let parried = false;
    for (let i = 0; i < 8; i++) { const ev = step(m, [N, N]); parried ||= ev.some((e) => e.k === 'hit' && e.parry); }
    expect(parried).toBe(true);
    expect(A.st).toBe(S.PARRIED);
    expect(B.parries).toBe(1);
  });

  it('grab and throw', () => {
    const m = duel('escarcha', 'volkan');
    place(m, 0, 1.0);
    const A = m.fighters[0], B = m.fighters[1];
    startMove(A, MV.grab, makeCtx(m, []));
    run(m, 12);
    expect(A.st).toBe(S.GRAB);
    expect(B.st).toBe(S.GRABBED);
    run(m, 10, encodeInput(1, 0, 0));
    run(m, 30);
    expect(B.dmg).toBeGreaterThan(0);
    expect(B.grabbedBy).toBe(-1);
  });

  it('clank: equal ground attacks meeting on the same frame cancel out', () => {
    const m = duel('escarcha', 'escarcha');
    place(m, 0, 1.3);
    const [A, B] = m.fighters;
    startMove(A, MV.ftilt, makeCtx(m, []));
    startMove(B, MV.ftilt, makeCtx(m, []));
    let clank = false;
    for (let i = 0; i < 20; i++) { const ev = step(m, [N, N]); clank ||= ev.some((e) => e.k === 'hit' && e.clank); }
    expect(clank).toBe(true);
    expect(A.dmg + B.dmg).toBe(0);
  });

  it('tech: pressing shield just before hitting the floor in tumble', () => {
    const m = duel('escarcha', 'volkan');
    const B = m.fighters[1];
    B.x = 3; B.y = 1.2; B.gnd = -1; B.st = S.HITSTUN; B.tumble = 1; B.hitstun = 60; B.t = 0; B.ky = -0.2; B.kx = 0;
    let teched = false;
    for (let i = 0; i < 30 && !teched; i++) {
      const ev = step(m, [N, B.y < 0.9 ? encodeInput(0, 0, BTN.SHIELD) : N]);
      teched = ev.some((e) => e.k === 'tech');
    }
    expect(teched).toBe(true);
  });

  it('DI rotates the launch angle', () => {
    const angle = (di: number) => {
      const m = duel('volkan', 'escarcha');
      place(m, 0, 1.6);
      m.fighters[1].dmg = 80;
      startMove(m.fighters[0], MV.ftilt, makeCtx(m, []));
      for (let i = 0; i < 30; i++) {
        const ev = step(m, [N, di]);
        const h = ev.find((e) => e.k === 'hit');
        if (h && h.k === 'hit') return h.angle;
      }
      return NaN;
    };
    const none = angle(N), up = angle(encodeInput(0, 1, 0)), down = angle(encodeInput(0, -1, 0));
    expect(Number.isFinite(none)).toBe(true);
    expect(Math.abs(up - none)).toBeGreaterThan(5);
    expect(Math.abs(down - none)).toBeGreaterThan(5);
    expect(Math.abs(up - none)).toBeLessThanOrEqual(18.01);
  });
});

void MOVE_IDS;
