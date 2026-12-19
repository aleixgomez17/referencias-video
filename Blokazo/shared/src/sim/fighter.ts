// Fighter state machine and movement physics. Deterministic: depends only on (state, input).
import { MOVE_IDS, type MoveId } from '../characters/types.ts';
import { approach, clamp } from './dmath.ts';
import { BTN, has, stickX, stickY } from './input.ts';
import { phys, type Phys } from './phys.ts';
import { platAt, type StageGeo } from './stage.ts';
import { TUNE } from './tuning.ts';
import { S, type Fighter, type Match, type SimEvent } from './types.ts';

export const MV = Object.fromEntries(MOVE_IDS.map((m, i) => [m, i])) as Record<MoveId, number>;
export const BUF = 7; // input buffer frames (GDD: 6 + the press frame)
const COYOTE = 4;
const AIR_FRICTION = 0.0016;
export const SHIELD_MAX = 50;
const LEDGE_HANG_MAX = 300;

export const B_JUMP = 0, B_ATK = 1, B_SPEC = 2, B_SHIELD = 3, B_GRAB = 4, B_SUPER = 5;

export function newFighter(slot: number, ci: number, x: number, y: number, stocks: number, team = slot, skin = 0, cpu = 0): Fighter {
  const p = phys(ci);
  return {
    slot, ci, team, skin, cpu,
    x, y, vx: 0, vy: 0, kx: 0, ky: 0, face: x <= 0 ? 1 : -1,
    st: S.ENTRANCE, t: 0, gnd: -1, jumps: p.jumps, adUsed: 0, ff: 0, coyote: 0, dropT: 0,
    ledge: -1, ledgeGrabs: 0, ledgeCD: 0, inv: 0, intang: 0, armor: 0,
    dmg: 0, stocks, hitstun: 0, hitlag: 0, shakeX: 0, shakeY: 0, tumble: 0,
    shield: SHIELD_MAX, shieldStun: 0,
    move: -1, mf: 0, charge: 0, hitMask: 0, hitCount: 0, jab: 0, sspecUsed: 0, uspecUsed: 0,
    meter: 0, respawnT: 0, stale: [], buf: [0, 0, 0, 0, 0, 0], smashDir: 0,
    prevIn: 0, nxT: 99, nyT: 99, techT: 99,
    grabbing: -1, grabbedBy: -1, grabT: 0, mash: 0, floatT: 0,
    status: 0, statusT: 0, passive: [0, 0, 0, 0], aux: [0, 0, 0, 0], invis: 0, combo: 0, comboT: 0, lastHitBy: -1,
    pv: [0, 0, 0, 0, 0, 0, 0, 0], marks: [0, 0, 0, 0], spd: 1,
    item: -1, hammer: 0, star: 0, coinT: 0, frags: 0,
    kos: 0, falls: 0, dealt: 0, taken: 0, hits: 0, parries: 0,
  };
}

export const isAir = (f: Fighter) => f.gnd < 0;


/** Everything the state machine needs from the outside world. */
export interface Ctx {
  m: Match;
  stage: StageGeo;
  ev: SimEvent[];
  /** returns true if another fighter already hangs from this ledge */
  ledgeTaken: (ledge: number, self: number) => boolean;
  startMove: (f: Fighter, move: number) => void;
}

function setState(f: Fighter, st: number) { f.st = st; f.t = 0; }

// ------------------------------------------------------------------ input bookkeeping
export function readInput(f: Fighter, inp: number) {
  const prev = f.prevIn;
  const x = stickX(inp), y = stickY(inp);
  const press = (b: number) => has(inp, b) && !has(prev, b);
  for (let i = 0; i < f.buf.length; i++) if (f.buf[i] > 0) f.buf[i]--;
  if (press(BTN.JUMP)) f.buf[B_JUMP] = BUF;
  if (press(BTN.ATTACK)) f.buf[B_ATK] = BUF;
  if (press(BTN.SPECIAL)) f.buf[B_SPEC] = BUF;
  if (press(BTN.SHIELD)) { f.buf[B_SHIELD] = BUF; f.techT = 0; }
  if (press(BTN.GRAB)) f.buf[B_GRAB] = BUF;
  if (press(BTN.SUPER)) f.buf[B_SUPER] = BUF;
  if (press(BTN.SMASH)) { f.buf[B_ATK] = BUF; f.smashDir = smashDirOf(x, y, f.face) || 1; }
  else if (f.buf[B_ATK] === BUF && f.nxT <= 3 && Math.abs(x) > 0.75 && Math.abs(x) >= Math.abs(y)) f.smashDir = 1;
  else if (f.buf[B_ATK] === BUF && f.nyT <= 3 && Math.abs(y) > 0.75) f.smashDir = y > 0 ? 2 : 3;
  else if (f.buf[B_ATK] === BUF) f.smashDir = 0;
  // frames since the stick left neutral, per axis (smash/dash/drop taps)
  f.nxT = Math.abs(x) < 0.3 ? 0 : Math.min(f.nxT + 1, 99);
  f.nyT = Math.abs(y) < 0.3 ? 0 : Math.min(f.nyT + 1, 99);
  if (f.techT < 99) f.techT++;
}
function smashDirOf(x: number, y: number, _face: number) {
  if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3) return 1;
  if (Math.abs(y) > Math.abs(x)) return y > 0 ? 2 : 3;
  return 1;
}
const take = (f: Fighter, b: number) => { if (f.buf[b] > 0) { f.buf[b] = 0; return true; } return false; };

// ------------------------------------------------------------------ action selection
function groundAttack(f: Fighter, inp: number, ctx: Ctx): boolean {
  const x = stickX(inp), y = stickY(inp);
  if (f.buf[B_SUPER] > 0 && f.meter >= 100) { f.buf[B_SUPER] = 0; ctx.startMove(f, MV.super); return true; }
  if (has(inp, BTN.ATTACK) && has(inp, BTN.SPECIAL) && f.meter >= 100 && (f.buf[B_ATK] > 0 || f.buf[B_SPEC] > 0)) { f.buf[B_ATK] = f.buf[B_SPEC] = 0; ctx.startMove(f, MV.super); return true; }
  if (take(f, B_GRAB) || (has(inp, BTN.SHIELD) && f.buf[B_ATK] > 0 && take(f, B_ATK))) { ctx.startMove(f, MV.grab); return true; }
  if (take(f, B_SPEC)) {
    if (y > 0.5 && y >= Math.abs(x)) ctx.startMove(f, MV.uspec);
    else if (y < -0.5 && -y >= Math.abs(x)) ctx.startMove(f, MV.dspec);
    else if (Math.abs(x) > 0.4) { f.face = x > 0 ? 1 : -1; ctx.startMove(f, MV.sspec); }
    else ctx.startMove(f, MV.nspec);
    return true;
  }
  if (take(f, B_ATK)) {
    const sd = f.smashDir;
    f.smashDir = 0;
    if (sd === 1) { if (Math.abs(x) > 0.3) f.face = x > 0 ? 1 : -1; ctx.startMove(f, MV.fsmash); return true; }
    if (sd === 2) { ctx.startMove(f, MV.usmash); return true; }
    if (sd === 3) { ctx.startMove(f, MV.dsmash); return true; }
    if ((f.st === S.DASH || f.st === S.RUN) && Math.abs(x) > 0.3) { ctx.startMove(f, MV.dash); return true; }
    if (y > 0.5) { ctx.startMove(f, MV.utilt); return true; }
    if (y < -0.5) { ctx.startMove(f, MV.dtilt); return true; }
    if (Math.abs(x) > 0.4) { f.face = x > 0 ? 1 : -1; ctx.startMove(f, MV.ftilt); return true; }
    ctx.startMove(f, MV.jab1);
    return true;
  }
  return false;
}

function airAttack(f: Fighter, inp: number, ctx: Ctx): boolean {
  const x = stickX(inp), y = stickY(inp);
  if (f.buf[B_SUPER] > 0 && f.meter >= 100) { f.buf[B_SUPER] = 0; ctx.startMove(f, MV.super); return true; }
  if (take(f, B_SPEC)) {
    if (y > 0.5 && y >= Math.abs(x)) { if (f.uspecUsed) return false; ctx.startMove(f, MV.uspec); }
    else if (y < -0.5 && -y >= Math.abs(x)) ctx.startMove(f, MV.dspec);
    else if (Math.abs(x) > 0.4) { f.face = x > 0 ? 1 : -1; ctx.startMove(f, MV.sspec); }
    else ctx.startMove(f, MV.nspec);
    return true;
  }
  if (take(f, B_ATK) || take(f, B_GRAB)) {
    const sd = f.smashDir; f.smashDir = 0;
    let ax = x, ay = y;
    if (sd === 2) { ax = 0; ay = 1; } else if (sd === 3) { ax = 0; ay = -1; }
    if (ay > 0.5 && ay >= Math.abs(ax)) ctx.startMove(f, MV.uair);
    else if (ay < -0.5 && -ay >= Math.abs(ax)) ctx.startMove(f, MV.dair);
    else if (Math.abs(ax) > 0.4) ctx.startMove(f, ax * f.face > 0 ? MV.fair : MV.bair);
    else ctx.startMove(f, MV.nair);
    return true;
  }
  return false;
}

function tryJump(f: Fighter, p: Phys, ctx: Ctx): boolean {
  if (!take(f, B_JUMP)) return false;
  setState(f, S.JUMPSQUAT);
  return true;
}

function tryAirJump(f: Fighter, inp: number, p: Phys, ctx: Ctx): boolean {
  if (f.buf[B_JUMP] === 0 || f.jumps <= 0) return false;
  f.buf[B_JUMP] = 0;
  f.jumps--;
  f.vy = p.djV;
  f.vx = stickX(inp) * p.air;
  f.ff = 0;
  f.floatT = 0;
  if (Math.abs(stickX(inp)) > 0.3) f.face = f.face; // keep facing (no turn on double jump)
  setState(f, S.AIR);
  ctx.ev.push({ k: 'jump', v: f.slot, x: f.x, y: f.y, air: true });
  return true;
}

/** Ground actions available from idle-like states. Returns true if a transition happened. */
function groundActions(f: Fighter, inp: number, p: Phys, ctx: Ctx): boolean {
  if (tryJump(f, p, ctx)) return true;
  if (groundAttack(f, inp, ctx)) return true;
  if (has(inp, BTN.SHIELD) && f.shield > 0) { setState(f, S.SHIELD); f.buf[B_SHIELD] = 0; return true; }
  if (has(inp, BTN.TAUNT) && !has(f.prevIn, BTN.TAUNT) && f.st === S.IDLE) { setState(f, S.TAUNT); return true; }
  return false;
}

// ------------------------------------------------------------------ state machine
export function stepFighter(f: Fighter, inp: number, ctx: Ctx) {
  const p = phys(f.ci);
  readInput(f, inp);
  const x = stickX(inp), y = stickY(inp);
  if (f.inv > 0) f.inv--;
  if (f.intang > 0) f.intang--;
  if (f.armor > 0) f.armor--;
  if (f.invis > 0) f.invis--;
  if (f.ledgeCD > 0) f.ledgeCD--;
  if (f.dropT > 0) f.dropT--;
  if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
  if (f.st !== S.SHIELD && f.shield < SHIELD_MAX && f.st !== S.SHIELDBREAK && f.st !== S.DIZZY) f.shield = Math.min(SHIELD_MAX, f.shield + 0.08);

  if (f.hitlag > 0) {
    f.hitlag--;
    // smash directional influence: nudge during hitlag (only the victim)
    if (f.st === S.HITSTUN && (Math.abs(x) > 0.7 || Math.abs(y) > 0.7) && f.nxT + f.nyT <= 2) { f.x += x * 0.12; f.y = Math.max(f.y + y * 0.12, f.gnd >= 0 ? f.y : -999); }
    f.prevIn = inp;
    return;
  }
  if (f.status && f.statusT > 0 && --f.statusT === 0) f.status = 0;

  const air = isAir(f);
  switch (f.st) {
    case S.ENTRANCE:
      f.inv = 2;
      if (f.t >= 50) setState(f, air ? S.AIR : S.IDLE);
      break;
    case S.IDLE:
    case S.WALK:
    case S.CROUCH:
    case S.TAUNT:
      if (f.st === S.TAUNT && f.t < 60) { f.vx = approach(f.vx, 0, p.traction); break; }
      if (groundActions(f, inp, p, ctx)) break;
      if (y < -0.6 && Math.abs(x) < 0.7) {
        // platform drop: tap down on a pass-through platform
        if (f.gnd >= 100 && f.nyT <= 3 && y < -0.7) { dropThrough(f); break; }
        if (f.st !== S.CROUCH) setState(f, S.CROUCH);
        f.vx = approach(f.vx, 0, p.traction * 2);
        break;
      }
      if (Math.abs(x) > 0.75 && f.nxT <= 3) { f.face = x > 0 ? 1 : -1; startDash(f, p, ctx); break; }
      if (Math.abs(x) > 0.25) {
        if ((x > 0 ? 1 : -1) !== f.face) { f.face = x > 0 ? 1 : -1; setState(f, S.TURN); break; }
        if (f.st !== S.WALK) setState(f, S.WALK);
        f.vx = approach(f.vx, f.face * p.walk * Math.min(1, (Math.abs(x) - 0.2) / 0.6), 0.02);
      } else {
        if (f.st !== S.IDLE) setState(f, S.IDLE);
        f.vx = approach(f.vx, 0, p.traction * slip(ctx));
      }
      break;
    case S.TURN:
      f.vx = approach(f.vx, 0, p.traction * 2);
      if (groundActions(f, inp, p, ctx)) break;
      if (Math.abs(x) > 0.75 && f.nxT <= 3) { f.face = x > 0 ? 1 : -1; startDash(f, p, ctx); break; }
      if (f.t >= 4) setState(f, S.IDLE);
      break;
    case S.DASH:
      if (groundActions(f, inp, p, ctx)) break;
      if (Math.abs(x) > 0.6 && (x > 0 ? 1 : -1) !== f.face) { f.face = -f.face; startDash(f, p, ctx); break; } // dash-dance
      f.vx = approach(f.vx, f.face * p.run, 0.012);
      if (f.t >= 10) {
        if (Math.abs(x) > 0.5 && (x > 0 ? 1 : -1) === f.face) setState(f, S.RUN);
        else setState(f, S.BRAKE);
      }
      break;
    case S.RUN:
      if (groundActions(f, inp, p, ctx)) break;
      if (y < -0.6 && Math.abs(x) < 0.5) { setState(f, S.CROUCH); break; }
      if (Math.abs(x) > 0.5 && (x > 0 ? 1 : -1) !== f.face) { f.face = -f.face; setState(f, S.TURN); f.vx *= 0.5; break; }
      if (Math.abs(x) < 0.3) { setState(f, S.BRAKE); break; }
      f.vx = approach(f.vx, f.face * p.run * Math.min(1, Math.abs(x) + 0.2), 0.02);
      break;
    case S.BRAKE:
      f.vx = approach(f.vx, 0, p.traction * 1.5 * slip(ctx));
      if (groundActions(f, inp, p, ctx)) break;
      if (f.t >= 6 && Math.abs(f.vx) < 0.02) setState(f, S.IDLE);
      else if (f.t >= 6 && Math.abs(x) > 0.5) setState(f, S.WALK);
      break;
    case S.JUMPSQUAT: {
      f.vx = approach(f.vx, 0, p.traction * 0.5);
      if (f.t + 1 >= p.jumpsquat) {
        const full = has(inp, BTN.JUMP);
        f.gnd = -1;
        f.vy = full ? p.jumpV : p.hopV;
        f.vx = clamp(f.vx * 0.85 + x * p.air * 0.35, -p.air, p.air);
        f.jumps = p.jumps - 1;
        f.floatT = 0;
        setState(f, S.AIR);
        ctx.ev.push({ k: 'jump', v: f.slot, x: f.x, y: f.y, air: false });
      }
      break;
    }
    case S.AIR: {
      if (tryAirJump(f, inp, p, ctx)) break;
      if (airAttack(f, inp, ctx)) break;
      if (take(f, B_SHIELD) && !f.adUsed) { startAirdodge(f, x, y); break; }
      airDrift(f, x, p, 1);
      fastFallCheck(f, y);
      floatGlide(f, inp, p);
      break;
    }
    case S.HELPLESS:
      airDrift(f, x, p, 0.7);
      fastFallCheck(f, y);
      break;
    case S.LAND: {
      const len = f.respawnT > 0 ? f.respawnT : 4;
      f.vx = approach(f.vx, 0, p.traction * slip(ctx));
      if (f.t >= len) { f.respawnT = 0; setState(f, S.IDLE); }
      break;
    }
    case S.SHIELD: {
      f.vx = approach(f.vx, 0, p.traction * 2);
      if (f.shieldStun > 0) { f.shieldStun--; break; }
      f.shield -= 0.15;
      if (f.shield <= 0) { breakShield(f, ctx); break; }
      if (take(f, B_JUMP)) { setState(f, S.JUMPSQUAT); break; }
      if (take(f, B_ATK) || take(f, B_GRAB)) { ctx.startMove(f, MV.grab); break; }
      if (Math.abs(x) > 0.7 && f.nxT <= 3) { startRoll(f, x > 0 ? 1 : -1); break; }
      if (y < -0.7 && f.nyT <= 3) { setState(f, S.SPOTDODGE); break; }
      if (!has(inp, BTN.SHIELD)) setState(f, S.SHIELDDROP);
      break;
    }
    case S.SHIELDDROP:
      f.vx = approach(f.vx, 0, p.traction * 2);
      if (f.t >= 7) setState(f, S.IDLE);
      else if (f.t >= 2 && groundActions(f, inp, p, ctx)) break;
      break;
    case S.SPOTDODGE:
      f.vx = 0;
      if (f.t === 3) f.intang = 15;
      if (f.t >= 28) setState(f, S.IDLE);
      break;
    case S.ROLL: {
      const dir = f.aux[3] || 1;
      if (f.t === 4) f.intang = 12;
      f.vx = f.t >= 4 && f.t < 20 ? dir * (1.6 / 16) * (ROLL_MUL[f.ci] ?? 1) : 0;
      if (f.t >= 30) { f.face = -dir; setState(f, S.IDLE); }
      break;
    }
    case S.AIRDODGE: {
      const dirTotal = f.aux[2];
      if (f.t === 4) f.intang = dirTotal ? 16 : 26;
      if (dirTotal) { f.vx *= 0.9; f.vy *= 0.9; if (f.t >= 26) { setState(f, S.HELPLESS); } }
      else {
        airDrift(f, x, p, 0.5);
        f.vy = Math.max(f.vy - p.g, -p.fall);
        if (f.t >= 34) setState(f, S.AIR);
      }
      break;
    }
    case S.LEDGE: ledgeState(f, inp, p, ctx); break;
    case S.LEDGEUP:
    case S.LEDGEROLL:
    case S.LEDGEATK: ledgeAction(f, p, ctx); break;
    case S.ATTACK: break; // handled by the move runner in combat.ts
    case S.HITSTUN:
      if (f.gnd >= 0) { f.vx = approach(f.vx, 0, p.traction); f.kx = approach(f.kx, 0, p.traction); }
      if (f.hitstun > 0) f.hitstun--;
      if (f.hitstun <= 0) {
        if (f.gnd >= 0) setState(f, S.IDLE);
        else {
          setState(f, S.AIR);
          f.vx += f.kx; f.vy += f.ky; f.kx = f.ky = 0;
        }
      }
      break;
    case S.KNOCKDOWN:
      f.vx = approach(f.vx, 0, p.traction * 2);
      if (f.t >= 26 && (Math.abs(x) > 0.5 || y > 0.5 || f.buf[B_ATK] > 0 || f.buf[B_JUMP] > 0 || f.buf[B_SHIELD] > 0) || f.t >= 120) {
        const roll = Math.abs(x) > 0.5 ? (x > 0 ? 1 : -1) : 0;
        f.aux[3] = roll;
        f.buf[B_ATK] = f.buf[B_JUMP] = f.buf[B_SHIELD] = 0;
        setState(f, S.GETUP);
        f.intang = 22;
      }
      break;
    case S.GETUP: {
      const r = f.aux[3];
      f.vx = r && f.t < 22 ? r * 0.08 : 0;
      if (f.t >= 30) { if (r) f.face = -r; setState(f, S.IDLE); }
      break;
    }
    case S.TECH: {
      const r = f.aux[3];
      f.vx = r && f.t < 18 ? r * 0.085 : 0;
      if (f.t >= 22) setState(f, S.IDLE);
      break;
    }
    case S.SHIELDBREAK:
      if (f.gnd >= 0 && f.t > 5) { setState(f, S.DIZZY); f.vx = 0; }
      else { f.vy = Math.max(f.vy - p.g, -p.fall); }
      break;
    case S.DIZZY:
      f.vx = 0;
      if (f.t >= 240 - Math.min(120, f.mash * 4)) { f.shield = SHIELD_MAX * 0.4; setState(f, S.IDLE); }
      if (inp !== f.prevIn) f.mash++;
      break;
    case S.FROZEN:
    case S.SLEEP:
      if (f.gnd < 0) f.vy = Math.max(f.vy - p.g, -p.fall);
      else f.vx = approach(f.vx, 0, p.traction);
      if (inp !== f.prevIn) f.statusT = Math.max(0, f.statusT - 2);
      if (f.t >= f.hitstun) setState(f, f.gnd >= 0 ? S.IDLE : S.AIR);
      break;
    case S.PARRIED:
      f.vx = approach(f.vx, 0, p.traction * 2);
      if (f.t >= 20) setState(f, f.gnd >= 0 ? S.IDLE : S.AIR);
      break;
    case S.GRAB:
    case S.GRABBED:
    case S.THROW:
      break; // combat.ts
    case S.DEAD:
      if (f.t >= 70) {
        if (f.stocks > 0) {
          setState(f, S.RESPAWN);
          const st = ctx.stage;
          f.x = st.spawns[f.slot % st.spawns.length][0] * 0.5; f.y = 5.5; f.vx = f.vy = f.kx = f.ky = 0;
          f.dmg = 0; f.gnd = -1; f.face = f.x <= 0 ? 1 : -1; f.jumps = p.jumps; f.shield = SHIELD_MAX; f.status = 0; f.ledgeGrabs = 0;
          ctx.ev.push({ k: 'respawn', v: f.slot });
        } else setState(f, S.OUT);
      }
      break;
    case S.RESPAWN:
      f.vx = f.vy = 0; f.inv = 120;
      if ((f.t > 30 && (Math.abs(x) > 0.3 || Math.abs(y) > 0.3 || f.buf.some((b) => b > 0))) || f.t > 240) {
        setState(f, S.AIR); f.jumps = p.jumps - 1; f.uspecUsed = 0; f.sspecUsed = 0; f.adUsed = 0;
      }
      break;
    case S.OUT:
      f.x = 0; f.y = -100;
      break;
  }
  f.prevIn = inp;
}

const ROLL_MUL: Record<number, number> = {};
export function setRollMul(ci: number, m: number) { ROLL_MUL[ci] = m; }

function slip(ctx: Ctx) { return ctx.stage.slippery ? 1 - ctx.stage.slippery : 1; }

function startDash(f: Fighter, p: Phys, ctx: Ctx) {
  setState(f, S.DASH);
  f.vx = f.face * p.dash;
  ctx.ev.push({ k: 'dash', v: f.slot, x: f.x, y: f.y, dir: f.face });
}
function startRoll(f: Fighter, dir: number) {
  setState(f, S.ROLL);
  f.aux[3] = dir;
  f.face = dir;
}
function startAirdodge(f: Fighter, x: number, y: number) {
  setState(f, S.AIRDODGE);
  f.adUsed = 1;
  const m = Math.sqrt(x * x + y * y);
  if (m > 0.35) {
    f.aux[2] = 1;
    f.vx = (x / m) * 0.3; f.vy = (y / m) * 0.3;
  } else { f.aux[2] = 0; }
  f.ff = 0;
}
export function breakShield(f: Fighter, ctx: Ctx) {
  f.shield = 0;
  setState(f, S.SHIELDBREAK);
  f.gnd = -1; f.vy = 0.28; f.vx = 0;
  ctx.ev.push({ k: 'shieldbreak', v: f.slot, x: f.x, y: f.y });
}
function dropThrough(f: Fighter) {
  f.gnd = -1; f.y -= 0.02; f.dropT = 12; f.vy = 0;
  setState(f, S.AIR);
}
export function airDrift(f: Fighter, x: number, p: Phys, mul: number) {
  const target = x * p.air * mul;
  if (Math.abs(x) > 0.2) {
    if ((target > f.vx && x > 0) || (target < f.vx && x < 0)) f.vx = approach(f.vx, target, p.airAcc * mul);
  } else f.vx = approach(f.vx, 0, AIR_FRICTION);
}
function fastFallCheck(f: Fighter, y: number) {
  if (!f.ff && f.vy <= 0 && y < -0.7 && f.nyT <= 4) f.ff = 1;
}
function floatGlide(f: Fighter, inp: number, p: Phys) {
  if (!has(inp, BTN.JUMP) || f.vy > 0) return;
  if (p.float && f.floatT < 120) { f.vy = 0; f.floatT++; f.ff = 0; }
  else if (p.glide && f.floatT < 180) { f.vy = Math.max(f.vy, -0.035); f.ff = 0; f.floatT++; }
}

// ------------------------------------------------------------------ ledges
export function ledgePos(stage: StageGeo, ledge: number): [number, number, number] {
  const s = stage.solids[ledge >> 1], side = ledge & 1; // 0 = left edge, 1 = right edge
  return [side ? s.x1 : s.x0, s.top, side ? 1 : -1];
}
function ledgeState(f: Fighter, inp: number, p: Phys, ctx: Ctx) {
  const [lx, ly, side] = ledgePos(ctx.stage, f.ledge);
  f.x = lx + side * p.w * 0.45; f.y = ly - p.h * 0.72; f.vx = f.vy = 0; f.face = -side;
  const x = stickX(inp), y = stickY(inp);
  const toward = x * -side > 0.5, away = x * side > 0.5;
  if (f.t < 8) return;
  if (take(f, B_JUMP) || y > 0.7 && f.nyT <= 3) {
    leaveLedge(f); f.vy = p.jumpV * 1.02; f.y = ly - p.h * 0.4; f.jumps = p.jumps - 1;
    ctx.ev.push({ k: 'jump', v: f.slot, x: f.x, y: f.y, air: false });
    return;
  }
  if (take(f, B_ATK)) { setState(f, S.LEDGEATK); f.intang = 24; return; }
  if (take(f, B_SHIELD)) { setState(f, S.LEDGEROLL); f.intang = 26; return; }
  if (toward || y > 0.6) { setState(f, S.LEDGEUP); f.intang = 22; return; }
  if (away || y < -0.6 || f.t > LEDGE_HANG_MAX) { leaveLedge(f); f.x += side * 0.15; f.y -= 0.1; f.ledgeCD = 30; return; }
}
function leaveLedge(f: Fighter) {
  f.ledge = -1; f.gnd = -1;
  f.st = S.AIR; f.t = 0;
}
function ledgeAction(f: Fighter, p: Phys, ctx: Ctx) {
  const [lx, ly, side] = ledgePos(ctx.stage, f.ledge >= 0 ? f.ledge : 0);
  const len = f.st === S.LEDGEUP ? 30 : f.st === S.LEDGEROLL ? 40 : 42;
  const inward = -side * (f.st === S.LEDGEROLL ? 1.9 : 0.75);
  const k = Math.min(1, f.t / (len * 0.7));
  const e = k * k * (3 - 2 * k);
  f.x = lx + side * p.w * 0.45 + (inward - side * p.w * 0.45) * e;
  f.y = ly - p.h * 0.72 * (1 - Math.min(1, e * 1.6));
  f.face = -side;
  if (f.t >= len) {
    f.x = lx + inward; f.y = ly; f.gnd = f.ledge >> 1; f.ledge = -1; f.vx = f.vy = 0;
    setState(f, S.IDLE);
  }
}

// ------------------------------------------------------------------ physics + collisions
export function integrate(f: Fighter, ctx: Ctx) {
  if (f.hitlag > 0 || f.st === S.DEAD || f.st === S.OUT || f.st === S.RESPAWN || f.st === S.LEDGE || f.st === S.LEDGEUP || f.st === S.LEDGEROLL || f.st === S.LEDGEATK || f.st === S.GRABBED) return;
  const p = phys(f.ci);
  const st = ctx.stage, m = ctx.m;
  const gmul = st.gravity ?? 1;
  // gravity (not during dodges that freeze it, nor while floating)
  if (f.gnd < 0) {
    const noGrav = (f.st === S.AIRDODGE && f.aux[2] && f.t < 20) || (f.st === S.ATTACK && f.aux[1] > 0);
    if (!noGrav) {
      const maxFall = f.ff ? p.ff : p.fall;
      if (f.ff && f.vy > -p.ff) f.vy = -p.ff;
      // while still carried by a launch, gravity is weaker (vertical KOs stay possible)
      else f.vy = Math.max(f.vy - p.g * gmul * (f.st === S.HITSTUN && (f.kx !== 0 || f.ky !== 0) ? TUNE.launchGrav : 1), -maxFall);
    }
  }
  // launch velocity decays
  if (f.kx !== 0 || f.ky !== 0) {
    const sp = Math.sqrt(f.kx * f.kx + f.ky * f.ky);
    const ns = Math.max(0, sp - TUNE.decay);
    if (ns === 0) { f.kx = f.ky = 0; } else { f.kx *= ns / sp; f.ky *= ns / sp; }
  }
  const px = f.x, py = f.y;
  const dx = f.vx * f.spd + f.kx, dy = f.vy + f.ky;

  if (f.gnd >= 0) {
    // grounded: ride the surface
    const surf = surface(st, f.gnd, m.frame);
    f.x += dx + surf.dx;
    f.y = surf.y;
    // walls: other solids rising above the ground we stand on (e.g. a raised dais)
    for (let i = 0; i < st.solids.length; i++) {
      if (i === f.gnd) continue;
      const s = st.solids[i], hw = p.w * 0.5;
      if (s.top <= f.y + 0.05 || s.bottom >= f.y + p.h) continue;
      if (f.x > s.x0 - hw && f.x < s.x1 + hw) { f.x = px <= (s.x0 + s.x1) / 2 ? s.x0 - hw : s.x1 + hw; f.vx = 0; f.kx = 0; }
    }
    if (f.ky > 0.02 && f.st === S.HITSTUN) { f.gnd = -1; f.y += f.ky; }
    else if (f.x < surf.x0 || f.x > surf.x1) {
      const canFall = f.st <= S.BRAKE || f.st === S.HITSTUN || f.st === S.TURN || f.st === S.KNOCKDOWN || f.st === S.TECH || (f.st === S.ATTACK && f.move === MV.dash) || f.st === S.SHIELDBREAK;
      if (canFall) {
        f.gnd = -1; f.coyote = COYOTE;
        if (f.st !== S.HITSTUN) { f.st = S.AIR; f.t = 0; f.jumps = p.jumps - 1; }
        f.vy = 0;
      } else {
        f.x = clamp(f.x, surf.x0, surf.x1); f.vx = 0; f.kx = 0;
      }
    }
  } else {
    f.x += dx; f.y += dy;
    if (f.coyote > 0) f.coyote--;
    // landing on solids (top)
    let landed = -1, ly = 0;
    for (let i = 0; i < st.solids.length; i++) {
      const s = st.solids[i];
      if (dy <= 0 && py >= s.top - 0.001 && f.y <= s.top && f.x >= s.x0 && f.x <= s.x1) { landed = i; ly = s.top; }
    }
    if (landed < 0 && dy <= 0 && f.dropT === 0) {
      for (let i = 0; i < st.plats.length; i++) {
        const s = platAt(st.plats[i], m.frame);
        const holdDown = f.st !== S.HITSTUN && (f.prevIn & 0xff00) >>> 8 < 127 - 85; // stick y < -0.67
        if (!holdDown && py >= s.y - 0.001 - Math.max(0, s.dy) && f.y <= s.y && f.x >= s.x0 && f.x <= s.x1) { landed = 100 + i; ly = s.y; }
      }
    }
    if (landed >= 0) { f.y = ly; land(f, landed, ctx, py - f.y, dy); }
    else {
      // solid sides & underside
      for (let i = 0; i < st.solids.length; i++) {
        const s = st.solids[i];
        if (f.x > s.x0 - p.w * 0.5 && f.x < s.x1 + p.w * 0.5 && f.y < s.top && f.y + p.h > s.bottom) {
          if (py + p.h <= s.bottom + 0.001 && dy > 0) { f.y = s.bottom - p.h; f.vy = Math.min(0, f.vy); f.ky = -Math.abs(f.ky) * 0.5; continue; }
          const fromLeft = px <= (s.x0 + s.x1) / 2;
          const wx = fromLeft ? s.x0 - p.w * 0.5 : s.x1 + p.w * 0.5;
          if (f.st === S.HITSTUN && Math.abs(f.kx) > 0.12) {
            if (f.techT <= 10) { f.kx = f.ky = 0; f.vx = 0; f.vy = 0.12; f.hitstun = 0; f.st = S.AIR; f.t = 0; f.intang = 14; ctx.ev.push({ k: 'tech', v: f.slot, x: wx, y: f.y }); }
            else { f.kx = -f.kx * 0.55; }
          } else { f.vx = 0; f.kx = 0; }
          f.x = wx;
        }
      }
      ledgeGrabCheck(f, p, ctx);
    }
  }
}

function surface(st: StageGeo, id: number, frame: number) {
  if (id >= 100) return platAt(st.plats[id - 100], frame);
  const s = st.solids[id];
  return { x0: s.x0, x1: s.x1, y: s.top, dx: 0, dy: 0 };
}

function land(f: Fighter, gnd: number, ctx: Ctx, _fallDist: number, dy: number) {
  const p = phys(f.ci);
  f.gnd = gnd; f.vy = 0; f.ky = 0; f.ff = 0; f.jumps = p.jumps; f.adUsed = 0; f.sspecUsed = 0; f.uspecUsed = 0; f.floatT = 0; f.ledgeGrabs = 0;
  const hard = dy < -0.18;
  if (f.st === S.HITSTUN) {
    if (f.techT <= 10) {
      const x = stickX(f.prevIn);
      f.aux[3] = Math.abs(x) > 0.5 ? (x > 0 ? 1 : -1) : 0;
      f.st = S.TECH; f.t = 0; f.intang = 20; f.hitstun = 0; f.kx = 0; f.vx = 0;
      ctx.ev.push({ k: 'tech', v: f.slot, x: f.x, y: f.y });
      return;
    }
    if (f.tumble || f.hitstun > 0 && dy < -0.25) {
      if (dy < -0.3 && Math.abs(f.kx) + Math.abs(dy) > 0.45) { f.gnd = -1; f.vy = -dy * 0.45; f.y += 0.01; ctx.ev.push({ k: 'land', v: f.slot, x: f.x, y: f.y, hard: true }); return; } // ground bounce
      f.st = S.KNOCKDOWN; f.t = 0; f.hitstun = 0; f.kx *= 0.3; f.tumble = 0;
      ctx.ev.push({ k: 'land', v: f.slot, x: f.x, y: f.y, hard: true });
      return;
    }
    f.kx *= 0.5;
    ctx.ev.push({ k: 'land', v: f.slot, x: f.x, y: f.y, hard });
    return; // keep sliding in hitstun on the ground
  }
  ctx.ev.push({ k: 'land', v: f.slot, x: f.x, y: f.y, hard });
  if (f.tumble) { f.tumble = 0; f.st = S.KNOCKDOWN; f.t = 0; return; }
  if (f.st === S.ATTACK) { ctx.startMove(f, -2); return; } // combat decides landing lag
  if (f.st === S.HELPLESS || f.st === S.AIRDODGE) { f.st = S.LAND; f.t = 0; f.respawnT = 10; return; }
  if (f.st === S.SHIELDBREAK || f.st === S.FROZEN || f.st === S.SLEEP) return;
  f.st = S.LAND; f.t = 0; f.respawnT = 0;
  f.vx *= 0.6;
}

function ledgeGrabCheck(f: Fighter, p: Phys, ctx: Ctx) {
  if (f.ledgeCD > 0 || f.vy > 0.02 || f.ky > 0.02) return;
  if (!(f.st === S.AIR || f.st === S.HELPLESS || (f.st === S.ATTACK && f.move === MV.uspec && f.mf > 8))) return;
  if (stickY(f.prevIn) < -0.6) return; // holding down: don't grab
  const st = ctx.stage;
  for (let i = 0; i < st.solids.length; i++) {
    const s = st.solids[i];
    for (let side = 0; side < 2; side++) {
      if (side === 0 ? !s.ledgeL : !s.ledgeR) continue;
      const lx = side ? s.x1 : s.x0, sd = side ? 1 : -1;
      const dx = (f.x - lx) * sd; // >0 = outside the stage
      const handY = f.y + p.h * 0.8;
      if (dx > -0.25 && dx < p.w * 0.5 + 0.55 && handY > s.top - 0.35 && handY < s.top + 0.85) {
        const id = i * 2 + side;
        if (ctx.ledgeTaken(id, f.slot)) continue;
        f.ledge = id; f.st = S.LEDGE; f.t = 0; f.vx = f.vy = f.kx = f.ky = 0; f.ff = 0; f.move = -1;
        f.ledgeGrabs++;
        f.inv = Math.max(0, 34 - (f.ledgeGrabs - 1) * 8);
        f.jumps = phys(f.ci).jumps - 1; f.adUsed = 0; f.uspecUsed = 0; f.sspecUsed = 0;
        ctx.ev.push({ k: 'ledge', v: f.slot, x: lx, y: s.top });
        return;
      }
    }
  }
}
