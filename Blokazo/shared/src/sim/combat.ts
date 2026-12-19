// Moves, hitboxes, damage/knockback (GDD §4.2–4.4), shields, parries, grabs, projectiles, KOs.
import { hitItems } from './items.ts';
import { MOVE_IDS, type MoveDesign, type MoveId } from '../characters/types.ts';
import { approach, clamp, dcos, dsin } from './dmath.ts';
import { airDrift, B_ATK, B_GRAB, B_JUMP, B_SPEC, breakShield, isAir, MV, type Ctx } from './fighter.ts';
import { BTN, has, stickX, stickY } from './input.ts';
import { phys } from './phys.ts';
import { TUNE } from './tuning.ts';
import { S, type Fighter, type Match } from './types.ts';
import { afterHit, armorHolds, blocksProjectile, dmgMul, kbMul, landLagMul, negateHit, onCounter, onGrabbed, onMoveStart, onParry, parryWindow } from './hooks.ts';
import { applyReflectors, applyStatus, behOf, poseActive, endsHelpless, explode, hitFragile, meleeExtra, onSpecialStart, PDEFS, potionStatus, stepSpecial, tetherBoxes, type Status } from './specials.ts';

export const MOVES_SMASH = new Set([MV.fsmash, MV.usmash, MV.dsmash]);
export const MOVES_AIR = new Set([MV.nair, MV.fair, MV.bair, MV.uair, MV.dair]);
const THROWS = [MV.fthrow, MV.bthrow, MV.uthrow, MV.dthrow];

/** A hitbox in fighter space: x forward (× facing), y up from the feet, both in body heights. */
export interface HitShape { x: number; y: number; r: number; /** active only on these frames of the active window (0-based), optional */ from?: number; to?: number; grab?: boolean; both?: boolean }

/** Generic hitbox layout per move id; scaled by the fighter's height and reach. */
const LAYOUT: Record<MoveId, HitShape[]> = {
  jab1: [{ x: 0.42, y: 0.62, r: 0.2 }], jab2: [{ x: 0.46, y: 0.6, r: 0.21 }], jab3: [{ x: 0.52, y: 0.58, r: 0.26 }],
  ftilt: [{ x: 0.42, y: 0.55, r: 0.2 }, { x: 0.66, y: 0.55, r: 0.23 }],
  utilt: [{ x: 0.25, y: 0.95, r: 0.25 }, { x: 0.0, y: 1.12, r: 0.27 }, { x: -0.2, y: 0.95, r: 0.22 }],
  dtilt: [{ x: 0.42, y: 0.12, r: 0.18 }, { x: 0.68, y: 0.1, r: 0.2 }],
  dash: [{ x: 0.42, y: 0.5, r: 0.3 }],
  fsmash: [{ x: 0.45, y: 0.6, r: 0.24 }, { x: 0.78, y: 0.55, r: 0.3 }],
  usmash: [{ x: 0.1, y: 1.0, r: 0.3 }, { x: 0.0, y: 1.3, r: 0.32 }],
  dsmash: [{ x: 0.6, y: 0.12, r: 0.26, both: true }],
  nair: [{ x: 0.0, y: 0.5, r: 0.46 }],
  fair: [{ x: 0.5, y: 0.55, r: 0.26 }, { x: 0.68, y: 0.4, r: 0.24 }],
  bair: [{ x: -0.6, y: 0.5, r: 0.28 }],
  uair: [{ x: 0.08, y: 1.05, r: 0.3 }],
  dair: [{ x: 0.05, y: -0.08, r: 0.28 }],
  nspec: [{ x: 0.6, y: 0.55, r: 0.32 }],
  sspec: [{ x: 0.6, y: 0.5, r: 0.34 }],
  uspec: [{ x: 0.12, y: 0.85, r: 0.38 }],
  dspec: [{ x: 0.5, y: 0.3, r: 0.4, both: true }],
  super: [{ x: 0.7, y: 0.55, r: 0.65 }],
  grab: [{ x: 0.42, y: 0.5, r: 0.24, grab: true }],
  pummel: [], fthrow: [], bthrow: [], uthrow: [], dthrow: [],
};

export function moveDef(f: Fighter, move: number): MoveDesign {
  return phys(f.ci).c.moves[MOVE_IDS[move]];
}
export const hasTag = (d: MoveDesign, t: string) => !!d.tags?.includes(t);
export const totalFrames = (d: MoveDesign) => d.startup + d.active + d.endlag;
/** real length of a move for this fighter (summons use a short pose, see poseActive) */
export const moveLength = (f: Fighter, move: number) => { const d = moveDef(f, move); return d.startup + poseActive(f.ci, move) + d.endlag; };

/** Local reach of a move (fighter space, units): x forward, y up from the feet. Used by the AI. */
export interface Reach { x0: number; x1: number; y0: number; y1: number; both: boolean }
const reachCache = new Map<number, Reach>();
export function moveReach(ci: number, move: number): Reach {
  const key = ci * 64 + move;
  let r = reachCache.get(key);
  if (r) return r;
  const p = phys(ci);
  const sx = p.h * p.reach, sy = p.h;
  const hs = LAYOUT[MOVE_IDS[move]] ?? [];
  r = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, both: false };
  for (const h of hs) {
    const rr = h.r * p.h * (0.85 + p.reach * 0.15);
    r.x0 = Math.min(r.x0, h.x * sx - rr); r.x1 = Math.max(r.x1, h.x * sx + rr);
    r.y0 = Math.min(r.y0, h.y * sy - rr); r.y1 = Math.max(r.y1, h.y * sy + rr);
    if (h.both) r.both = true;
  }
  if (!hs.length) r = { x0: 0, x1: 0, y0: 0, y1: 0, both: false };
  // the opponent has a body too: count roughly half a hurtbox width
  r.x0 -= 0.3; r.x1 += 0.3;
  reachCache.set(key, r);
  return r;
}

/** World-space hitboxes of a fighter on the current frame (empty if none active). Used by the sim and the training view. */
export function activeHitboxes(f: Fighter): { x: number; y: number; r: number; grab: boolean }[] {
  if (f.st !== S.ATTACK || f.move < 0) return [];
  const d = moveDef(f, f.move);
  const a = f.mf - d.startup;
  if (a < 0 || a >= d.active) return [];
  const b = behOf(f, f.move);
  if (b) {
    if (b.k === 'shoot' || b.k === 'potion' || b.k === 'orbitShot' || b.k === 'util' || b.k === 'reflect' || b.k === 'counter') return [];
    if ((b.k === 'teleport' || b.k === 'rec') && d.dmg <= 0) return [];
    if (b.k === 'tether') return tetherBoxes(f) ?? [];
  }
  const p = phys(f.ci);
  const sx = p.h * p.reach, sy = p.h;
  const out: { x: number; y: number; r: number; grab: boolean }[] = [];
  for (const h of LAYOUT[MOVE_IDS[f.move]]) {
    out.push({ x: f.x + h.x * sx * f.face, y: f.y + h.y * sy, r: h.r * p.h * (0.85 + p.reach * 0.15), grab: !!h.grab });
    if (h.both) out.push({ x: f.x - h.x * sx * f.face, y: f.y + h.y * sy, r: h.r * p.h * (0.85 + p.reach * 0.15), grab: !!h.grab });
  }
  return out;
}

/** Hurtbox capsule (vertical segment + radius). */
export function hurtbox(f: Fighter): { x: number; y0: number; y1: number; r: number } {
  const p = phys(f.ci);
  let h = p.h;
  if (f.st === S.CROUCH || (f.st === S.ATTACK && f.move === MV.dtilt)) h *= 0.62;
  if (f.st === S.KNOCKDOWN || f.st === S.GETUP && f.t < 10) h *= 0.32;
  if (f.st === S.LEDGE) h *= 0.9;
  const r = p.w * 0.5;
  return { x: f.x, y0: f.y + r * 0.8, y1: f.y + Math.max(r * 0.8, h - r), r };
}

function circleCapsule(cx: number, cy: number, cr: number, hb: { x: number; y0: number; y1: number; r: number }) {
  const py = clamp(cy, hb.y0, hb.y1);
  const dx = cx - hb.x, dy = cy - py;
  const rr = cr + hb.r;
  return dx * dx + dy * dy <= rr * rr;
}

// ------------------------------------------------------------------ move lifecycle
export function startMove(f: Fighter, move: number, ctx: Ctx) {
  if (move === -2) return landDuringMove(f, ctx);
  const d = moveDef(f, move);
  if (move === MV.uspec && isAir(f)) f.uspecUsed = 1;
  if (move === MV.super) f.meter = Math.max(0, f.meter - 100) + 0.0001; // spent (refund rules at end)
  f.st = S.ATTACK; f.t = 0; f.move = move; f.mf = 0; f.charge = 0; f.hitMask = 0; f.hitCount = 0; f.aux[1] = 0;
  if (move === MV.jab1) f.jab = 1;
  ctx.ev.push({ k: 'move', v: f.slot, move });
  if (hasTag(d, 'armor')) f.armor = d.startup + d.active;
  onMoveStart(f);
  onSpecialStart(f, ctx);
}

function landDuringMove(f: Fighter, ctx: Ctx) {
  const d = moveDef(f, f.move);
  let lag = 4;
  if (MOVES_AIR.has(f.move)) lag = Math.round((d.ll ?? 8) * landLagMul(f));
  else if (f.move === MV.uspec) lag = 12;
  else if (f.move >= MV.nspec && f.move <= MV.dspec) lag = 8;
  else if (f.move === MV.super) return; // supers keep running on landing
  f.move = -1; f.st = S.LAND; f.t = 0; f.respawnT = lag;
  void ctx;
}

function endMove(f: Fighter, m: Match) {
  const wasUp = f.move === MV.uspec, wasSuper = f.move === MV.super;
  if (wasSuper && f.hitCount === 0) f.meter = 50; // whiffed super: keep half the bar
  const helpless = wasUp && endsHelpless(f, f.move);
  f.move = -1; f.armor = 0; f.t = 0; f.aux[1] = 0;
  if (isAir(f)) f.st = helpless ? S.HELPLESS : S.AIR;
  else f.st = S.IDLE;
  void m;
}

/** Runs the move timeline (after stepFighter and before integrate). */
export function stepMove(f: Fighter, inp: number, ctx: Ctx) {
  if (f.st !== S.ATTACK || f.hitlag > 0) return;
  const p = phys(f.ci);
  const d = moveDef(f, f.move);
  const tot = moveLength(f, f.move);
  const x = stickX(inp);
  // smash charge: hold the attack button just before the hit
  if (MOVES_SMASH.has(f.move) && f.mf === Math.max(0, d.startup - 3) && f.charge < 60 && (has(inp, BTN.ATTACK) || has(inp, BTN.SMASH))) { f.charge++; f.vx = approach(f.vx, 0, p.traction); return; }
  // jab chains
  if ((f.move === MV.jab1 || f.move === MV.jab2) && f.mf > d.startup + d.active && f.buf[B_ATK] > 0 && !isAir(f)) {
    f.buf[B_ATK] = 0; startMove(f, f.move + 1, ctx); return;
  }
  // generic motion per move family (specials with a behaviour drive their own motion)
  const air = isAir(f);
  const mid = MOVE_IDS[f.move];
  if (stepSpecial(f, inp, ctx)) { /* handled */ }
  else if (air) {
    if (MOVES_AIR.has(f.move) || f.move === MV.super) airDrift(f, x, p, 1);
    if (f.move === MV.uspec) {
      if (f.mf < d.startup) { f.vy = Math.max(f.vy, -0.02); f.vx *= 0.9; }
      if (f.mf === d.startup) { f.vy = p.jumpV * 1.18 * (hasTag(d, 'recovery') ? 1.12 : 1); f.vx = x * p.air * 0.9; f.ff = 0; }
      if (f.mf > d.startup) airDrift(f, x, p, 0.8);
    } else if (f.move === MV.sspec) {
      if (f.mf === d.startup && !f.sspecUsed) { f.vx = f.face * Math.max(0.22, p.air * 1.4); f.vy = Math.max(f.vy, 0.06); f.sspecUsed = 1; }
    } else if (f.move === MV.nspec || f.move === MV.dspec) {
      if (f.mf < d.startup + d.active) { f.vy = Math.max(f.vy * 0.85, -0.04); }
    }
  } else {
    if (f.move === MV.dash) f.vx = f.mf < d.startup + d.active ? f.vx * 0.985 : approach(f.vx, 0, p.traction);
    else if (f.move === MV.sspec && f.mf >= d.startup && f.mf < d.startup + d.active) f.vx = f.face * 0.16;
    else if (f.move === MV.uspec && f.mf === d.startup) { f.gnd = -1; f.vy = p.jumpV * 1.15; f.vx = x * p.air * 0.8; f.uspecUsed = 1; }
    else f.vx = approach(f.vx, 0, p.traction * 1.2);
  }
  // multihit: refresh victims every 4 frames during the active window
  if (hasTag(d, 'multihit') && f.mf > d.startup && (f.mf - d.startup) % 4 === 0) f.hitMask = 0;
  f.mf++;
  void mid;
  if (f.mf >= tot) endMove(f, ctx.m);
}

// ------------------------------------------------------------------ hits
const stalingMul = (f: Fighter, move: number) => {
  let n = 0;
  for (let i = 0; i < f.stale.length; i++) if (f.stale[i] === move) n += (9 - i) / 9;
  return Math.max(0.55, 1 - n * 0.09);
};
function pushStale(f: Fighter, move: number) { f.stale.unshift(move); if (f.stale.length > 9) f.stale.length = 9; }

export function knockback(p: number, d: number, w: number, bkb: number, kbg: number) {
  return ((((p / 10 + (p * d) / 20) * (200 / (w + 100)) * 1.4) + 18) * (kbg / 100)) + bkb;
}
export const hitlagOf = (d: number) => clamp(Math.floor(d * 0.65 + 3), 3, 15);

export interface HitSpec { dmg: number; angle: number; bkb: number; kbg: number; move: number; dir: number; x: number; y: number; spike?: boolean; mul?: number; /** projectile hit: the owner gets credit but no hitlag */ proj?: boolean; status?: Status; statusT?: number }

/** Apply a confirmed hit to victim v from attacker slot a (attacker may be -1 for stage hazards). */
export function applyHit(m: Match, ctx: Ctx, a: Fighter | null, v: Fighter, h: HitSpec) {
  const pv = phys(v.ci);
  if (negateHit(v, ctx)) return;
  const g0 = v.gnd, y0 = v.y;
  const dmg = h.dmg * (h.mul ?? 1) * dmgMul(m, a, v, h.move, !!h.proj);
  v.dmg = Math.min(999.9, v.dmg + dmg);
  v.taken += dmg;
  const kb = knockback(v.dmg, dmg, pv.weight, h.bkb, h.kbg) * kbMul(a, v, !!h.proj);
  if (a && h.proj) { a.dealt += dmg; a.hits++; a.meter = Math.min(100, a.meter + dmg); }
  if (v.armor > 0 && armorHolds(v, dmg, kb)) { v.hitlag = hitlagOf(dmg); if (a && !h.proj) a.hitlag = hitlagOf(dmg); ctx.ev.push({ k: 'hit', a: a?.slot ?? -1, v: v.slot, x: h.x, y: h.y, dmg, kb: 0, angle: 0, move: h.move, shield: false, parry: false }); return; }
  let ang = h.angle;
  if (ang === 361) ang = !isAir(v) && kb < 32 ? 0 : 38;
  // facing: angles are authored for a hit to the right
  if (h.dir < 0) ang = 180 - ang;
  ang = ((ang % 360) + 360) % 360;
  // DI: stick perpendicular to the launch rotates it up to 18°
  const sx = stickX(v.prevIn), sy = stickY(v.prevIn);
  if (sx * sx + sy * sy > 0.25 && kb > 30) {
    const lx = dcos(ang), ly = dsin(ang);
    const perp = lx * sy - ly * sx; // cross product: + rotates CCW
    ang += clamp(perp, -1, 1) * 18;
  }
  const sp = kb * TUNE.launch;
  v.kx = dcos(ang) * sp; v.ky = dsin(ang) * sp;
  v.vx = 0; v.vy = 0;
  if (v.ky > 0 && !isAir(v)) { v.gnd = -1; v.y += 0.02; }
  // hitting a grounded opponent downward: bounce off the floor
  if (v.ky < 0 && !isAir(v)) { if (kb > 80) { v.gnd = -1; v.ky = -v.ky * 0.8; } else v.ky = 0; }
  v.hitstun = Math.floor(kb * 0.4);
  v.tumble = kb > 80 ? 1 : 0;
  v.st = S.HITSTUN; v.t = 0; v.move = -1; v.ff = 0; v.armor = 0;
  if (v.grabbedBy >= 0) releaseGrab(m, v);
  if (v.grabbing >= 0) releaseGrab(m, m.fighters[v.grabbing]);
  if (v.ledge >= 0) { v.ledge = -1; v.gnd = -1; }
  const lag = hitlagOf(dmg) * (h.move >= 0 && MOVES_SMASH.has(h.move) ? 1.25 : 1);
  v.hitlag = Math.floor(lag);
  v.shakeX = dcos(ang); v.shakeY = dsin(ang);
  v.meter = Math.min(100, v.meter + dmg * 0.5);
  v.lastHitBy = a ? a.slot : -1;
  if (a && !h.proj) {
    a.hitlag = Math.floor(lag);
    a.meter = Math.min(100, a.meter + dmg);
    a.dealt += dmg; a.hits++;
    a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = 50;
    a.hitCount++;
  }
  ctx.ev.push({ k: 'hit', a: a?.slot ?? -1, v: v.slot, x: h.x, y: h.y, dmg, kb, angle: ang, move: h.move, shield: false, parry: false });
  if (h.status === 'trip') { if (g0 >= 0 && kb < 90) { v.gnd = g0; v.y = y0; v.kx = v.ky = 0; v.st = S.KNOCKDOWN; v.t = 0; v.hitstun = 0; } }
  else if (h.status) applyStatus(v, h.status, h.statusT ?? 30);
  afterHit(m, ctx, a, v, h.move, dmg, !!h.proj);
}

function shieldHit(m: Match, ctx: Ctx, a: Fighter | null, v: Fighter, h: HitSpec) {
  // parry: shield released within the last 5 frames
  if (v.st === S.SHIELDDROP && v.t < parryWindow(v)) {
    v.parries++; v.meter = Math.min(100, v.meter + 10); onParry(v);
    if (a) { a.hitlag = 12; a.st = S.PARRIED; a.t = 0; a.move = -1; }
    v.hitlag = 12; v.st = S.IDLE; v.t = 0;
    ctx.ev.push({ k: 'hit', a: a?.slot ?? -1, v: v.slot, x: h.x, y: h.y, dmg: 0, kb: 0, angle: 0, move: h.move, shield: true, parry: true });
    return;
  }
  v.shield -= h.dmg * 1.15;
  v.shieldStun = Math.floor(h.dmg * 0.8 + 2);
  const lag = Math.floor(hitlagOf(h.dmg) * 0.67);
  v.hitlag = lag; if (a && !h.proj) a.hitlag = lag;
  v.vx = h.dir * Math.min(0.25, 0.02 + h.dmg * 0.008);
  if (a && !h.proj && !isAir(a)) a.vx = -h.dir * Math.min(0.15, 0.01 + h.dmg * 0.004);
  ctx.ev.push({ k: 'hit', a: a?.slot ?? -1, v: v.slot, x: h.x, y: h.y, dmg: h.dmg, kb: 0, angle: 0, move: h.move, shield: true, parry: false });
  if (v.shield <= 0) breakShield(v, ctx);
}

const canBeHit = (v: Fighter) => v.intang === 0 && v.inv === 0 && v.st !== S.DEAD && v.st !== S.OUT && v.st !== S.RESPAWN && v.st !== S.ENTRANCE;
const sameTeam = (m: Match, a: Fighter, v: Fighter) => m.rules.teams && !m.rules.friendlyFire && a.team === v.team;

/** All fighter-vs-fighter and projectile hits of this frame. */
export function resolveHits(m: Match, ctx: Ctx) {
  const F = m.fighters;
  // attacker → victim
  type Pending = { a: Fighter; v: Fighter; x: number; y: number; grab: boolean };
  const pend: Pending[] = [];
  for (const a of F) {
    if (a.hitlag > 0) continue;
    const boxes = activeHitboxes(a);
    if (!boxes.length) continue;
    if (m.items.length) hitItems(m, ctx, a, boxes);
    for (const v of F) {
      if (v === a || !canBeHit(v) || (a.hitMask & (1 << v.slot)) || sameTeam(m, a, v)) continue;
      const hb = hurtbox(v);
      for (const b of boxes) {
        if (!circleCapsule(b.x, b.y, b.r, hb)) continue;
        if (b.grab && (isAir(v) || v.grabbedBy >= 0 || v.st === S.LEDGE)) continue;
        pend.push({ a, v, x: (b.x + hb.x) / 2, y: clamp(b.y, hb.y0, hb.y1), grab: b.grab });
        break;
      }
    }
  }
  // clank: two attackers hitting each other on the same frame with similar damage → both rebound
  for (const pa of pend) {
    if (pa.a.st !== S.ATTACK || pa.a.move < 0) continue;
    const pb = pend.find((q) => q.a === pa.v && q.v === pa.a && !q.grab && !pa.grab && q.a.st === S.ATTACK && q.a.move >= 0);
    if (pb && !isAir(pa.a) && !isAir(pb.a)) {
      const da = moveDef(pa.a, pa.a.move).dmg, db = moveDef(pb.a, pb.a.move).dmg;
      if (Math.abs(da - db) < 9) {
        for (const f of [pa.a, pb.a]) { f.hitMask = 0xff; f.st = S.PARRIED; f.t = 6; f.move = -1; f.hitlag = 8; }
        ctx.ev.push({ k: 'hit', a: pa.a.slot, v: pb.a.slot, x: pa.x, y: pa.y, dmg: 0, kb: 0, angle: 0, move: -1, shield: false, parry: false, clank: true });
      }
    }
  }
  for (const { a, v, x, y, grab } of pend) {
    if (a.st !== S.ATTACK || (a.hitMask & (1 << v.slot))) continue;
    a.hitMask |= 1 << v.slot;
    if (grab) { startGrab(m, a, v, ctx); continue; }
    const d = moveDef(a, a.move);
    // counters
    const cb = v.st === S.ATTACK ? behOf(v, v.move) : undefined;
    if (cb && cb.k === 'counter') {
      const vd = moveDef(v, v.move);
      if (v.mf >= vd.startup && v.mf < vd.startup + vd.active + 6) {
        v.hitMask = 0xff; v.mf = vd.startup + vd.active; v.inv = 10;
        v.face = a.x >= v.x ? 1 : -1;
        ctx.ev.push({ k: 'fx', v: v.slot, name: 'counter', x, y });
        applyHit(m, ctx, v, a, { dmg: Math.max(vd.dmg, d.dmg * cb.mul), angle: vd.angle, bkb: vd.bkb, kbg: vd.kbg, move: v.move, dir: a.x >= v.x ? 1 : -1, x, y, status: cb.status, statusT: cb.statusT });
        onCounter(v);
        continue;
      }
    }
    const dir = MOVES_SMASH.has(a.move) && a.move === MV.dsmash ? (v.x >= a.x ? 1 : -1) : a.move === MV.bair ? -a.face : (a.move === MV.nair || a.move === MV.dspec || a.move === MV.usmash || a.move === MV.utilt) ? (v.x >= a.x ? 1 : -1) : a.face;
    const mul = stalingMul(a, a.move) * (1 + Math.min(60, a.charge) / 60 * 0.4) * (hasTag(d, 'multihit') ? 0.5 : 1);
    if (v.st === S.SHIELD || v.st === S.SHIELDDROP && v.t < parryWindow(v)) { shieldHit(m, ctx, a, v, { dmg: d.dmg * mul, angle: d.angle, bkb: d.bkb, kbg: d.kbg, move: a.move, dir, x, y }); continue; }
    pushStale(a, a.move);
    if (a.move === MV.super) { startSuperCinematic(m, a, v, ctx); continue; }
    const ex = meleeExtra(a.ci, a.move);
    applyHit(m, ctx, a, v, { dmg: d.dmg, angle: d.angle, bkb: d.bkb, kbg: d.kbg, move: a.move, dir, x, y, mul, status: ex?.status, statusT: ex?.t });
  }
  // projectiles
  hitFragile(m, ctx, activeHitboxes);
  applyReflectors(m, ctx);
  for (const pr of m.projectiles) {
    if (pr.life <= 0) continue;
    const pd = PDEFS[pr.kind];
    if (pd.zone === 'grav' || pd.zone === 'shade' || pd.wall === 2 && pr.dmg <= 0) continue;
    const owner = F[pr.owner];
    for (const v of F) {
      if (pr.life <= 0) break;
      if (v.slot === pr.owner || !canBeHit(v) || (pr.hitMask & (1 << v.slot)) || sameTeam(m, owner, v)) continue;
      if (pd.zone === 'rain') {
        const hb = hurtbox(v);
        if (Math.abs(v.x - pr.x) > pr.r || hb.y0 > pr.y) continue;
      } else if (!circleCapsule(pr.x, pr.y, pr.r, hurtbox(v))) continue;
      pr.hitMask |= 1 << v.slot;
      if (blocksProjectile(v, pr)) { pr.life = 0; ctx.ev.push({ k: 'fx', v: v.slot, name: 'block', x: pr.x, y: pr.y }); break; }
      const pst = potionStatus(pr.b);
      if (pr.dmg <= 0) { if (pd.status) applyStatus(v, pd.status, pd.statusT ?? 60); continue; }
      const dir = pd.zone ? (v.x >= pr.x ? 1 : -1) : (pr.vx !== 0 ? Math.sign(pr.vx) : pr.face) || 1;
      const spec = { dmg: pr.dmg, angle: pr.angle, bkb: pr.bkb, kbg: pr.kbg, move: pr.move, dir, x: pr.x, y: pr.y, proj: true, status: pst ? pst[0] : pd.status, statusT: pst ? pst[1] : pd.statusT };
      if (v.st === S.SHIELD || v.st === S.SHIELDDROP && v.t < parryWindow(v)) shieldHit(m, ctx, owner, v, spec);
      else applyHit(m, ctx, owner, v, spec);
      if (pd.boom) { explode(m, ctx, pr, pr.hitMask); break; }
      if (--pr.hits <= 0) pr.life = 0;
    }
  }
}

// ------------------------------------------------------------------ grabs & throws
function startGrab(m: Match, a: Fighter, v: Fighter, ctx: Ctx) {
  a.st = S.GRAB; a.t = 0; a.move = -1; a.grabbing = v.slot; a.grabT = 0; a.vx = 0;
  v.st = S.GRABBED; v.t = 0; v.move = -1; v.grabbedBy = a.slot; v.mash = 0; v.vx = v.kx = v.ky = 0;
  v.face = -a.face;
  onGrabbed(a, v);
  ctx.ev.push({ k: 'hit', a: a.slot, v: v.slot, x: (a.x + v.x) / 2, y: v.y + phys(v.ci).h * 0.5, dmg: 0, kb: 0, angle: 0, move: MV.grab, shield: false, parry: false });
  void m;
}
export function releaseGrab(m: Match, grabber: Fighter) {
  if (grabber.grabbing < 0) return;
  const v = m.fighters[grabber.grabbing];
  grabber.grabbing = -1;
  if (grabber.st === S.GRAB) { grabber.st = S.IDLE; grabber.t = 0; }
  if (v.grabbedBy === grabber.slot) { v.grabbedBy = -1; if (v.st === S.GRABBED) { v.st = isAir(v) ? S.AIR : S.IDLE; v.t = 0; } }
}

/** Grab hold / pummel / throw logic for the grabber (runs after stepFighter). */
export function stepGrab(f: Fighter, inp: number, m: Match, ctx: Ctx) {
  if (f.hitlag > 0) return;
  if (f.st === S.GRAB) {
    const v = m.fighters[f.grabbing];
    if (!v || v.grabbedBy !== f.slot) { releaseGrab(m, f); return; }
    const pv = phys(v.ci), pa = phys(f.ci);
    v.x = f.x + f.face * (pa.w * 0.5 + pv.w * 0.5 + 0.05); v.y = f.y; v.gnd = f.gnd;
    f.grabT++;
    if (inp !== v.prevIn && v.prevIn !== 0) {/* mash handled on victim side */}
    const hold = 70 + v.dmg * 0.6 - v.mash * 4;
    if (f.grabT > hold) { // escape
      releaseGrab(m, f);
      f.vx = -f.face * 0.12; v.vx = f.face * 0.12;
      f.st = S.PARRIED; f.t = 8; v.st = S.IDLE;
      return;
    }
    const x = stickX(inp), y = stickY(inp);
    if (f.grabT > 8) {
      let th = -1;
      if (Math.abs(x) > 0.6) th = x * f.face > 0 ? MV.fthrow : MV.bthrow;
      else if (y > 0.6) th = MV.uthrow;
      else if (y < -0.6) th = MV.dthrow;
      if (th >= 0) { f.st = S.THROW; f.t = 0; f.move = th; f.mf = 0; f.hitMask = 0; return; }
      if (f.buf[B_ATK] > 0 && f.aux[0] <= 0) { f.buf[B_ATK] = 0; const d = moveDef(f, MV.pummel); applyPummel(m, ctx, f, v, d); f.aux[0] = 12; }
    }
    if (f.aux[0] > 0) f.aux[0]--;
  } else if (f.st === S.THROW) {
    const v = m.fighters[f.grabbing];
    const d = moveDef(f, f.move);
    if (v && v.grabbedBy === f.slot) {
      const pv = phys(v.ci), pa = phys(f.ci);
      const back = f.move === MV.bthrow ? Math.min(1, f.mf / Math.max(1, d.startup)) : 0;
      v.x = f.x + f.face * (pa.w * 0.5 + pv.w * 0.5 + 0.05) * (1 - back * 2); v.y = f.y + (f.move === MV.uthrow ? Math.min(1, f.mf / d.startup) * pa.h * 0.5 : 0);
      if (f.mf === d.startup) {
        f.grabbing = -1; v.grabbedBy = -1;
        const dir = f.move === MV.bthrow ? -f.face : f.face;
        applyHit(m, ctx, f, v, { dmg: d.dmg, angle: d.angle === 361 ? 45 : d.angle > 90 && d.angle < 270 ? 180 - d.angle : d.angle, bkb: d.bkb, kbg: d.kbg, move: f.move, dir, x: v.x, y: v.y + pv.h * 0.5 });
        if (f.move === MV.dthrow && v.ky < 0) v.ky = Math.abs(v.ky);
        f.hitlag = 0;
      }
    }
    f.mf++;
    if (f.mf >= totalFrames(d)) { f.move = -1; f.st = S.IDLE; f.t = 0; f.grabbing = -1; }
  }
  void THROWS; void B_GRAB; void B_JUMP; void B_SPEC;
}
function applyPummel(m: Match, ctx: Ctx, a: Fighter, v: Fighter, d: MoveDesign) {
  v.dmg = Math.min(999.9, v.dmg + d.dmg); v.taken += d.dmg; a.dealt += d.dmg;
  v.hitlag = 4; a.hitlag = 4;
  a.meter = Math.min(100, a.meter + d.dmg);
  ctx.ev.push({ k: 'hit', a: a.slot, v: v.slot, x: v.x, y: v.y + phys(v.ci).h * 0.55, dmg: d.dmg, kb: 0, angle: 0, move: MV.pummel, shield: false, parry: false });
  void m;
}
export function stepGrabbed(v: Fighter, inp: number) {
  if (v.st !== S.GRABBED) return;
  if (inp !== v.prevIn) v.mash++;
}

// ------------------------------------------------------------------ super cinematic
function startSuperCinematic(m: Match, a: Fighter, v: Fighter, ctx: Ctx) {
  m.freeze = 110; m.superBy = a.slot;
  a.passive[3] = v.slot + 1;
  a.hitCount++;
  ctx.ev.push({ k: 'super', v: a.slot, phase: 0 });
}
/** Called when the global super freeze ends: the finishing blow. */
export function finishSuper(m: Match, ctx: Ctx) {
  const a = m.fighters[m.superBy];
  m.superBy = -1;
  if (!a) return;
  const vs = a.passive[3] - 1; a.passive[3] = 0;
  const v = m.fighters[vs];
  if (!v || !canBeHit(v)) return;
  const d = moveDef(a, MV.super);
  applyHit(m, ctx, a, v, { dmg: Math.max(30, d.dmg), angle: d.angle === 361 ? 45 : d.angle, bkb: Math.max(90, d.bkb), kbg: d.kbg, move: MV.super, dir: v.x >= a.x ? 1 : -1, x: v.x, y: v.y + phys(v.ci).h * 0.5 });
  a.meter = 0;
  ctx.ev.push({ k: 'super', v: a.slot, phase: 1 });
}
