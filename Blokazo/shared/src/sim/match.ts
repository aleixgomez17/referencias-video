// Match: the whole deterministic world. step() advances exactly one 60 Hz frame.
import { ROSTER } from '../characters/index.ts';
import { finishSuper, releaseGrab, resolveHits, startMove, stepGrab, stepGrabbed, stepMove } from './combat.ts';
import { stepProjectiles } from './specials.ts';
import { integrate, newFighter, stepFighter, type Ctx } from './fighter.ts';
import { stepHooks } from './hooks.ts';
import { stepItems, preItems } from './items.ts';
import { stepEvents, eventMods, eventsOn } from './events.ts';
import { stageById, type StageGeo } from './stage.ts';
import { S, type Fighter, type Match, type Rules, type SimEvent } from './types.ts';

export const FPS = 60;

export interface PlayerSetup { ci: number; skin?: number; team?: number; cpu?: number }

export function createMatch(players: PlayerSetup[], rules: Partial<Rules> = {}, seed = 1): Match {
  const r: Rules = { stocks: 3, time: 0, items: 0, events: true, stage: 'forja', teams: false, friendlyFire: false, ...rules };
  const st = stageById(r.stage);
  const fighters: Fighter[] = players.map((p, i) => {
    const [x, y] = st.spawns[i % st.spawns.length];
    const f = newFighter(i, p.ci, x, y, r.stocks || 99, p.team ?? i, p.skin ?? 0, p.cpu ?? 0);
    f.gnd = groundAt(st, x, y);
    return f;
  });
  return { frame: 0, rng: seed >>> 0, rules: r, fighters, projectiles: [], items: [], nextId: 1, ev: [0, 0, 0, 0, 0, 0, 0, 0], over: 0, winner: -1, suddenDeath: 0, timeLeft: r.time * FPS, freeze: 0, superBy: -1 };
}

function groundAt(st: StageGeo, x: number, y: number): number {
  for (let i = 0; i < st.solids.length; i++) { const s = st.solids[i]; if (Math.abs(s.top - y) < 0.01 && x >= s.x0 && x <= s.x1) return i; }
  for (let i = 0; i < st.plats.length; i++) { const p = st.plats[i]; if (Math.abs(p.y - y) < 0.01 && x >= p.x0 && x <= p.x1) return 100 + i; }
  return -1;
}

const stageCache = new Map<string, StageGeo>();
export function matchStage(m: Match): StageGeo {
  let s = stageCache.get(m.rules.stage);
  if (!s) { s = stageById(m.rules.stage); stageCache.set(m.rules.stage, s); }
  return s;
}

function stageWithEvents(m: Match) {
  const st = matchStage(m);
  if (!eventsOn(m)) return st;
  const e = eventMods(m);
  if (e.grav === 1 && e.slip === 0) return st;
  return { ...st, gravity: (st.gravity ?? 1) * e.grav, slippery: Math.max(st.slippery ?? 0, e.slip) };
}

export function makeCtx(m: Match, ev: SimEvent[]): Ctx {
  const ctx: Ctx = {
    m, stage: stageWithEvents(m), ev,
    ledgeTaken: (ledge, self) => m.fighters.some((o) => o.slot !== self && o.ledge === ledge && o.st === S.LEDGE),
    startMove: (f, move) => startMove(f, move, ctx),
  };
  return ctx;
}

/** Advance one frame. `inputs[i]` is the packed input of fighter i. Returns presentation events. */
export function step(m: Match, inputs: number[]): SimEvent[] {
  const ev: SimEvent[] = [];
  const ctx = makeCtx(m, ev);
  if (m.over) { m.over++; m.frame++; return ev; }
  if (m.freeze > 0) {
    // global freeze (super cinematic): nothing moves; the finisher lands when it ends
    m.freeze--;
    if (m.freeze === 0 && m.superBy >= 0) finishSuper(m, ctx);
    m.frame++;
    return ev;
  }
  const F = m.fighters;
  inputs = preItems(m, ctx, inputs);
  for (const f of F) {
    const inp = inputs[f.slot] ?? 0;
    stepGrabbed(f, inp);
    stepFighter(f, inp, ctx);
  }
  for (const f of F) { stepMove(f, inputs[f.slot] ?? 0, ctx); stepGrab(f, inputs[f.slot] ?? 0, m, ctx); }
  stepHooks(m, ctx, inputs);
  stepEvents(m, ctx);
  for (const f of F) { integrate(f, ctx); f.t++; }
  stepProjectiles(m, ctx);
  stepItems(m, ctx, inputs);
  resolveHits(m, ctx);
  checkKOs(m, ctx);
  // clock
  if (m.rules.time > 0 && !m.suddenDeath) { m.timeLeft--; if (m.timeLeft <= 0) timeUp(m, ev); }
  checkEnd(m, ev);
  m.frame++;
  return ev;
}

function checkKOs(m: Match, ctx: Ctx) {
  const b = ctx.stage.blast;
  for (const f of m.fighters) {
    if (f.st === S.DEAD || f.st === S.OUT || f.st === S.RESPAWN) continue;
    const topKO = f.y > b.t && (f.st === S.HITSTUN || f.y > b.t + 4);
    if (f.x < b.l || f.x > b.r || f.y < b.b || topKO) {
      const dir = f.x < b.l ? 0 : f.x > b.r ? 1 : f.y < b.b ? 3 : 2;
      ctx.ev.push({ k: 'ko', v: f.slot, x: Math.max(b.l, Math.min(b.r, f.x)), y: Math.max(b.b, Math.min(b.t, f.y)), by: f.lastHitBy, dir });
      if (f.grabbing >= 0) releaseGrab(m, f);
      f.falls++;
      if (f.lastHitBy >= 0 && f.lastHitBy !== f.slot) m.fighters[f.lastHitBy].kos++;
      if (m.rules.stocks > 0) f.stocks--;
      f.st = S.DEAD; f.t = 0; f.vx = f.vy = f.kx = f.ky = 0; f.hitstun = 0; f.hitlag = 0; f.move = -1; f.ledge = -1; f.lastHitBy = -1; f.meter = Math.min(100, f.meter + 15);
      if (m.suddenDeath) f.stocks = 0;
    }
  }
}

function timeUp(m: Match, ev: SimEvent[]) {
  // score = KOs − falls; ties go to sudden death at 300 %
  const score = (f: Fighter) => f.kos - f.falls;
  const best = Math.max(...m.fighters.map(score));
  const top = m.fighters.filter((f) => score(f) === best);
  if (top.length === 1) { m.over = 1; m.winner = top[0].slot; ev.push({ k: 'end', winner: m.winner }); return; }
  m.suddenDeath = 1;
  for (const f of m.fighters) {
    if (top.includes(f)) { f.dmg = 300; f.stocks = 1; if (f.st === S.DEAD || f.st === S.OUT) { f.st = S.DEAD; f.t = 60; } }
    else { f.stocks = 0; f.st = S.OUT; }
  }
  ev.push({ k: 'event', name: 'muerte-subita' });
}

function checkEnd(m: Match, ev: SimEvent[]) {
  if (m.over) return;
  if (m.rules.stocks === 0 && !m.suddenDeath) return;
  const alive = m.fighters.filter((f) => f.stocks > 0 || (f.st !== S.OUT && f.st !== S.DEAD));
  if (m.rules.teams) {
    const teams = new Set(alive.map((f) => f.team));
    if (teams.size <= 1 && m.fighters.length > 1) { m.over = 1; m.winner = alive.length ? alive[0].team : -1; ev.push({ k: 'end', winner: m.winner }); }
  } else if (alive.length <= 1 && m.fighters.length > 1) {
    m.over = 1; m.winner = alive.length ? alive[0].slot : -1; ev.push({ k: 'end', winner: m.winner });
  }
}

// ------------------------------------------------------------------ snapshots & hashing
export function snapshot(m: Match): Match { return structuredClone(m); }
export function restore(dst: Match, src: Match) { Object.assign(dst, structuredClone(src)); }

/** FNV-1a over every number of the state (exact bit patterns). */
export function hashMatch(m: Match): number {
  const buf = new Float64Array(1), bytes = new Uint8Array(buf.buffer);
  let h = 0x811c9dc5;
  const num = (v: number) => { buf[0] = v; for (let i = 0; i < 8; i++) { h ^= bytes[i]; h = Math.imul(h, 16777619); } };
  const walk = (o: unknown) => {
    if (typeof o === 'number') num(o);
    else if (typeof o === 'boolean') num(o ? 1 : 0);
    else if (typeof o === 'string') for (let i = 0; i < o.length; i++) num(o.charCodeAt(i));
    else if (Array.isArray(o)) { num(o.length); for (const x of o) walk(x); }
    else if (o && typeof o === 'object') for (const k of Object.keys(o).sort()) walk((o as Record<string, unknown>)[k]);
  };
  walk(m);
  return h >>> 0;
}

export const rosterIndex = (id: string) => ROSTER.findIndex((c) => c.id === id);
