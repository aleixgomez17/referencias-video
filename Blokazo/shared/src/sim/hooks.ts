// Character passives (F5) and per-frame status effects. Each passive keeps its state in
// fighter.pv[] (8 numbers, reset per stock where the design says so); status marks live in
// fighter.marks[] (frost stacks, ink, poison, slow). Everything is deterministic and hashed.
import { ROSTER } from '../characters/index.ts';
import { MOVE_IDS } from '../characters/types.ts';
import { approach } from './dmath.ts';
import { balAtk, balDef } from './balance.ts';
import { isAir, MV, type Ctx } from './fighter.ts';
import { BTN, has } from './input.ts';
import { phys } from './phys.ts';
import { applyStatus, inZone, MK, PDEFS } from './specials.ts';
import { S, type Fighter, type Match, type Projectile } from './types.ts';

const ID = ROSTER.map((c) => c.id);
const idOf = (f: Fighter) => ID[f.ci];
const DODGES: number[] = [S.SPOTDODGE, S.ROLL, S.AIRDODGE];
const UNARMED = new Set(['fists', 'claws', 'kicks', 'tendrils']);
const MELEE_SPECIALS = new Set([MV.sspec, MV.uspec, MV.dspec]);
const isSmash = (mv: number) => mv === MV.fsmash || mv === MV.usmash || mv === MV.dsmash;
const isSpecial = (mv: number) => mv >= MV.nspec && mv <= MV.dspec;

/** Cadencia's pulse period in frames (120 BPM, 180 BPM while «Cambio de Ritmo» lasts). */
export const beatPeriod = (f: Fighter) => (f.pv[1] > 0 ? 20 : 30);
export const onBeat = (f: Fighter) => { const per = beatPeriod(f), ph = f.pv[3] % per; return ph <= 4 || ph >= per - 4; };

function resetStock(f: Fighter) {
  const id = idOf(f);
  f.marks[MK.FROST] = f.marks[MK.INK] = f.marks[MK.POISON] = f.marks[MK.SLOW] = 0;
  if (id === 'volkan') { f.pv[0] = 0; f.pv[1] = 0; }
  else if (id === 'raiz') f.pv[0] = 0;
  else if (id === 'marejada') f.pv[0] = 3;
  else if (id === 'torque') f.pv[0] = 100;
  else if (id === 'kometa') f.pv[0] = 0;
  else if (id === 'baluarte') { f.pv[0] = 0; f.pv[1] = 0; }
  else if (id === 'cadencia') f.pv[0] = 0;
  else if (id === 'glitch') { f.pv[0] = 0; f.pv[1] = 0; f.pv[3] = 0; }
}

/** Per-frame passives, statuses and zones (runs after the move timelines, before physics). */
export function stepHooks(m: Match, ctx: Ctx, inputs: number[]) {
  for (const f of m.fighters) {
    const inp = inputs[f.slot] ?? 0;
    if (f.pv[7] === 0 || f.st === S.RESPAWN && f.t === 0) { resetStock(f); f.pv[7] = 1; }
    if (f.st === S.DEAD || f.st === S.OUT) { if (f.t === 0) resetStock(f); continue; }
    const p = phys(f.ci);
    let spd = 1;
    // ---- statuses
    if (f.marks[MK.POISON] > 0) { f.marks[MK.POISON]--; if (f.marks[MK.POISON] % 30 === 0) { f.dmg = Math.min(999.9, f.dmg + 1); f.taken += 1; } }
    if (f.marks[MK.INK] > 0) { f.marks[MK.INK]--; spd *= 0.85; }
    if (f.marks[MK.SLOW] > 0) { f.marks[MK.SLOW]--; spd *= 0.6; }
    // ---- zones
    if (isAir(f) && inZone(m, f.x, f.y + p.h * 0.5, 'grav') && f.hitlag === 0) f.vy += p.g * 0.55;
    if (inZone(m, f.x, f.y + p.h * 0.5, 'shade', f.slot)) f.invis = Math.max(f.invis, 2);
    // ---- passives
    switch (idOf(f)) {
      case 'volkan':
        if (f.pv[1] > 0) { f.pv[1]--; spd *= 0.75; if (f.pv[1] % 60 === 0) { f.dmg += 1; f.taken += 1; } if (f.pv[1] === 0) f.pv[0] = 0; }
        break;
      case 'kometa': {
        if (f.st === S.RUN || f.st === S.DASH) f.pv[0] = Math.min(180, f.pv[0] + 1);
        else if (f.st === S.SHIELD || f.st === S.HITSTUN) f.pv[0] = 0;
        else if (f.st === S.IDLE || f.st === S.CROUCH || f.st === S.WALK) f.pv[0] = Math.max(0, f.pv[0] - 1);
        spd *= 1 + 0.06 * Math.floor(f.pv[0] / 60);
        break;
      }
      case 'raiz': spd *= 1 + 0.05 * f.pv[0]; break;
      case 'abisal': if (DODGES.includes(f.st) && f.t === 0) f.intang = Math.max(f.intang, 4); break;
      case 'azogue': if (f.st === S.HITSTUN) f.techT = 0; break; // liquid body: always rebounds off floors/walls
      case 'cadencia': f.pv[3]++; if (f.pv[1] > 0) f.pv[1]--; break;
      case 'glitch':
        if (!f.pv[1]) { f.pv[0]++; if (f.pv[0] >= 600) { f.pv[0] = 0; f.pv[1] = 1; ctx.ev.push({ k: 'fx', v: f.slot, name: 'glitch-ready', x: f.x, y: f.y }); } }
        break;
      case 'prisma':
        if (DODGES.includes(f.pv[0]) && !DODGES.includes(f.st)) { f.invis = 45; f.pv[1] = 1; ctx.ev.push({ k: 'fx', v: f.slot, name: 'vanish', x: f.x, y: f.y + p.h * 0.5 }); }
        if (f.invis === 0) f.pv[1] = 0;
        f.pv[0] = f.st;
        break;
      case 'scarabeo': if (f.st !== S.SHIELD && f.shield < 50 && f.st !== S.SHIELDBREAK) f.shield = Math.min(50, f.shield + 0.08); break;
      case 'torque': {
        if (f.gnd >= 0) f.pv[0] = Math.min(100, f.pv[0] + 20 / 60);
        else if (f.st === S.AIR && f.jumps <= 0 && has(inp, BTN.JUMP) && f.pv[0] > 0 && f.hitlag === 0) {
          f.vy = approach(f.vy, 0.11, 0.02); f.ff = 0; f.pv[0] = Math.max(0, f.pv[0] - 25 / 60);
        }
        break;
      }
      case 'umbra':
        if (f.st === S.IDLE || f.st === S.CROUCH) { f.pv[0]++; if (f.pv[0] >= 60) f.invis = Math.max(f.invis, 2); } else f.pv[0] = 0;
        break;
    }
    f.spd = spd;
  }
}

/** A move starts (Cadencia marks moves started on the beat). */
export function onMoveStart(f: Fighter) {
  if (idOf(f) === 'cadencia') f.pv[2] = onBeat(f) ? 1 : 0;
}

/** Damage multiplier of a hit from attacker `a` (null for stage hazards) on victim `v`. */
export function dmgMul(m: Match, a: Fighter | null, v: Fighter, move: number, proj: boolean): number {
  let mul = 1;
  if (a) {
    switch (idOf(a)) {
      case 'volkan':
        if (move === MV.dspec) mul *= (8 + a.pv[0] * 0.14) / 8;
        else mul *= 1 + Math.floor(a.pv[0] / 10) * 0.03;
        break;
      case 'kometa': mul *= 1 + 0.05 * Math.floor(a.pv[0] / 60); break;
      case 'cadencia':
        if (!proj && a.pv[2]) mul *= 1.15;
        if (isSpecial(move) && a.pv[0] >= 4) mul *= 1.6;
        break;
      case 'umbra': if (!proj && backHit(a, v)) mul *= 1.25; break;
      case 'prisma': if (a.pv[1] && a.invis > 0) mul *= 1.2; break;
      case 'sepia': if (v.marks[MK.INK] > 0) mul *= 1.1; break;
      case 'baluarte': if (a.pv[1]) mul *= 1.1; break;
    }
  }
  void m;
  if (a && move >= 0) mul *= balAtk(idOf(a)); // items and hazards stay neutral
  return mul;
}
const backHit = (a: Fighter, v: Fighter) => v.face === (v.x >= a.x ? 1 : -1);

/** Knockback multiplier. */
export function kbMul(a: Fighter | null, v: Fighter, proj: boolean): number {
  let mul = 1;
  if (idOf(v) === 'azogue') mul *= 0.88;
  if (a && idOf(a) === 'umbra' && !proj && backHit(a, v)) mul *= 1.25;
  return mul * balDef(idOf(v));
}

/** Glitch's «frame perdido»: the next hit passes through. */
export function negateHit(v: Fighter, ctx: Ctx): boolean {
  if (idOf(v) === 'glitch' && v.pv[1]) {
    v.pv[1] = 0; v.pv[0] = 0; v.intang = Math.max(v.intang, 8);
    ctx.ev.push({ k: 'fx', v: v.slot, name: 'glitch', x: v.x, y: v.y + phys(v.ci).h * 0.5 });
    return true;
  }
  return false;
}

/** Whether a super-armoured victim keeps its armour against this hit. */
export function armorHolds(v: Fighter, dmg: number, kb: number): boolean {
  if (idOf(v) === 'marejada' && isSmash(v.move)) {
    if (dmg > 12 || v.pv[0] <= 0) return false;
    v.pv[0]--; return true;
  }
  return kb < 120;
}

/** After a confirmed hit (not shielded). */
export function afterHit(m: Match, ctx: Ctx, a: Fighter | null, v: Fighter, move: number, dmg: number, proj: boolean) {
  if (v.st === S.HITSTUN || v.st === S.FROZEN) {
    if (idOf(v) === 'kometa') v.pv[0] = 0;
    if (idOf(v) === 'baluarte') v.pv[0] = 0;
  }
  if (!a) return;
  const id = idOf(a);
  const melee = !proj && move >= 0;
  switch (id) {
    case 'volkan':
      if (move === MV.dspec) { a.pv[0] = 0; break; }
      if (a.pv[1] === 0) { a.pv[0] = Math.min(100, a.pv[0] + 10); if (a.pv[0] >= 100) { a.pv[1] = 180; ctx.ev.push({ k: 'fx', v: a.slot, name: 'overheat', x: a.x, y: a.y }); } }
      break;
    case 'escarcha':
      if (melee && move !== MV.super) {
        v.marks[MK.FROST]++;
        if (v.marks[MK.FROST] >= 3) { v.marks[MK.FROST] = 0; applyStatus(v, 'freeze', 20 + v.hitstun * 0.5); ctx.ev.push({ k: 'fx', v: v.slot, name: 'freeze', x: v.x, y: v.y }); }
      }
      break;
    case 'torque': if (melee) a.pv[0] = Math.min(100, a.pv[0] + 8); break;
    case 'cadencia':
      if (melee && a.pv[2]) { a.pv[0] = Math.min(4, a.pv[0] + 1); a.pv[2] = 0; ctx.ev.push({ k: 'fx', v: a.slot, name: 'note', x: a.x, y: a.y }); }
      if (isSpecial(move) && a.pv[0] >= 4) a.pv[0] = 0;
      break;
    case 'baluarte': {
      const rolling = move === MV.sspec || move === MV.dash;
      if (rolling) { a.pv[0]++; if (a.pv[0] >= 3) { a.pv[1] = 1; a.pv[0] = 0; } }
      else if (a.pv[1]) a.pv[1] = 0;
      break;
    }
    case 'prisma': if (a.invis > 0) { a.invis = 0; a.pv[1] = 0; } break;
    case 'espinal': if (melee && 2 * a.dmg < v.dmg && v.st === S.HITSTUN) v.hitstun += 1; break;
  }
  // thorns: unarmed melee on Espinal hurts the attacker
  if (idOf(v) === 'espinal' && melee && UNARMED.has(ROSTER[a.ci].body.weapon)) { a.dmg = Math.min(999.9, a.dmg + 1.5); a.taken += 1.5; }
  void m; void MELEE_SPECIALS;
}

/** Raíz: a successful counter makes the bonsai bloom. */
export function onCounter(f: Fighter) { if (idOf(f) === 'raiz') f.pv[0] = Math.min(3, f.pv[0] + 1); }
/** Espinal: grabbing him pricks. */
export function onGrabbed(a: Fighter, v: Fighter) { if (idOf(v) === 'espinal') { a.dmg = Math.min(999.9, a.dmg + 1.5); a.taken += 1.5; } }
export const parryWindow = (f: Fighter) => (idOf(f) === 'scarabeo' ? 8 : 5);
export function onParry(f: Fighter) { if (idOf(f) === 'scarabeo') f.meter = Math.min(100, f.meter + 10); }
export const landLagMul = (f: Fighter) => (idOf(f) === 'truena' ? 0.75 : 1);

/** Baluarte's scales stop frontal projectiles while he rolls; moves tagged armor-projectile too. */
export function blocksProjectile(v: Fighter, pr: Projectile): boolean {
  if (PDEFS[pr.kind].solid) return false;
  const front = (pr.x - v.x) * v.face >= -0.2;
  if (!front) return false;
  if (idOf(v) === 'baluarte' && (v.st === S.ROLL || (v.st === S.ATTACK && (v.move === MV.sspec || v.move === MV.dash)))) return true;
  if (v.st === S.ATTACK && v.move >= 0 && ROSTER[v.ci].moves[MOVE_IDS[v.move]].tags?.includes('armor-projectile')) return true;
  return false;
}
