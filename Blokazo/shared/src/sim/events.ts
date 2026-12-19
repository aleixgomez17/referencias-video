// Deterministic stage events (hazards). All state lives in `m.ev` (8 numbers) so it is part of the
// snapshot. Layout:
//   [0] phase: 0 idle · 1 warning · 2 active        [1] frames left in the phase
//   [2] kind (0/1: which of the stage's two events)  [3] param A (x·100, side, target slot…)
//   [4] drop timer (falling hazards)                 [5] drops spawned / counter
//   [6] param B (y·100)                              [7] frames since the event became active
// Disabling events (rules.events = false or tournament variant) never changes the geometry.
import type { Fighter, Match } from './types.ts';
import { S } from './types.ts';
import type { Ctx } from './fighter.ts';
import { applyHit } from './combat.ts';
import { rngNext, clamp } from './dmath.ts';

export const EVP = { PHASE: 0, T: 1, KIND: 2, A: 3, DROP: 4, N: 5, B: 6, AGE: 7 } as const;
export const WARN = 180;
const FIRST = 1200;

interface Drop { every: number; warn: number; fall: number; r: number; dmg: number; angle: number; bkb: number; kbg: number; heal?: number; still?: boolean; boom?: boolean; spread?: number }
export interface EventDef {
  id: string; name: string; dur: number;
  drop?: Drop;
  /** visual-only / modifier events */
  grav?: number; slip?: number; air?: number;
}

/** Two events per stage (names are shown in the warning banner). */
export const EVENTS: Record<string, [EventDef, EventDef]> = {
  forja: [{ id: 'lava', name: '¡Ríos de lava!', dur: 330 }, { id: 'yunques', name: '¡Lluvia de yunques!', dur: 420, drop: { every: 80, warn: 50, fall: 30, r: 0.9, dmg: 16, angle: 280, bkb: 40, kbg: 70, boom: true } }],
  picos: [{ id: 'ventisca', name: '¡Ventisca!', dur: 420 }, { id: 'carambano', name: '¡Carámbanos!', dur: 300, drop: { every: 90, warn: 60, fall: 26, r: 0.7, dmg: 14, angle: 275, bkb: 35, kbg: 60, spread: 0.45 } }],
  templo: [{ id: 'eclipse', name: '¡Eclipse!', dur: 480 }, { id: 'arenas', name: '¡Arenas movedizas!', dur: 420 }],
  catedral: [{ id: 'mercurio', name: '¡Lluvia de mercurio!', dur: 480, slip: 0.78 }, { id: 'roseton', name: '¡El rosetón se rompe!', dur: 300, drop: { every: 45, warn: 40, fall: 24, r: 0.65, dmg: 8, angle: 70, bkb: 30, kbg: 40 } }],
  dojo: [{ id: 'floracion', name: '¡Floración!', dur: 480, air: 0.82, grav: 0.85 }, { id: 'frutos', name: '¡Frutos del bonsái!', dur: 360, drop: { every: 100, warn: 40, fall: 40, r: 0.8, dmg: 0, angle: 0, bkb: 0, kbg: 0, heal: 8 } }],
  arrecife: [{ id: 'marea', name: '¡Sube la marea!', dur: 600 }, { id: 'ballena', name: '¡La ballena-farol!', dur: 260 }],
  servidor: [{ id: 'gravedad', name: '¡Fallo de gravedad!', dur: 330, grav: 0.4 }, { id: 'pixeles', name: '¡Píxeles muertos!', dur: 360, drop: { every: 60, warn: 45, fall: 50, r: 0.75, dmg: 7, angle: 60, bkb: 45, kbg: 40, still: true } }],
  carpa: [{ id: 'canon', name: '¡Cañón humano!', dur: 200 }, { id: 'foco', name: '¡Foco cegador!', dur: 300 }],
  bosque: [{ id: 'esporas', name: '¡Esporas!', dur: 480 }, { id: 'setas', name: '¡Setas saltarinas!', dur: 480 }],
  estacion: [{ id: 'meteoros', name: '¡Lluvia de meteoritos!', dur: 480, drop: { every: 60, warn: 55, fall: 22, r: 0.85, dmg: 13, angle: 290, bkb: 45, kbg: 60, boom: true } }, { id: 'rotacion', name: '¡La estación rota!', dur: 300, grav: 0.72 }],
};

const baseId = (m: Match) => m.rules.stage.replace(':torneo', '');
export function eventsOn(m: Match) { return m.rules.events && !m.rules.stage.endsWith(':torneo') && !!EVENTS[baseId(m)]; }
/** The event currently warned or active, if any. */
export function currentEvent(m: Match): EventDef | null {
  if (!eventsOn(m) || m.ev[EVP.PHASE] === 0) return null;
  return EVENTS[baseId(m)][m.ev[EVP.KIND]];
}
export function eventActive(m: Match, id: string) { const e = currentEvent(m); return !!e && e.id === id && m.ev[EVP.PHASE] === 2; }

function rnd(m: Match) { const [v, s] = rngNext(m.rng); m.rng = s; return v; }

/** Physics modifiers of the active event (read by makeCtx). */
export function eventMods(m: Match): { grav: number; slip: number; air: number } {
  const e = currentEvent(m);
  if (!e || m.ev[EVP.PHASE] !== 2) return { grav: 1, slip: 0, air: 1 };
  return { grav: e.grav ?? 1, slip: e.slip ?? 0, air: e.air ?? 1 };
}

/** Lava / tide level for the rising-zone events (y). */
export function zoneLevel(m: Match): number {
  const e = currentEvent(m);
  if (!e || m.ev[EVP.PHASE] !== 2) return -99;
  const age = m.ev[EVP.AGE], left = m.ev[EVP.T];
  const k = Math.min(1, age / 60, left / 60);
  if (e.id === 'lava') return -7 + (0.7 + 7) * smooth(k);
  if (e.id === 'marea') { const k2 = Math.min(1, age / 120, left / 120); return -6 + (1.6 + 6) * smooth(k2); }
  return -99;
}
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Position of the current falling hazard (or null): x, y and whether it is still a warning. */
export function dropState(m: Match): { x: number; y: number; warn: boolean; t: number } | null {
  const e = currentEvent(m);
  if (!e?.drop || m.ev[EVP.PHASE] !== 2) return null;
  const d = e.drop, t = m.ev[EVP.DROP];
  if (t <= 0) return null;
  const x = m.ev[EVP.A] / 100, gy = m.ev[EVP.B] / 100;
  const el = d.warn + d.fall - t; // frames elapsed since spawn
  if (el < d.warn) return { x, y: d.still ? gy + 1.2 : 15, warn: true, t: el / d.warn };
  const k = (el - d.warn) / d.fall;
  return { x, y: d.still ? gy + 1.2 : 15 + (gy - 15) * k * k, warn: false, t: k };
}

const hittable = (f: Fighter) => f.st !== S.DEAD && f.st !== S.OUT && f.st !== S.RESPAWN && f.st !== S.ENTRANCE && f.inv === 0 && f.intang === 0;

function hazard(m: Match, ctx: Ctx, f: Fighter, dmg: number, angle: number, bkb: number, kbg: number, dir: number, x: number, y: number) {
  if (f.st === S.SHIELD && f.shield > 0) { f.shield -= dmg * 1.2; f.vx = dir * 0.1; f.hitlag = 4; ctx.ev.push({ k: 'hit', a: -1, v: f.slot, x, y, dmg, kb: 0, angle: 0, move: -1, shield: true, parry: false }); return; }
  applyHit(m, ctx, null, f, { dmg, angle, bkb, kbg, move: -1, dir, x, y });
}

/** Ground height under x (top of the highest solid/platform covering x), or 0. */
function groundAt(ctx: Ctx, x: number) {
  let best = -99;
  for (const s of ctx.stage.solids) if (x >= s.x0 && x <= s.x1) best = Math.max(best, s.top);
  for (const p of ctx.stage.plats) if (x >= p.x0 && x <= p.x1 && !p.period) best = Math.max(best, p.y);
  return best > -99 ? best : ctx.stage.solids[0].top;
}

export function stepEvents(m: Match, ctx: Ctx) {
  if (!eventsOn(m)) return;
  const ev = m.ev, defs = EVENTS[baseId(m)];
  if (ev[EVP.PHASE] === 0) {
    if (ev[EVP.T] === 0 && m.frame < 2) ev[EVP.T] = FIRST;
    if (--ev[EVP.T] > 0) return;
    // pick the next event
    ev[EVP.KIND] = rnd(m) < 0.5 ? 0 : 1;
    ev[EVP.PHASE] = 1; ev[EVP.T] = WARN; ev[EVP.N] = 0; ev[EVP.DROP] = 0; ev[EVP.AGE] = 0;
    const e = defs[ev[EVP.KIND]];
    ev[EVP.A] = e.id === 'lava' || e.id === 'ventisca' || e.id === 'ballena' ? (rnd(m) < 0.5 ? -1 : 1) : 0;
    ctx.ev.push({ k: 'event', name: 'warn:' + e.id });
    return;
  }
  const e = defs[ev[EVP.KIND]];
  if (ev[EVP.PHASE] === 1) {
    if (--ev[EVP.T] > 0) return;
    ev[EVP.PHASE] = 2; ev[EVP.T] = e.dur; ev[EVP.AGE] = 0;
    if (e.id === 'canon') { // aim at a random living fighter
      const alive = m.fighters.filter(hittable);
      const tgt = alive.length ? alive[Math.floor(rnd(m) * alive.length)] : m.fighters[0];
      ev[EVP.A] = tgt.slot; ev[EVP.B] = Math.round(tgt.y * 100); ev[EVP.N] = rnd(m) < 0.5 ? -1 : 1;
    }
    ctx.ev.push({ k: 'event', name: 'start:' + e.id });
    return;
  }
  // active
  ev[EVP.AGE]++;
  const age = ev[EVP.AGE];
  const F = m.fighters;
  if (e.air) for (const f of F) if (f.gnd < 0) f.spd *= e.air;
  switch (e.id) {
    case 'lava': {
      const lvl = zoneLevel(m), side = ev[EVP.A];
      for (const f of F) if (hittable(f) && f.y < lvl && f.x * side > 1.5 && f.st !== S.HITSTUN) hazard(m, ctx, f, 12, 82, 70, 55, -side, f.x, lvl);
      break;
    }
    case 'marea': {
      const lvl = zoneLevel(m);
      for (const f of F) if (f.y < lvl - 0.4 && f.gnd < 0 && hittable(f)) { f.vy = Math.max(f.vy, -0.05) + 0.006; f.ky *= 0.96; }
      break;
    }
    case 'ventisca': for (const f of F) if (hittable(f) && f.ledge < 0) f.x += ev[EVP.A] * (f.gnd >= 0 ? 0.022 : 0.03); break;
    case 'ballena': if (age > 110 && age < 170) for (const f of F) if (hittable(f) && f.ledge < 0) f.x += ev[EVP.A] * 0.05 * Math.sin(((age - 110) / 60) * Math.PI); break;
    case 'arenas': for (const f of F) if (f.gnd === 0 && Math.abs(f.x) > ctx.stage.solids[0].x1 - 2.6) f.spd *= 0.5; break;
    case 'setas': for (const f of F) if (f.gnd >= 100 && f.st === S.LAND && f.t === 1) { f.gnd = -1; f.vy = 0.34; f.st = S.AIR; f.t = 0; ctx.ev.push({ k: 'fx', v: f.slot, name: 'bounce', x: f.x, y: f.y }); } break;
    case 'canon': {
      // ball flies across at the aimed height from age 50 to 50 + travel
      const b = canonBall(m, ctx);
      if (b) for (const f of F) if (hittable(f) && f.st !== S.HITSTUN && Math.abs(f.x - b.x) < 0.9 && b.y > f.y - 0.3 && b.y < f.y + 2.2) hazard(m, ctx, f, 14, 40, 60, 80, b.dir, b.x, b.y);
      break;
    }
  }
  if (e.drop) stepDrop(m, ctx, e.drop);
  if (--ev[EVP.T] <= 0) {
    ev[EVP.PHASE] = 0; ev[EVP.T] = 900 + Math.floor(rnd(m) * 900); ev[EVP.DROP] = 0;
    ctx.ev.push({ k: 'event', name: 'end:' + e.id });
  }
}

/** Cannonball position during the 'canon' event. */
export function canonBall(m: Match, ctx: Ctx | { stage: { blast: { l: number; r: number } } }): { x: number; y: number; dir: number } | null {
  if (!eventActive(m, 'canon')) return null;
  const age = m.ev[EVP.AGE] - 60;
  if (age < 0) return null;
  const dir = m.ev[EVP.N] || 1, b = ctx.stage.blast;
  const x0 = dir > 0 ? b.l : b.r;
  const x = x0 + dir * age * 0.42;
  if ((dir > 0 && x > b.r) || (dir < 0 && x < b.l)) return null;
  return { x, y: m.ev[EVP.B] / 100 + 1.1, dir };
}

function stepDrop(m: Match, ctx: Ctx, d: Drop) {
  const ev = m.ev;
  if (ev[EVP.DROP] > 0) {
    ev[EVP.DROP]--;
    const s = dropState(m);
    if (s && !s.warn) {
      for (const f of m.fighters) {
        if (!hittable(f)) continue;
        const dx = f.x - s.x, dy = s.y - (f.y + 0.9);
        if (Math.abs(dx) < d.r + 0.35 && Math.abs(dy) < d.r + 0.9) {
          if (d.heal) { f.dmg = Math.max(0, f.dmg - d.heal); ctx.ev.push({ k: 'fx', v: f.slot, name: 'heal', x: s.x, y: s.y }); ev[EVP.DROP] = 0; return; }
          if (f.st !== S.HITSTUN) hazard(m, ctx, f, d.dmg, d.angle, d.bkb, d.kbg, dx >= 0 ? 1 : -1, s.x, s.y);
        }
      }
      if (ev[EVP.DROP] === 0 && d.boom) ctx.ev.push({ k: 'fx', v: -1, name: 'boom', x: s.x, y: ev[EVP.B] / 100, r: 1.2 });
      if (ev[EVP.DROP] === 0 && d.heal) ctx.ev.push({ k: 'fx', v: -1, name: 'splat', x: s.x, y: ev[EVP.B] / 100 });
    }
    return;
  }
  // spawn the next drop on schedule (never in the last second of the event)
  const age = ev[EVP.AGE];
  if (ev[EVP.T] > d.warn + d.fall + 10 && age % d.every === 1) {
    const s0 = ctx.stage.solids[0];
    const span = (s0.x1 - s0.x0) * (d.spread ?? 1) * 0.5;
    const x = clamp(-span + rnd(m) * span * 2 + (s0.x0 + s0.x1) / 2, s0.x0 + 0.5, s0.x1 - 0.5);
    ev[EVP.A] = Math.round(x * 100);
    ev[EVP.B] = Math.round((d.still ? 0.4 + rnd(m) * 2.4 : groundAt(ctx, x)) * 100);
    ev[EVP.DROP] = d.warn + d.fall;
    ev[EVP.N]++;
  }
}
