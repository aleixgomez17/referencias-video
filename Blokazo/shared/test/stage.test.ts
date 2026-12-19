import { describe, expect, it } from 'vitest';
import { BTN, encodeInput, NEUTRAL as N } from '../src/sim/input.ts';
import { createMatch, hashMatch, rosterIndex, step } from '../src/sim/match.ts';
import { EVENTS, EVP, WARN, dropState, zoneLevel } from '../src/sim/events.ts';
import { IK, IS, spawnItem, HAMMER_T } from '../src/sim/items.ts';
import { S, type Match } from '../src/sim/types.ts';
import { STAGES } from '../src/sim/stage.ts';

function duel(stage: string, rules: Record<string, unknown> = {}, a = 'volkan', b = 'baluarte') {
  const m = createMatch([{ ci: rosterIndex(a) }, { ci: rosterIndex(b) }], { stage, stocks: 99, ...rules }, 5);
  for (let i = 0; i < 70; i++) step(m, [N, N]);
  return m;
}
const run = (m: Match, n: number, ins = [N, N]) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...step(m, ins)); return ev; };
const ATK = encodeInput(0, 0, BTN.ATTACK);
/** force event `kind` of the stage active right now */
function force(m: Match, kind: number, a = 0) {
  const e = EVENTS[m.rules.stage][kind];
  m.ev[EVP.PHASE] = 2; m.ev[EVP.KIND] = kind; m.ev[EVP.T] = e.dur; m.ev[EVP.AGE] = 0; m.ev[EVP.A] = a; m.ev[EVP.DROP] = 0; m.ev[EVP.N] = 0;
}

describe('stage events', () => {
  it('every stage defines two events', () => {
    for (const s of STAGES) expect(EVENTS[s.id]?.length, s.id).toBe(2);
  });

  it('schedule: warning then active, announced with events; nothing when disabled or in tournament mode', () => {
    const m = duel('forja');
    const names: string[] = [];
    for (let i = 0; i < 1500; i++) for (const e of step(m, [N, N])) if (e.k === 'event') names.push(e.name);
    expect(names.some((n) => n.startsWith('warn:'))).toBe(true);
    expect(names.some((n) => n.startsWith('start:'))).toBe(true);
    for (const r of [{ events: false }, { stage: 'forja:torneo' }]) {
      const q = duel('forja', r);
      run(q, 1600);
      expect(q.ev.every((v) => v === 0)).toBe(true);
    }
    expect(WARN).toBe(180);
  });

  it('forja: the rising lava burns fighters on its side only', () => {
    const m = duel('forja');
    m.fighters[0].x = -5; m.fighters[1].x = 5;
    force(m, 0, 1);
    run(m, 90);
    expect(zoneLevel(m)).toBeGreaterThan(0);
    expect(m.fighters[1].dmg).toBeGreaterThanOrEqual(12);
    expect(m.fighters[0].dmg).toBe(0);
  });

  it('falling hazards (meteors) hit whoever stands under them', () => {
    const m = duel('estacion');
    force(m, 0);
    const f = m.fighters[1];
    m.ev[EVP.A] = Math.round(f.x * 100); m.ev[EVP.B] = 0;
    const d = EVENTS.estacion[0].drop!; m.ev[EVP.DROP] = d.warn + d.fall; m.ev[EVP.AGE] = 5;
    expect(dropState(m)?.warn).toBe(true);
    run(m, d.warn + d.fall + 2);
    expect(f.dmg).toBeGreaterThan(10);
  });

  it('dojo: bonsai fruit heals', () => {
    const m = duel('dojo');
    const f = m.fighters[0]; f.dmg = 50;
    force(m, 1);
    m.ev[EVP.A] = Math.round(f.x * 100); m.ev[EVP.B] = 0;
    const d = EVENTS.dojo[1].drop!; m.ev[EVP.DROP] = d.warn + d.fall; m.ev[EVP.AGE] = 5;
    run(m, d.warn + d.fall + 2);
    expect(f.dmg).toBe(42);
  });

  it('picos: the blizzard pushes idle fighters', () => {
    const m = duel('picos');
    const x0 = m.fighters[0].x;
    force(m, 0, 1);
    run(m, 60);
    expect(m.fighters[0].x - x0).toBeGreaterThan(0.8);
  });

  it('servidor: gravity glitch makes jumps higher', () => {
    const peak = (on: boolean) => {
      const m = duel('servidor');
      if (on) force(m, 0);
      let top = 0;
      step(m, [encodeInput(0, 0, BTN.JUMP), N]);
      for (let i = 0; i < 90; i++) { step(m, [encodeInput(0, 0, BTN.JUMP), N]); top = Math.max(top, m.fighters[0].y); }
      return top;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) * 1.4);
  });

  it('carpa: the cannon fires across at the target', () => {
    const m = duel('carpa');
    force(m, 0);
    m.ev[EVP.A] = 1; m.ev[EVP.B] = Math.round(m.fighters[1].y * 100); m.ev[EVP.N] = 1;
    run(m, 160);
    expect(m.fighters[1].dmg + m.fighters[0].dmg).toBeGreaterThanOrEqual(14);
  });
});

describe('items', () => {
  it('milkshake: picking it up heals 30 % and does not start an attack', () => {
    const m = duel('dojo');
    const f = m.fighters[0]; f.dmg = 50;
    spawnItem(m, IK.BATIDO, f.x + 0.3, 0);
    step(m, [ATK, N]);
    expect(f.dmg).toBe(20);
    expect(f.st).not.toBe(S.ATTACK);
    expect(m.items.length).toBe(0);
  });

  it('bomb: pick up, throw at the opponent, explodes for 15 %', () => {
    const m = duel('dojo');
    const [A, B] = m.fighters;
    A.x = -3; B.x = 1; A.face = 1;
    spawnItem(m, IK.BOMBA, A.x, 0);
    step(m, [ATK, N]); run(m, 3);
    expect(A.item).toBeGreaterThan(0);
    step(m, [ATK, N]);
    run(m, 30);
    expect(B.dmg).toBeGreaterThanOrEqual(15);
    expect(m.items.length).toBe(0);
  });

  it('hammer: automatic swings hurt whoever is in front', () => {
    const m = duel('dojo');
    const [A, B] = m.fighters;
    A.x = -1; B.x = 0.2; A.face = 1;
    spawnItem(m, IK.MARTILLO, A.x, 0);
    step(m, [ATK, N]);
    expect(A.hammer).toBeGreaterThan(HAMMER_T - 3);
    run(m, 40);
    expect(B.dmg).toBeGreaterThanOrEqual(13);
  });

  it('spring launches whoever steps on it; star grants invincibility', () => {
    const m = duel('dojo');
    const [A, B] = m.fighters;
    const sp = spawnItem(m, IK.MUELLE, B.x, 0); sp.state = IS.PLACED;
    run(m, 3);
    expect(B.vy > 0 || B.y > 0.2).toBe(true);
    spawnItem(m, IK.ESTRELLA, A.x, 0.5);
    run(m, 2);
    expect(A.star).toBeGreaterThan(0);
    expect(A.inv).toBeGreaterThan(0);
  });

  it('super sphere: three hits fill the super meter', () => {
    const m = duel('dojo');
    const A = m.fighters[0]; A.meter = 0; A.face = 1;
    m.fighters[1].x = 6;
    spawnItem(m, IK.ESFERA, A.x + 0.9, 0);
    for (let k = 0; k < 6 && A.meter < 100; k++) { step(m, [ATK, N]); run(m, 30); }
    expect(A.meter).toBe(100);
  });

  it('matches with items and events stay deterministic (4 players, random inputs)', () => {
    const play = () => {
      const m = createMatch([0, 3, 6, 9].map((ci) => ({ ci })), { stage: 'forja', stocks: 99, items: 3 }, 11);
      let s = 99;
      for (let i = 0; i < 4000; i++) {
        const ins = m.fighters.map((_, k) => { s = (s * 1103515245 + 12345 + k) >>> 0; return s & 0xff0000 ? (s & 0x3fffff) : N; });
        step(m, ins);
      }
      expect(m.fighters.every((f) => Number.isFinite(f.x) && Number.isFinite(f.y))).toBe(true);
      return hashMatch(m);
    };
    expect(play()).toBe(play());
  });
});
