// Items (deterministic). Spawn frequency from rules.items (0 off · 1 low · 2 medium · 3 high).
// Pick-up: ATTACK near a free item while not attacking (consumes the press). Holding: ATTACK throws it
// (stick picks the direction). Some items act on touch (star, shake, shard, magnet).
import type { Fighter, Item, Match } from './types.ts';
import { S } from './types.ts';
import type { Ctx } from './fighter.ts';
import { applyHit } from './combat.ts';
import { applyStatus } from './specials.ts';
import { rngNext, clamp } from './dmath.ts';
import { BTN, has, stickX, stickY } from './input.ts';

export const IK = { BOMBA: 0, MARTILLO: 1, BATIDO: 2, MUELLE: 3, ESTRELLA: 4, CUBO: 5, ESFERA: 6, PATO: 7, IMAN: 8, FRAGMENTO: 9 } as const;
export const ITEM_NAMES = ['Bloque Bomba', 'Martillo de Juguete', 'Batido Curativo', 'Muelle', 'Estrella de Vinilo', 'Cubo Misterio', 'Esfera Súper', 'Pato Lanzable', 'Imán de Monedas', 'Fragmento Arcoíris'];
/** Item states. */
export const IS = { FREE: 0, HELD: 1, THROWN: 2, PLACED: 3 } as const;
/** spawn weights (index = kind) */
const WEIGHTS = [14, 9, 10, 9, 6, 8, 6, 12, 5, 3];
const PERIOD = [0, 1080, 660, 360];
const MAX_ON_FIELD = 3;
const LIFE = 900;
const G = 0.014;
export const HAMMER_T = 480, STAR_T = 480, COIN_T = 900;

function rnd(m: Match) { const [v, s] = rngNext(m.rng); m.rng = s; return v; }
const free = (f: Fighter) => f.st === S.IDLE || f.st === S.WALK || f.st === S.DASH || f.st === S.RUN || f.st === S.CROUCH || f.st === S.AIR || f.st === S.BRAKE || f.st === S.TURN || f.st === S.LAND;
const alive = (f: Fighter) => f.st !== S.DEAD && f.st !== S.OUT && f.st !== S.RESPAWN;
const canHit = (f: Fighter) => alive(f) && f.st !== S.ENTRANCE && f.inv === 0 && f.intang === 0;

function pickKind(m: Match): number {
  const allow = (k: number) => (k === IK.IMAN ? !!m.rules.coins : k === IK.FRAGMENTO ? !!m.rules.rewards : true);
  let tot = 0; for (let k = 0; k < WEIGHTS.length; k++) if (allow(k)) tot += WEIGHTS[k];
  let r = rnd(m) * tot;
  for (let k = 0; k < WEIGHTS.length; k++) { if (!allow(k)) continue; r -= WEIGHTS[k]; if (r < 0) return k; }
  return IK.BOMBA;
}

export function spawnItem(m: Match, kind: number, x: number, y: number): Item {
  const it: Item = { id: m.nextId++, kind, x, y, vx: 0, vy: 0, holder: -1, life: LIFE, state: IS.FREE, hp: kind === IK.ESFERA ? 3 : 1, t: 0 };
  m.items.push(it);
  return it;
}

/**
 * Before the fighters step: item pick-ups and throws consume the ATTACK press so no attack starts.
 * Returns the (possibly masked) inputs.
 */
export function preItems(m: Match, ctx: Ctx, inputs: number[]): number[] {
  if (!m.items.length && !m.fighters.some((f) => f.hammer > 0)) return inputs;
  const out = inputs.slice();
  for (const f of m.fighters) {
    const inp = out[f.slot] ?? 0;
    // hammer: no normal attacks/specials while swinging
    if (f.hammer > 0) { out[f.slot] = inp & ~(BTN.ATTACK | BTN.SPECIAL | BTN.SMASH | BTN.GRAB); continue; }
    const press = has(inp, BTN.ATTACK) && !has(f.prevIn, BTN.ATTACK);
    if (!press || !free(f) || f.hitlag > 0) continue;
    const held = f.item >= 0 ? m.items.find((i) => i.id === f.item) : undefined;
    if (held) { throwItem(m, ctx, f, held, inp); out[f.slot] = inp & ~(BTN.ATTACK | BTN.SMASH); continue; }
    // nearest free item in reach
    let best: Item | null = null, bd = 1.4;
    for (const it of m.items) {
      if (it.state !== IS.FREE || it.kind === IK.ESFERA) continue;
      const d = Math.abs(it.x - f.x) + Math.abs(it.y - (f.y + 0.4)) * 0.6;
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) continue;
    out[f.slot] = inp & ~(BTN.ATTACK | BTN.SMASH);
    pickUp(m, ctx, f, best);
  }
  return out;
}

function remove(m: Match, it: Item) { const i = m.items.indexOf(it); if (i >= 0) m.items.splice(i, 1); }

function pickUp(m: Match, ctx: Ctx, f: Fighter, it: Item) {
  ctx.ev.push({ k: 'item', v: f.slot, id: it.id, kind: it.kind, what: 'pick' });
  switch (it.kind) {
    case IK.BATIDO: f.dmg = Math.max(0, f.dmg - 30); remove(m, it); ctx.ev.push({ k: 'fx', v: f.slot, name: 'heal', x: f.x, y: f.y + 1 }); return;
    case IK.MARTILLO: f.hammer = HAMMER_T; f.jumps = Math.min(f.jumps, 1); remove(m, it); return;
    case IK.CUBO: {
      if (rnd(m) < 0.25) { remove(m, it); blast(m, ctx, it.x, it.y + 0.3, 1.6, 14, f.slot); return; }
      it.kind = [IK.BOMBA, IK.MARTILLO, IK.BATIDO, IK.MUELLE, IK.ESTRELLA, IK.PATO][Math.floor(rnd(m) * 6)];
      ctx.ev.push({ k: 'item', v: f.slot, id: it.id, kind: it.kind, what: 'reveal' });
      pickUp(m, ctx, f, it); return;
    }
    case IK.ESTRELLA: f.star = STAR_T; remove(m, it); return;
    case IK.IMAN: f.coinT = COIN_T; remove(m, it); return;
    case IK.FRAGMENTO: f.frags++; remove(m, it); return;
  }
  it.state = IS.HELD; it.holder = f.slot; f.item = it.id; it.life = LIFE;
}

function throwItem(m: Match, ctx: Ctx, f: Fighter, it: Item, inp: number) {
  const sx = stickX(inp), sy = stickY(inp);
  let vx = f.face * 0.42, vy = 0.14;
  if (sy > 0.5 && Math.abs(sy) > Math.abs(sx)) { vx = f.face * 0.04; vy = 0.42; }
  else if (sy < -0.5 && Math.abs(sy) > Math.abs(sx)) { vx = 0; vy = f.gnd >= 0 ? 0 : -0.4; }
  else if (Math.abs(sx) > 0.3) { vx = Math.sign(sx) * 0.46; f.face = Math.sign(sx); }
  it.vx = vx; it.vy = vy; it.x = f.x + f.face * 0.5; it.y = f.y + 1.0;
  it.holder = f.slot; // thrower credit (cannot hit the thrower)
  it.state = vx === 0 && vy === 0 ? IS.FREE : IS.THROWN; it.t = 0;
  if (it.kind === IK.MUELLE && vy <= 0) { it.state = IS.FREE; }
  f.item = -1;
  ctx.ev.push({ k: 'item', v: f.slot, id: it.id, kind: it.kind, what: 'throw' });
}

function blast(m: Match, ctx: Ctx, x: number, y: number, r: number, dmg: number, by: number) {
  ctx.ev.push({ k: 'fx', v: by, name: 'boom', x, y, r });
  for (const f of m.fighters) {
    if (!canHit(f)) continue;
    const dx = f.x - x, dy = f.y + 0.9 - y;
    if (dx * dx + dy * dy < (r + 0.6) ** 2) applyHit(m, ctx, by >= 0 ? m.fighters[by] : null, f, { dmg, angle: 70, bkb: 60, kbg: 85, move: -1, dir: dx >= 0 ? 1 : -1, x, y, proj: true });
  }
}

function surfaceBelow(ctx: Ctx, x: number, y0: number, y1: number): number | null {
  // highest top crossed between y0 (prev) and y1 (now)
  let best: number | null = null;
  for (const s of ctx.stage.solids) if (x >= s.x0 && x <= s.x1 && y0 >= s.top - 0.01 && y1 <= s.top) best = Math.max(best ?? -99, s.top);
  for (const p of ctx.stage.plats) if (x >= p.x0 && x <= p.x1 && y0 >= p.y - 0.01 && y1 <= p.y) best = Math.max(best ?? -99, p.y);
  return best;
}

/** After fighters moved: spawning, physics of free/thrown items, contacts, timers. */
export function stepItems(m: Match, ctx: Ctx, inputs: number[]) {
  void inputs;
  // timers on fighters
  for (const f of m.fighters) {
    if (f.star > 0) { f.star--; f.inv = Math.max(f.inv, 1); f.spd *= 1.3; }
    if (f.coinT > 0) f.coinT--;
    if (f.hammer > 0) {
      f.hammer--;
      if (!alive(f) || f.st === S.HITSTUN) { if (!alive(f)) f.hammer = 0; }
      else {
        // automatic swings: 26-frame cycle, active 9..14
        const c = f.hammer % 26;
        if (c === 9) ctx.ev.push({ k: 'fx', v: f.slot, name: 'hammer', x: f.x + f.face, y: f.y + 1.2 });
        if (c >= 9 && c <= 14) {
          const hx = f.x + f.face * 1.05, hy = f.y + 1.1;
          for (const v of m.fighters) {
            if (v === f || !canHit(v) || v.st === S.HITSTUN || (m.rules.teams && !m.rules.friendlyFire && v.team === f.team)) continue;
            if (Math.abs(v.x - hx) < 1.0 && hy > v.y - 0.4 && hy < v.y + 2.2) applyHit(m, ctx, f, v, { dmg: 13, angle: 50, bkb: 55, kbg: 92, move: -1, dir: f.face, x: hx, y: hy });
          }
        }
      }
    }
    if (f.item >= 0 && (!alive(f) || f.st === S.HITSTUN || f.st === S.GRABBED)) {
      // drop the held item
      const it = m.items.find((i) => i.id === f.item);
      if (it) { it.state = IS.FREE; it.holder = -1; it.vx = f.face * -0.05; it.vy = 0.12; }
      f.item = -1;
    }
  }
  // spawning
  const period = PERIOD[clamp(m.rules.items | 0, 0, 3)];
  if (period && m.frame > 300 && m.frame % 30 === 0 && m.items.filter((i) => i.state !== IS.HELD).length < MAX_ON_FIELD && rnd(m) < 30 / period) {
    const s0 = ctx.stage.solids[0];
    const x = s0.x0 + 1 + rnd(m) * (s0.x1 - s0.x0 - 2);
    const it = spawnItem(m, pickKind(m), x, 12);
    ctx.ev.push({ k: 'item', v: -1, id: it.id, kind: it.kind, what: 'spawn' });
  }
  for (const it of [...m.items]) {
    it.t++;
    if (it.state === IS.HELD) {
      const h = m.fighters[it.holder];
      if (!h || h.item !== it.id) { it.state = IS.FREE; it.holder = -1; continue; }
      it.x = h.x + h.face * 0.45; it.y = h.y + 1.0; it.vx = it.vy = 0;
      continue;
    }
    if (it.state === IS.FREE || it.state === IS.THROWN || it.state === IS.PLACED) {
      if (it.state !== IS.PLACED || it.vy !== 0) {
        const py = it.y;
        it.vy = Math.max(-0.5, it.vy - G);
        it.x += it.vx; it.y += it.vy;
        if (it.vy <= 0) {
          const top = surfaceBelow(ctx, it.x, py, it.y);
          if (top !== null) {
            it.y = top;
            if (it.state === IS.THROWN && (it.kind === IK.BOMBA)) { remove(m, it); blast(m, ctx, it.x, it.y + 0.4, 1.7, 15, it.holder); continue; }
            if (it.kind === IK.MUELLE) { it.state = IS.PLACED; it.holder = -1; }
            else if (it.state === IS.THROWN) { it.state = IS.FREE; it.holder = -1; }
            it.vy = 0; it.vx *= 0.3;
            if (Math.abs(it.vx) < 0.01) it.vx = 0;
          }
        }
        if (it.y < ctx.stage.blast.b || it.x < ctx.stage.blast.l || it.x > ctx.stage.blast.r) { remove(m, it); continue; }
      }
      if (it.state === IS.FREE || it.state === IS.PLACED) { if (--it.life <= 0) { remove(m, it); ctx.ev.push({ k: 'item', v: -1, id: it.id, kind: it.kind, what: 'despawn' }); continue; } }
    }
    // thrown contact
    if (it.state === IS.THROWN) {
      for (const v of m.fighters) {
        if (v.slot === it.holder || !canHit(v)) continue;
        if (Math.abs(v.x - it.x) < 0.75 && it.y > v.y - 0.2 && it.y < v.y + 2.2) {
          const by = it.holder >= 0 ? m.fighters[it.holder] : null;
          const dir = it.vx >= 0 ? 1 : -1;
          if (it.kind === IK.BOMBA) { remove(m, it); blast(m, ctx, it.x, it.y, 1.7, 15, it.holder); }
          else if (it.kind === IK.PATO) { applyHit(m, ctx, by, v, { dmg: 6, angle: 45, bkb: 20, kbg: 30, move: -1, dir, x: it.x, y: it.y, proj: true }); applyStatus(v, 'stun', 30); it.state = IS.FREE; it.vx = -it.vx * 0.3; it.vy = 0.2; it.holder = -1; ctx.ev.push({ k: 'fx', v: v.slot, name: 'quack', x: it.x, y: it.y }); }
          else { applyHit(m, ctx, by, v, { dmg: 8, angle: 40, bkb: 35, kbg: 60, move: -1, dir, x: it.x, y: it.y, proj: true }); it.state = IS.FREE; it.vx = -it.vx * 0.3; it.vy = 0.18; it.holder = -1; }
          break;
        }
      }
      continue;
    }
    // touch items
    if (it.state === IS.FREE && (it.kind === IK.ESTRELLA || it.kind === IK.IMAN || it.kind === IK.FRAGMENTO)) {
      for (const f of m.fighters) if (alive(f) && f.st !== S.ENTRANCE && Math.abs(f.x - it.x) < 0.7 && it.y > f.y - 0.3 && it.y < f.y + 2) { pickUp(m, ctx, f, it); break; }
    }
    // springs
    if (it.state === IS.PLACED && it.kind === IK.MUELLE) {
      for (const f of m.fighters) if (alive(f) && f.vy <= 0 && f.gnd >= 0 && Math.abs(f.x - it.x) < 0.55 && Math.abs(f.y - it.y) < 0.3 && f.st !== S.HITSTUN) {
        f.gnd = -1; f.vy = 0.5; f.st = S.AIR; f.t = 0; f.jumps = Math.max(f.jumps, 1);
        ctx.ev.push({ k: 'fx', v: f.slot, name: 'spring', x: it.x, y: it.y }); it.t = 0;
      }
    }
  }
}

/** Attacks hitting the Super Sphere (called from resolveHits with every active hitbox). */
export function hitItems(m: Match, ctx: Ctx, f: Fighter, boxes: { x: number; y: number; r: number }[]) {
  for (const it of [...m.items]) {
    if (it.kind !== IK.ESFERA || it.state !== IS.FREE || it.t < 8) continue;
    if (!boxes.some((b) => (b.x - it.x) ** 2 + (b.y - (it.y + 0.5)) ** 2 < (b.r + 0.5) ** 2)) continue;
    if (f.hitMask & (1 << 7)) continue; // one hit per move
    f.hitMask |= 1 << 7;
    it.hp--; it.t = 0;
    ctx.ev.push({ k: 'fx', v: f.slot, name: 'orbhit', x: it.x, y: it.y + 0.5 });
    if (it.hp <= 0) { remove(m, it); f.meter = 100; ctx.ev.push({ k: 'item', v: f.slot, id: it.id, kind: it.kind, what: 'break' }); }
  }
}
