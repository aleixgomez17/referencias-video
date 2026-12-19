// Special-move behaviours (F5). Data-driven: every character's specials map to a behaviour
// (shoot, trap, dash, teleport, counter, reflect, recovery mode, tether, utility…) and every
// projectile to a ProjDef (motion, lifetime, bounces, homing, boomerang, orbit, walls, zones,
// turrets, statuses, explosions). The visuals live in the client and key off `vis`.
import { ROSTER } from '../characters/index.ts';
import { MOVE_IDS, type MoveId } from '../characters/types.ts';
import { approach, clamp, datan2, dcos, dsin, rngNext } from './dmath.ts';
import { isAir, MV, type Ctx } from './fighter.ts';
import { BTN, has, stickX, stickY } from './input.ts';
import { phys } from './phys.ts';
import { platAt } from './stage.ts';
import { S, type Fighter, type Match, type Projectile } from './types.ts';

// ------------------------------------------------------------------ statuses
export type Status = 'freeze' | 'sleep' | 'stun' | 'blind' | 'trip' | 'poison' | 'slow' | 'ink';
export const STATUS_CODE: Record<Status, number> = { freeze: 1, sleep: 2, stun: 3, blind: 4, trip: 5, poison: 6, slow: 7, ink: 8 };
/** fighter.marks indices */
export const MK = { FROST: 0, INK: 1, POISON: 2, SLOW: 3 } as const;

export function applyStatus(v: Fighter, s: Status, t: number) {
  if (v.st === S.DEAD || v.st === S.OUT || v.st === S.RESPAWN) return;
  switch (s) {
    case 'freeze': case 'stun': case 'blind':
      v.st = S.FROZEN; v.t = 0; v.hitstun = t; v.status = STATUS_CODE[s]; v.statusT = t; v.move = -1;
      v.kx *= 0.3; v.ky *= 0.3; break;
    case 'sleep':
      v.st = S.SLEEP; v.t = 0; v.hitstun = t; v.status = STATUS_CODE.sleep; v.statusT = t; v.move = -1;
      v.kx *= 0.3; v.ky *= 0.3; break;
    case 'trip':
      if (v.gnd >= 0) { v.st = S.KNOCKDOWN; v.t = 0; v.move = -1; v.kx = v.ky = 0; v.hitstun = 0; }
      break;
    case 'poison': v.marks[MK.POISON] = Math.max(v.marks[MK.POISON], t); break;
    case 'slow': v.marks[MK.SLOW] = Math.max(v.marks[MK.SLOW], t); break;
    case 'ink': v.marks[MK.INK] = Math.max(v.marks[MK.INK], t); break;
  }
}

// ------------------------------------------------------------------ projectile definitions
export interface ProjDef {
  name: string;
  /** client visual: orb, bolt, star, shard, wave, card, bomb, potion, lantern, scale, beam, boomerang, spines, plasma, cannon, seed, bush, drum, cloud, raincloud, puddle, spikes, hooktrap, wall, automaton, clone, turret, rivet, zone, shade, explosion, moth, hair */
  vis: string;
  vx: number; vy?: number; g?: number; drag?: number;
  life: number; r: number;
  /** contacts before vanishing (default 1); pierce = never vanishes on contact */
  hits?: number; pierce?: boolean;
  /** frames before the same victim can be hit again (lingering hazards) */
  tick?: number;
  bounce?: number;
  home?: number;
  /** boomerang: frames before it turns back to the owner */
  ret?: number;
  orbit?: boolean;
  /** walks along the floor */
  ground?: boolean;
  /** falls and stays where it lands (puddles, traps) */
  settle?: boolean;
  /** explodes when an enemy attack touches it */
  fragile?: boolean;
  /** detonates when an enemy comes within this radius */
  prox?: number;
  /** explosion radius / damage when it dies by contact, proximity or at the end of its life */
  boom?: number; boomDmg?: number; boomOnEnd?: boolean;
  status?: Status; statusT?: number;
  /** 1 = blocks enemy projectiles, 2 = reflects them */
  wall?: 1 | 2;
  zone?: 'grav' | 'shade' | 'rain' | 'poison' | 'ink';
  /** turrets / drums: periodically fire another def */
  shoot?: { def: string; every: number; both?: boolean };
  dmg?: number; angle?: number; bkb?: number; kbg?: number;
  /** max simultaneous of this def per owner (oldest removed) */
  max?: number;
  /** cannot be reflected / blocked (zones, traps) */
  solid?: boolean;
  /** spawn offset (body heights) */
  oy?: number; ox?: number;
}

export type Beh =
  | { k: 'shoot'; p: string; n?: number; fan?: number; vys?: number[]; at?: number[] }
  | { k: 'dash'; v: number; intang?: boolean; through?: boolean; bounce?: boolean; air?: number }
  | { k: 'teleport'; dist: number; behind?: boolean; twice?: boolean; dir?: boolean }
  | { k: 'counter'; mul: number; status?: Status; statusT?: number }
  | { k: 'reflect'; mul: number; r: number; boost?: boolean }
  | { k: 'rec'; mode: 'burst' | 'dir8' | 'float' | 'pulses' | 'fly' | 'glide' | 'spring'; v?: number }
  | { k: 'tether'; range: number }
  | { k: 'util'; fn: 'tempo' | 'checkpoint' | 'distill' | 'cloud' }
  | { k: 'heat' }
  | { k: 'orbitShot' }
  | { k: 'potion' };

const P: Record<string, ProjDef> = {};
const def = (id: string, d: ProjDef) => { P[id] = d; };

// generic
def('explosion', { name: 'Explosión', vis: 'explosion', vx: 0, life: 7, r: 1.2, pierce: true, solid: true });

// Volkan
def('volkan.slag', { name: 'Bola de escoria', vis: 'bomb', vx: 0.13, vy: 0.17, g: 0.011, life: 70, r: 0.32, boom: 0.9, boomDmg: 4 });
// Abisal
def('abisal.lantern', { name: 'Farol guía', vis: 'lantern', vx: 0.09, vy: 0.01, drag: 0.03, life: 180, r: 0.34, prox: 1.3, boom: 1.5, boomDmg: 9, boomOnEnd: true, max: 1 });
def('abisal.ink', { name: 'Nube de tinta', vis: 'shade', vx: 0, life: 120, r: 2.2, pierce: true, zone: 'shade', solid: true, max: 1, oy: 0.5 });
// Azogue
def('azogue.drop', { name: 'Gota de mercurio', vis: 'orb', vx: 0.22, vy: 0.1, g: 0.012, life: 70, r: 0.22, bounce: 3 });
def('azogue.mirror', { name: 'Muro espejo', vis: 'wall', vx: 0, life: 180, r: 0.9, pierce: true, wall: 2, solid: true, max: 1, ox: 0.8, oy: 0.5, dmg: 0 });
// Baluarte
def('baluarte.scale', { name: 'Escama', vis: 'scale', vx: 0.24, life: 60, r: 0.3 });
def('baluarte.spikes', { name: 'Púas', vis: 'spikes', vx: 0, life: 240, r: 0.55, settle: true, g: 0.02, max: 2, ox: 0.7, oy: 0.05, solid: true });
// Cadencia
def('cadencia.wave', { name: 'Onda sónica', vis: 'wave', vx: 0.26, life: 40, r: 0.55, pierce: true });
def('cadencia.drum', { name: 'Tambor de guerra', vis: 'drum', vx: 0, life: 240, r: 0.5, settle: true, g: 0.02, max: 1, ox: 0.8, shoot: { def: 'cadencia.pulse', every: 60, both: true }, solid: true, dmg: 0 });
def('cadencia.pulse', { name: 'Pulso', vis: 'wave', vx: 0.2, life: 30, r: 0.4, pierce: true, dmg: 3, angle: 50, bkb: 30, kbg: 30, oy: 0.4 });
// Escarcha
def('escarcha.crescent', { name: 'Media luna helada', vis: 'shard', vx: 0.28, life: 45, r: 0.36, pierce: true });
// Espinal
def('espinal.spine', { name: 'Espina', vis: 'spines', vx: 0.3, life: 18, r: 0.16 });
// Glitch
def('glitch.zip', { name: 'Bola de Pelo.zip', vis: 'hair', vx: 0.18, life: 50, r: 0.3, boom: 1.1, boomDmg: 4 });
// Kometa
def('kometa.star', { name: 'Polvo estelar', vis: 'star', vx: 0.3, vy: 0.05, g: 0.01, life: 60, r: 0.25, bounce: 1 });
// Lumina
def('lumina.orb', { name: 'Orbe lunar', vis: 'orb', vx: 0.16, life: 70, r: 0.3, home: 0.003 });
def('lumina.moth', { name: 'Polilla guía', vis: 'moth', vx: 0.14, life: 120, r: 0.3, home: 0.008 });
def('lumina.lantern', { name: 'Farol trampa', vis: 'lantern', vx: 0, life: 300, r: 0.35, settle: true, g: 0.02, prox: 1.6, status: 'blind', statusT: 40, max: 1, ox: 0.6, boom: 1.6, boomDmg: 6 });
// Marejada
def('marejada.ball', { name: 'Bala de cañón', vis: 'cannon', vx: 0.15, vy: 0.02, g: 0.002, life: 60, r: 0.42 });
def('marejada.wave', { name: 'Marea alta', vis: 'wave', vx: 0.17, life: 30, r: 0.7, pierce: true, ground: true, oy: 0.3 });
// Morilla
def('morilla.potion', { name: 'Poción', vis: 'potion', vx: 0.15, vy: 0.17, g: 0.012, life: 40, r: 0.26, boom: 1.2, boomDmg: 3, boomOnEnd: true });
def('morilla.cloud', { name: 'Nube venenosa', vis: 'cloud', vx: 0.05, drag: 0.02, life: 180, r: 1.3, pierce: true, tick: 20, zone: 'poison', status: 'poison', statusT: 180, max: 1, solid: true, oy: 0.5, dmg: 1, angle: 80, bkb: 0, kbg: 0 });
// Nébulo
def('nebulo.star', { name: 'Estrella enana', vis: 'star', vx: 0.1, life: 90, r: 0.3, orbit: true, tick: 30 });
def('nebulo.shot', { name: 'Estrella lanzada', vis: 'star', vx: 0.32, life: 30, r: 0.3 });
def('nebulo.field', { name: 'Campo gravitatorio', vis: 'zone', vx: 0, life: 240, r: 2.6, pierce: true, zone: 'grav', solid: true, max: 1, oy: 0.5, dmg: 0 });
// Prisma
def('prisma.card', { name: 'Carta mágica', vis: 'card', vx: 0.3, life: 40, r: 0.2 });
def('prisma.clone', { name: 'Doble ilusión', vis: 'clone', vx: 0.05, life: 120, r: 0.6, ground: true, fragile: true, prox: 0.9, boom: 1.6, boomDmg: 8, boomOnEnd: true, max: 1, oy: 0.5 });
// Raíz
def('raiz.seed', { name: 'Semilla errante', vis: 'seed', vx: 0.12, vy: 0.14, g: 0.012, life: 200, r: 0.28, settle: true, wall: 1 });
def('raiz.staff', { name: 'Bastón bumerán', vis: 'boomerang', vx: 0.28, life: 80, r: 0.36, ret: 26, pierce: true, tick: 20 });
// Scarabeo
def('scarabeo.ray', { name: 'Rayo de Ra', vis: 'beam', vx: 0.55, life: 20, r: 0.28, pierce: true });
def('scarabeo.spear', { name: 'Lanza arrojadiza', vis: 'boomerang', vx: 0.34, life: 80, r: 0.32, ret: 24 });
// Sepia
def('sepia.vial', { name: 'Vial de veneno', vis: 'potion', vx: 0.14, vy: 0.15, g: 0.012, life: 60, r: 0.24, boom: 0.9, boomDmg: 4, status: 'poison', statusT: 120 });
def('sepia.puddle', { name: 'Charco de tinta', vis: 'puddle', vx: 0, life: 480, r: 0.75, settle: true, g: 0.03, pierce: true, tick: 30, zone: 'ink', status: 'ink', statusT: 180, max: 3, solid: true, dmg: 0 });
def('sepia.spray', { name: 'Tinta', vis: 'cloud', vx: 0.2, drag: 0.012, life: 18, r: 0.5, pierce: true, status: 'ink', statusT: 180 });
def('sepia.hook', { name: 'Trampa de garfio', vis: 'hooktrap', vx: 0, life: 180, r: 0.5, settle: true, g: 0.03, max: 1, ox: 0.6, solid: true });
// Torque
def('torque.mortar', { name: 'Granada de latón', vis: 'bomb', vx: 0.14, vy: 0.16, g: 0.01, life: 60, r: 0.28, bounce: 2, boom: 1.3, boomDmg: 7, boomOnEnd: true });
def('torque.automaton', { name: 'Autómata', vis: 'automaton', vx: 0.06, life: 240, r: 0.45, ground: true, prox: 0.9, boom: 1.6, boomDmg: 11, boomOnEnd: true, fragile: true, max: 1, oy: 0.4 });
def('torque.turret', { name: 'Torreta', vis: 'turret', vx: 0, life: 300, r: 0.45, settle: true, g: 0.03, fragile: true, max: 1, ox: 0.7, shoot: { def: 'torque.rivet', every: 40 }, dmg: 0, solid: true });
def('torque.rivet', { name: 'Remache', vis: 'rivet', vx: 0.32, life: 40, r: 0.14, oy: 0.35 });
// Truena
def('truena.plasma', { name: 'Bola de plasma', vis: 'plasma', vx: 0.12, life: 80, r: 0.34, home: 0.004 });
def('truena.cloud', { name: 'Nube de lluvia', vis: 'raincloud', vx: 0, life: 240, r: 1.4, pierce: true, tick: 15, zone: 'rain', max: 1, solid: true, oy: 1.9, dmg: 2, angle: 80, bkb: 20, kbg: 20 });
// Umbra
def('umbra.shard', { name: 'Esquirla de amatista', vis: 'shard', vx: 0.3, life: 40, r: 0.24, boom: 0.8, boomDmg: 4 });
def('umbra.eclipse', { name: 'Eclipse', vis: 'shade', vx: 0, life: 240, r: 2.4, pierce: true, zone: 'shade', solid: true, max: 1, oy: 0.5, dmg: 0 });

export const PDEFS: ProjDef[] = [];
const PIDX: Record<string, number> = {};
for (const [k, d] of Object.entries(P)) { PIDX[k] = PDEFS.length; PDEFS.push(d); }
export const pdefIndex = (id: string) => PIDX[id];

// ------------------------------------------------------------------ behaviours per character
type Kit = Partial<Record<MoveId, Beh>>;
const KITS: Record<string, Kit> = {
  volkan: { nspec: { k: 'shoot', p: 'volkan.slag', n: 3, vys: [0.13, 0.18, 0.23] }, sspec: { k: 'dash', v: 0.2 }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'heat' } },
  abisal: { nspec: { k: 'shoot', p: 'abisal.lantern' }, sspec: { k: 'dash', v: 0.3, intang: true, through: true }, uspec: { k: 'rec', mode: 'pulses' }, dspec: { k: 'util', fn: 'cloud' } },
  azogue: { nspec: { k: 'shoot', p: 'azogue.drop', n: 3, at: [0, 8, 16] }, sspec: { k: 'dash', v: 0.26, bounce: true }, uspec: { k: 'rec', mode: 'spring' }, dspec: { k: 'shoot', p: 'azogue.mirror' } },
  baluarte: { nspec: { k: 'shoot', p: 'baluarte.scale' }, sspec: { k: 'dash', v: 0.24 }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'shoot', p: 'baluarte.spikes' } },
  cadencia: { nspec: { k: 'shoot', p: 'cadencia.wave' }, sspec: { k: 'shoot', p: 'cadencia.drum' }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'util', fn: 'tempo' } },
  escarcha: { nspec: { k: 'shoot', p: 'escarcha.crescent' }, sspec: { k: 'dash', v: 0.55, intang: false }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'counter', mul: 1.3, status: 'freeze', statusT: 30 } },
  espinal: { nspec: { k: 'shoot', p: 'espinal.spine', n: 5, fan: 18 }, sspec: { k: 'dash', v: 0.2 }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'counter', mul: 1.3 } },
  glitch: { nspec: { k: 'shoot', p: 'glitch.zip' }, sspec: { k: 'teleport', dist: 6, dir: true }, uspec: { k: 'teleport', dist: 3.6, twice: true, dir: true }, dspec: { k: 'util', fn: 'checkpoint' } },
  kometa: { nspec: { k: 'shoot', p: 'kometa.star' }, sspec: { k: 'dash', v: 0.42 }, uspec: { k: 'rec', mode: 'dir8' }, dspec: { k: 'reflect', mul: 1.2, r: 0.75, boost: true } },
  lumina: { nspec: { k: 'shoot', p: 'lumina.orb' }, sspec: { k: 'shoot', p: 'lumina.moth' }, uspec: { k: 'rec', mode: 'glide' }, dspec: { k: 'shoot', p: 'lumina.lantern' } },
  marejada: { nspec: { k: 'shoot', p: 'marejada.ball' }, sspec: { k: 'tether', range: 3.4 }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'shoot', p: 'marejada.wave' } },
  morilla: { nspec: { k: 'potion' }, sspec: { k: 'shoot', p: 'morilla.cloud' }, uspec: { k: 'rec', mode: 'spring' }, dspec: { k: 'util', fn: 'distill' } },
  nebulo: { nspec: { k: 'shoot', p: 'nebulo.star' }, sspec: { k: 'orbitShot' }, uspec: { k: 'rec', mode: 'float' }, dspec: { k: 'shoot', p: 'nebulo.field' } },
  prisma: { nspec: { k: 'shoot', p: 'prisma.card', n: 3, fan: 12 }, sspec: { k: 'shoot', p: 'prisma.clone' }, uspec: { k: 'teleport', dist: 5, dir: true }, dspec: { k: 'reflect', mul: 1.5, r: 0.75 } },
  raiz: { nspec: { k: 'shoot', p: 'raiz.seed' }, sspec: { k: 'shoot', p: 'raiz.staff' }, uspec: { k: 'rec', mode: 'float', v: 0.11 }, dspec: { k: 'counter', mul: 1.5 } },
  scarabeo: { nspec: { k: 'shoot', p: 'scarabeo.ray' }, sspec: { k: 'shoot', p: 'scarabeo.spear' }, uspec: { k: 'rec', mode: 'fly' }, dspec: { k: 'counter', mul: 1.3 } },
  sepia: { nspec: { k: 'shoot', p: 'sepia.vial' }, sspec: { k: 'shoot', p: 'sepia.spray' }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'shoot', p: 'sepia.hook' } },
  torque: { nspec: { k: 'shoot', p: 'torque.mortar' }, sspec: { k: 'shoot', p: 'torque.automaton' }, uspec: { k: 'rec', mode: 'fly' }, dspec: { k: 'shoot', p: 'torque.turret' } },
  truena: { nspec: { k: 'shoot', p: 'truena.plasma' }, sspec: { k: 'dash', v: 0.6, intang: true }, uspec: { k: 'rec', mode: 'burst' }, dspec: { k: 'shoot', p: 'truena.cloud' } },
  umbra: { nspec: { k: 'shoot', p: 'umbra.shard' }, sspec: { k: 'teleport', dist: 8, behind: true }, uspec: { k: 'teleport', dist: 3.4, dir: true }, dspec: { k: 'shoot', p: 'umbra.eclipse' } },
};
/** Melee moves that leave a status or a trap behind. */
const MELEE: Record<string, Partial<Record<MoveId, { status?: Status; t?: number; trap?: string }>>> = {
  abisal: { jab3: { status: 'stun', t: 16 } },
  morilla: { dtilt: { status: 'trip' }, dsmash: { status: 'sleep', t: 50 } },
  sepia: { dtilt: { trap: 'sepia.puddle' } },
};

const BEH: (Beh | undefined)[][] = ROSTER.map((c) => MOVE_IDS.map((id) => KITS[c.id]?.[id]));
const MEL = ROSTER.map((c) => MOVE_IDS.map((id) => MELEE[c.id]?.[id]));
export function behOf(f: Fighter, move: number): Beh | undefined { return move >= 0 ? BEH[f.ci][move] : undefined; }
export function meleeExtra(ci: number, move: number) { return move >= 0 ? MEL[ci][move] : undefined; }
/**
 * Frames the fighter stays in the active part of a move. For summons (projectiles, traps, zones,
 * utilities) the data's `active` is the lifetime of what is summoned, not of the pose.
 */
export function poseActive(ci: number, move: number): number {
  const d = ROSTER[ci].moves[MOVE_IDS[move]];
  const b = BEH[ci][move];
  if (b && (b.k === 'shoot' || b.k === 'potion' || b.k === 'util' || b.k === 'orbitShot')) return Math.min(d.active, b.k === 'shoot' && b.at ? Math.max(...b.at) + 6 : 8);
  return d.active;
}

// ------------------------------------------------------------------ runtime
export const PF = { REFLECTED: 1, RETURN: 2, ORBIT: 4, SETTLED: 8, GROUNDED: 16 } as const;
const EXPLOSION = PIDX['explosion'];
const alive = (f: Fighter) => f.st !== S.DEAD && f.st !== S.OUT && f.st !== S.RESPAWN;
const foeOf = (m: Match, a: number, f: Fighter) => f.slot !== a && alive(f) && !(m.rules.teams && m.fighters[a] && m.fighters[a].team === f.team);
const center = (f: Fighter) => f.y + phys(f.ci).h * 0.5;

export function nearestFoe(m: Match, f: Fighter, maxD = 1e9, x = f.x, y = center(f)): Fighter | null {
  let best: Fighter | null = null, bd = maxD * maxD;
  for (const o of m.fighters) {
    if (!foeOf(m, f.slot, o)) continue;
    const dx = o.x - x, dy = center(o) - y, dd = dx * dx + dy * dy;
    if (dd < bd) { bd = dd; best = o; }
  }
  return best;
}

export interface SpawnOpts { x?: number; y?: number; vx?: number; vy?: number; dmg?: number; b?: number; r?: number; angle?: number; bkb?: number; kbg?: number }
export function spawnProj(m: Match, ctx: Ctx, f: Fighter, id: string, move: number, o: SpawnOpts = {}): Projectile {
  const k = PIDX[id], d = PDEFS[k], p = phys(f.ci);
  const md = move >= 0 ? ROSTER[f.ci].moves[MOVE_IDS[move]] : null;
  if (d.max) {
    const mine = m.projectiles.filter((q) => q.owner === f.slot && q.kind === k && q.life > 0);
    for (let i = 0; i <= mine.length - d.max; i++) mine[i].life = 0;
  }
  const pr: Projectile = {
    id: m.nextId++, owner: f.slot, kind: k, move,
    x: o.x ?? f.x + f.face * (d.ox !== undefined ? d.ox * p.h : p.w * 0.9),
    y: o.y ?? f.y + (d.oy ?? 0.58) * p.h,
    vx: o.vx ?? f.face * d.vx, vy: o.vy ?? d.vy ?? 0, g: d.g ?? (d.ground || d.settle ? 0.02 : 0), r: o.r ?? d.r,
    life: d.life, dmg: o.dmg ?? d.dmg ?? md?.dmg ?? 5, angle: o.angle ?? d.angle ?? md?.angle ?? 45, bkb: o.bkb ?? d.bkb ?? md?.bkb ?? 40, kbg: o.kbg ?? d.kbg ?? md?.kbg ?? 50,
    hits: d.pierce ? 999 : d.hits ?? 1, hitMask: 0, hitCD: 0, flags: 0, t: 0, a: d.bounce ?? 0, b: o.b ?? 0, face: f.face,
  };
  m.projectiles.push(pr);
  ctx.ev.push({ k: 'proj', v: f.slot, id: pr.id, x: pr.x, y: pr.y, spawn: true });
  return pr;
}

/** Kill a projectile with its explosion (if any). `skip` = victims that must not be hit again. */
export function explode(m: Match, ctx: Ctx, pr: Projectile, skip = 0) {
  const d = PDEFS[pr.kind];
  pr.life = 0;
  if (!d.boom || pr.kind === EXPLOSION) return;
  const o = m.fighters[pr.owner];
  const potion = pr.b;
  let dmg = d.boomDmg ?? 4, r = d.boom, bkb = 40, kbg = 60, angle = 60;
  if (potion === 5) { dmg = 14; r = 1.7; bkb = 60; kbg = 85; angle = 55; } // explosion potion
  const e = spawnProj(m, ctx, o, 'explosion', pr.move, { x: pr.x, y: pr.y, vx: 0, vy: 0, dmg, r, b: potion, angle, bkb, kbg });
  e.hitMask = skip; e.face = pr.face;
  ctx.ev.push({ k: 'fx', v: pr.owner, name: 'boom', x: pr.x, y: pr.y, r });
}
export function potionStatus(b: number): [Status, number] | null {
  return b === 1 ? ['poison', 240] : b === 2 ? ['slow', 300] : b === 3 ? ['sleep', 80] : null;
}

function landOn(ctx: Ctx, m: Match, x: number, py: number, y: number): number | null {
  const st = ctx.stage;
  let best: number | null = null;
  for (const s of st.solids) if (x >= s.x0 && x <= s.x1 && py >= s.top - 0.001 && y <= s.top) best = Math.max(best ?? -1e9, s.top);
  for (const pl of st.plats) { const s = platAt(pl, m.frame); if (x >= s.x0 && x <= s.x1 && py >= s.y - 0.001 && y <= s.y) best = Math.max(best ?? -1e9, s.y); }
  return best;
}
function insideSolid(ctx: Ctx, x: number, y: number) {
  for (const s of ctx.stage.solids) if (x > s.x0 && x < s.x1 && y < s.top - 0.02 && y > s.bottom) return true;
  return false;
}
function onSurface(ctx: Ctx, m: Match, x: number, y: number) {
  for (const s of ctx.stage.solids) if (x >= s.x0 && x <= s.x1 && Math.abs(y - s.top) < 0.05) return true;
  for (const pl of ctx.stage.plats) { const s = platAt(pl, m.frame); if (x >= s.x0 && x <= s.x1 && Math.abs(y - s.y) < 0.08) return true; }
  return false;
}
export function inZone(m: Match, x: number, y: number, zone: ProjDef['zone'], owner = -1): Projectile | null {
  for (const pr of m.projectiles) {
    if (pr.life <= 0) continue;
    const d = PDEFS[pr.kind];
    if (d.zone !== zone || (owner >= 0 && pr.owner !== owner)) continue;
    const dx = x - pr.x, dy = y - pr.y;
    if (dx * dx + dy * dy <= pr.r * pr.r) return pr;
  }
  return null;
}

export function stepProjectiles(m: Match, ctx: Ctx) {
  const F = m.fighters;
  const n = m.projectiles.length;
  for (let i = 0; i < n; i++) {
    const pr = m.projectiles[i];
    if (pr.life <= 0) continue;
    const d = PDEFS[pr.kind], o = F[pr.owner];
    pr.t++;
    if (d.tick && pr.t % d.tick === 0) pr.hitMask = 0;
    if (!(pr.flags & PF.ORBIT)) pr.life--;
    // ---- orbit (Nébulo): after a short flight the star circles its owner (max 3)
    if (d.orbit && !(pr.flags & PF.ORBIT) && pr.t >= 40 && alive(o)) {
      const count = m.projectiles.filter((q) => q.owner === pr.owner && (q.flags & PF.ORBIT) && q.life > 0).length;
      if (count < 3) { pr.flags |= PF.ORBIT; pr.a = datan2(pr.y - center(o), pr.x - o.x); pr.hitMask = 0; }
    }
    if (pr.flags & PF.ORBIT) {
      if (!alive(o)) { pr.life = 0; continue; }
      pr.a = (pr.a + 4) % 360;
      pr.x = o.x + dcos(pr.a) * 1.5; pr.y = center(o) + dsin(pr.a) * 1.3; pr.vx = pr.vy = 0;
      continue;
    }
    // ---- steering
    if (d.home) {
      const t = nearestFoe(m, o, 14, pr.x, pr.y);
      if (t) {
        const sp = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy) || Math.abs(d.vx);
        pr.vx += Math.sign(t.x - pr.x) * d.home; pr.vy += Math.sign(center(t) - pr.y) * d.home;
        const ns = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy);
        if (ns > sp) { pr.vx *= sp / ns; pr.vy *= sp / ns; }
      }
    }
    if (d.ret) {
      if (pr.t >= d.ret) pr.flags |= PF.RETURN;
      if (pr.flags & PF.RETURN) {
        const dx = o.x - pr.x, dy = center(o) - pr.y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.8 || !alive(o)) { pr.life = 0; continue; }
        const sp = Math.min(0.36, Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy) + 0.012);
        pr.vx = approach(pr.vx, (dx / dist) * sp, 0.03); pr.vy = approach(pr.vy, (dy / dist) * sp, 0.03);
        pr.life = Math.max(pr.life, 2);
      } else { pr.vx *= 0.965; }
    }
    if (d.drag) { pr.vx *= 1 - d.drag; pr.vy *= 1 - d.drag; }
    // ---- gravity (gravity fields slow everything inside)
    const gmul = inZone(m, pr.x, pr.y, 'grav') ? 0.4 : 1;
    if (!(pr.flags & (PF.SETTLED | PF.GROUNDED))) pr.vy -= pr.g * gmul;
    // ---- motion & world
    const py = pr.y;
    if (pr.flags & PF.SETTLED) { /* stationary trap */ }
    else if (pr.flags & PF.GROUNDED) {
      pr.x += pr.vx;
      if (!onSurface(ctx, m, pr.x, pr.y)) { pr.flags &= ~PF.GROUNDED; pr.g = 0.02; }
      if (insideSolid(ctx, pr.x, pr.y + 0.2)) { pr.vx = -pr.vx; pr.face = -pr.face; pr.x += pr.vx * 2; }
    } else {
      pr.x += pr.vx * gmul; pr.y += pr.vy * gmul;
      const top = pr.vy <= 0 ? landOn(ctx, m, pr.x, py, pr.y) : null;
      if (top !== null && (d.settle || d.ground || pr.a > 0 || d.boom)) {
        if (d.settle) { pr.y = top; pr.vx = pr.vy = 0; pr.g = 0; pr.flags |= PF.SETTLED; }
        else if (d.ground) { pr.y = top; pr.vy = 0; pr.flags |= PF.GROUNDED; if (pr.vx === 0) pr.vx = pr.face * 0.06; }
        else if (pr.a > 0) { pr.y = top; pr.vy = Math.abs(pr.vy) * 0.72 + 0.04; pr.a--; }
        else { pr.y = top; explode(m, ctx, pr); continue; }
      } else if (insideSolid(ctx, pr.x, pr.y)) {
        if (d.boom) explode(m, ctx, pr); else pr.life = 0;
        continue;
      }
    }
    // ---- turrets / drums
    if (d.shoot && pr.t % d.shoot.every === 0) {
      const sd = PDEFS[PIDX[d.shoot.def]], h = sd.oy ?? 0;
      for (const dir of d.shoot.both ? [1, -1] : [pr.face]) {
        const c = spawnProj(m, ctx, o, d.shoot.def, -1, { x: pr.x + dir * pr.r, y: pr.y + h, vx: dir * sd.vx, vy: 0 });
        c.face = dir; c.move = pr.move;
      }
    }
    // ---- proximity mines
    if (d.prox && pr.t > 10) {
      const t = nearestFoe(m, o, d.prox + 0.5, pr.x, pr.y);
      if (t) {
        const dx = t.x - pr.x, dy = center(t) - pr.y;
        if (dx * dx + dy * dy <= (d.prox + phys(t.ci).w * 0.5) ** 2) {
          if (d.status && !d.boom) applyStatus(t, d.status, d.statusT ?? 30);
          explode(m, ctx, pr);
          if (d.status && d.boom) { pr.b = pr.b || 0; applyStatus(t, d.status, d.statusT ?? 30); }
          continue;
        }
      }
    }
    if (pr.life <= 0 && d.boom && d.boomOnEnd) { pr.life = 1; explode(m, ctx, pr); }
  }
  // ---- walls stop or reflect enemy projectiles
  for (const w of m.projectiles) {
    const wd = PDEFS[w.kind];
    if (!wd.wall || w.life <= 0) continue;
    for (const q of m.projectiles) {
      const qd = PDEFS[q.kind];
      if (q === w || q.life <= 0 || qd.solid || q.owner === w.owner) continue;
      const dx = q.x - w.x, dy = q.y - w.y, rr = q.r + w.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (wd.wall === 2) reflectProj(m, q, w.owner, 1.2, ctx);
      else { q.life = 0; ctx.ev.push({ k: 'fx', v: w.owner, name: 'block', x: q.x, y: q.y }); }
    }
  }
  for (const pr of m.projectiles) if (pr.life <= 0 && pr.kind !== EXPLOSION) ctx.ev.push({ k: 'proj', v: pr.owner, id: pr.id, x: pr.x, y: pr.y, spawn: false });
  m.projectiles = m.projectiles.filter((p) => p.life > 0);
}

export function reflectProj(m: Match, q: Projectile, by: number, mul: number, ctx: Ctx) {
  const f = m.fighters[by];
  q.owner = by; q.vx = -q.vx || f.face * 0.3; q.vy = Math.abs(q.vy) * 0.5; q.face = Math.sign(q.vx) || 1;
  q.dmg *= mul; q.hitMask = 0; q.flags = (q.flags | PF.REFLECTED) & ~(PF.RETURN | PF.ORBIT); q.life = Math.max(q.life, 50); q.t = 0;
  ctx.ev.push({ k: 'fx', v: by, name: 'reflect', x: q.x, y: q.y });
}

// ------------------------------------------------------------------ fighter side
function safePlace(f: Fighter, ctx: Ctx) {
  const p = phys(f.ci);
  for (let i = 0; i < ctx.stage.solids.length; i++) {
    const s = ctx.stage.solids[i];
    if (f.x > s.x0 - p.w * 0.4 && f.x < s.x1 + p.w * 0.4 && f.y < s.top && f.y + p.h > s.bottom) {
      if (f.x >= s.x0 && f.x <= s.x1) { f.y = s.top; f.gnd = i; f.vy = 0; }
      else f.x = f.x < s.x0 ? s.x0 - p.w * 0.5 : s.x1 + p.w * 0.5;
    }
  }
  const b = ctx.stage.blast;
  f.x = clamp(f.x, b.l + 2, b.r - 2); f.y = clamp(f.y, b.b + 2, b.t - 2);
}
function teleportTo(f: Fighter, x: number, y: number, ctx: Ctx) {
  const ox = f.x, oy = f.y;
  f.x = x; f.y = y; f.gnd = -1; f.vx = f.vy = 0;
  safePlace(f, ctx);
  ctx.ev.push({ k: 'fx', v: f.slot, name: 'teleport', x: ox, y: oy, x2: f.x, y2: f.y });
}
function stickDir(inp: number, def: number): number {
  const x = stickX(inp), y = stickY(inp);
  if (x * x + y * y < 0.2) return def;
  return datan2(y, x);
}

/** Called when a move starts (after startMove set it up). */
export function onSpecialStart(f: Fighter, ctx: Ctx) {
  const b = behOf(f, f.move);
  if (!b) return;
  const d = ROSTER[f.ci].moves[MOVE_IDS[f.move]];
  if (b.k === 'teleport' || (b.k === 'dash' && b.intang)) f.intang = Math.max(f.intang, d.startup + (b.k === 'dash' ? d.active : 2));
  if (b.k === 'util' && b.fn === 'checkpoint') f.intang = 0;
  void ctx;
}

/**
 * Per-frame behaviour of a special (runs inside stepMove before mf++). Returns true when it fully
 * handled the fighter's motion this frame (the generic family motion is then skipped).
 */
export function stepSpecial(f: Fighter, inp: number, ctx: Ctx): boolean {
  const m = ctx.m;
  const d = ROSTER[f.ci].moves[MOVE_IDS[f.move]];
  const s = d.startup, e = d.startup + poseActive(f.ci, f.move);
  const p = phys(f.ci);
  const x = stickX(inp), y = stickY(inp);
  const extra = meleeExtra(f.ci, f.move);
  if (extra?.trap && f.mf === s) spawnProj(m, ctx, f, extra.trap, f.move, { x: f.x + f.face * p.h * 0.45, y: f.y + 0.3 });
  const b = behOf(f, f.move);
  if (!b) return false;
  switch (b.k) {
    case 'shoot': {
      const at = b.at ?? [0];
      for (const off of at) if (f.mf === s + off) {
        const n = b.at ? 1 : b.n ?? 1;
        const pd = PDEFS[PIDX[b.p]];
        for (let i = 0; i < n; i++) {
          let vx = f.face * pd.vx, vy = pd.vy ?? 0;
          if (b.vys) vy = b.vys[i];
          if (b.fan && n > 1) { const a = (i - (n - 1) / 2) * b.fan; const sp = pd.vx; vx = f.face * dcos(a) * sp; vy = dsin(a) * sp; }
          spawnProj(m, ctx, f, b.p, f.move, { vx, vy });
        }
      }
      if (isAir(f) && f.mf < e) { f.vy = Math.max(f.vy * 0.85, -0.04); return true; }
      return false;
    }
    case 'potion': {
      if (f.mf === s) {
        const kind = f.pv[0]; // 0 poison 1 frog 2 sleep 3 heal 4 explosion
        if (kind === 3) { f.dmg = Math.max(0, f.dmg - 8); ctx.ev.push({ k: 'fx', v: f.slot, name: 'heal', x: f.x, y: center(f) }); }
        else spawnProj(m, ctx, f, 'morilla.potion', f.move, { b: kind + 1 });
        const [r, st] = rngNext(m.rng); m.rng = st; f.pv[0] = Math.floor(r * 5);
      }
      if (isAir(f) && f.mf < e) { f.vy = Math.max(f.vy * 0.85, -0.04); return true; }
      return false;
    }
    case 'orbitShot': {
      if (f.mf === s) {
        let shot = 0;
        for (const q of m.projectiles) if (q.owner === f.slot && (q.flags & PF.ORBIT) && q.life > 0) {
          q.flags &= ~PF.ORBIT; q.kind = PIDX['nebulo.shot']; q.vx = f.face * 0.32; q.vy = 0; q.life = 34; q.t = 0; q.hitMask = 0; q.face = f.face; shot++;
        }
        if (!shot) spawnProj(m, ctx, f, 'nebulo.shot', f.move);
      }
      if (isAir(f) && f.mf < e) { f.vy = Math.max(f.vy * 0.85, -0.04); return true; }
      return false;
    }
    case 'util': {
      if (f.mf === s) {
        if (b.fn === 'tempo') { f.pv[1] = 300; ctx.ev.push({ k: 'fx', v: f.slot, name: 'tempo', x: f.x, y: center(f) }); }
        else if (b.fn === 'distill') { f.pv[0] = (f.pv[0] + 1) % 5; ctx.ev.push({ k: 'fx', v: f.slot, name: 'distill', x: f.x, y: center(f) }); }
        else if (b.fn === 'cloud') spawnProj(m, ctx, f, 'abisal.ink', f.move, { x: f.x, y: center(f), vx: 0 });
        else if (b.fn === 'checkpoint') {
          if (!f.pv[3]) { f.pv[3] = 1; f.pv[4] = f.x; f.pv[5] = f.y; f.pv[6] = f.dmg; ctx.ev.push({ k: 'fx', v: f.slot, name: 'checkpoint', x: f.x, y: f.y }); }
          else { teleportTo(f, f.pv[4], f.pv[5], ctx); f.dmg = Math.min(f.dmg, Math.max(0, f.pv[6] - 5)); f.pv[3] = 0; f.intang = 10; }
        }
      }
      if (isAir(f)) { f.vy = Math.max(f.vy * 0.85, -0.04); return true; }
      f.vx = approach(f.vx, 0, p.traction * 1.2);
      return true;
    }
    case 'heat': if (f.mf === e) f.pv[0] = 0; return false;
    case 'dash': {
      if (f.mf < s) { f.vx = approach(f.vx, 0, p.traction); if (isAir(f)) f.vy = Math.max(f.vy * 0.8, -0.03); return true; }
      if (f.mf < e) {
        if (b.bounce) {
          if (f.mf > s && Math.abs(f.x - f.aux[2]) < b.v * 0.3) f.face = -f.face;
          f.aux[2] = f.x;
          if (isAir(f)) { f.aux[1] = 1; f.vy = approach(f.vy, y * 0.12, 0.02); }
        } else if (isAir(f)) { f.aux[1] = 1; f.vy = 0; }
        f.vx = f.face * b.v * (f.mf < s + 2 ? 1.2 : 1);
        if (b.through && f.mf === e - 1) {
          for (const o of m.fighters) if (foeOf(m, f.slot, o) && Math.abs(o.x - f.x) < 1.5 && Math.abs(o.y - f.y) < 2) o.face = -o.face;
        }
        return true;
      }
      if (f.mf === e) { f.aux[1] = 0; f.vx *= 0.45; if (isAir(f)) f.sspecUsed = 1; }
      if (isAir(f)) airDriftLite(f, x, p); else f.vx = approach(f.vx, 0, p.traction * 1.5);
      return true;
    }
    case 'teleport': {
      if (f.mf < s) { f.vx *= 0.8; if (isAir(f)) f.vy = Math.max(f.vy * 0.7, -0.02); return true; }
      const isUp = f.move === MV.uspec;
      if (f.mf === s || (b.twice && f.mf === s + 2)) {
        if (b.behind) {
          const t = nearestFoe(m, f, b.dist + 2);
          if (t) {
            const pt = phys(t.ci);
            const side = -t.face;
            teleportTo(f, t.x + side * (pt.w * 0.5 + p.w * 0.6), t.y + 0.01, ctx);
            if (t.gnd >= 0 && !insideSolid(ctx, f.x, f.y + 0.05) && onSurface(ctx, m, f.x, t.y)) { f.y = t.y; f.gnd = t.gnd; }
            f.face = t.x >= f.x ? 1 : -1;
          } else teleportTo(f, f.x + f.face * b.dist * 0.5, f.y + 0.01, ctx);
        } else {
          const ang = stickDir(inp, isUp ? 90 : f.face > 0 ? 0 : 180);
          const dist = b.twice ? b.dist * 0.55 : b.dist;
          teleportTo(f, f.x + dcos(ang) * dist, f.y + dsin(ang) * dist, ctx);
          if (!isUp && Math.abs(dcos(ang)) > 0.3) f.face = dcos(ang) > 0 ? 1 : -1;
        }
        if (isUp) f.uspecUsed = 1;
      }
      if (isAir(f)) { f.aux[1] = f.mf < e ? 1 : 0; if (f.mf >= e) airDriftLite(f, x, p); }
      else f.vx = approach(f.vx, 0, p.traction);
      return true;
    }
    case 'rec': return stepRecovery(f, b, inp, d.startup, e, ctx);
    case 'reflect': {
      if (isAir(f)) f.vy = Math.max(f.vy * 0.8, -0.03); else f.vx = approach(f.vx, 0, p.traction * 2);
      return true;
    }
    default: return false;
  }
}

function airDriftLite(f: Fighter, x: number, p: ReturnType<typeof phys>) {
  if (Math.abs(x) > 0.2) f.vx = approach(f.vx, x * p.air * 0.8, p.airAcc * 0.8); else f.vx = approach(f.vx, 0, 0.0016);
}

function stepRecovery(f: Fighter, b: Extract<Beh, { k: 'rec' }>, inp: number, s: number, e: number, ctx: Ctx): boolean {
  const p = phys(f.ci);
  const x = stickX(inp), y = stickY(inp);
  const air = isAir(f);
  const takeoff = () => { if (f.gnd >= 0) { f.gnd = -1; f.y += 0.02; } f.uspecUsed = 1; f.ff = 0; };
  switch (b.mode) {
    case 'burst': case 'glide': return false;
    case 'spring': {
      if (f.mf < s) { f.vx *= 0.85; if (air) f.vy = Math.max(f.vy, -0.02); return true; }
      if (f.mf === s) { takeoff(); f.vy = p.jumpV * 1.34; f.vx = x * p.air * 0.6; ctx.ev.push({ k: 'fx', v: f.slot, name: 'spring', x: f.x, y: f.y }); return true; }
      airDriftLite(f, x, p); return true;
    }
    case 'dir8': {
      if (f.mf < s) { f.vx *= 0.8; f.vy = Math.max(f.vy * 0.6, -0.01); return true; }
      if (f.mf === s) {
        let a = stickDir(inp, 90);
        a = Math.round(a / 45) * 45 % 360;
        if (!air && a > 180) a = 90; // no burrowing into the ground
        f.aux[2] = a; takeoff();
        if (Math.abs(dcos(a)) > 0.3) f.face = dcos(a) > 0 ? 1 : -1;
      }
      if (f.mf < e) { const V = 0.36; f.aux[1] = 1; f.vx = dcos(f.aux[2]) * V; f.vy = dsin(f.aux[2]) * V; return true; }
      if (f.mf === e) { f.aux[1] = 0; f.vx *= 0.4; f.vy *= 0.4; }
      airDriftLite(f, x, p); return true;
    }
    case 'float': {
      const V = b.v ?? 0.16;
      if (f.mf < s) { f.vx *= 0.85; f.vy = Math.max(f.vy * 0.7, -0.02); return true; }
      if (f.mf === s) takeoff();
      if (f.mf < e) {
        f.aux[1] = 1;
        const tx = x * V, ty = (x * x + y * y < 0.2 ? 0.55 : y) * V;
        f.vx = approach(f.vx, tx, 0.02); f.vy = approach(f.vy, ty, 0.02);
        if (Math.abs(x) > 0.3) f.face = x > 0 ? 1 : -1;
        return true;
      }
      if (f.mf === e) f.aux[1] = 0;
      airDriftLite(f, x, p); return true;
    }
    case 'pulses': {
      if (f.mf === s || f.mf === s + 10 || f.mf === s + 20) { takeoff(); f.vy = p.jumpV * 0.74; f.vx = x * p.air; ctx.ev.push({ k: 'fx', v: f.slot, name: 'pulse', x: f.x, y: f.y }); if (Math.abs(x) > 0.3) f.face = x > 0 ? 1 : -1; return true; }
      if (f.mf < s) { f.vx *= 0.85; f.vy = Math.max(f.vy, -0.02); return true; }
      airDriftLite(f, x, p); return true;
    }
    case 'fly': {
      if (f.mf < s) { f.vx *= 0.85; f.vy = Math.max(f.vy * 0.7, -0.02); return true; }
      if (f.mf === s) takeoff();
      const torque = ROSTER[f.ci].id === 'torque';
      if (f.mf < e && (!torque || f.pv[0] > 0)) {
        f.aux[1] = 1;
        const up = has(inp, BTN.SPECIAL) || y > -0.3;
        f.vy = approach(f.vy, up ? 0.17 : -0.06, 0.02);
        f.vx = approach(f.vx, x * p.air, 0.015);
        if (torque) f.pv[0] = Math.max(0, f.pv[0] - 1.1);
        if (Math.abs(x) > 0.3) f.face = x > 0 ? 1 : -1;
        return true;
      }
      if (f.aux[1]) { f.aux[1] = 0; if (f.mf < e) f.mf = e; }
      airDriftLite(f, x, p); return true;
    }
  }
  return false;
}

/** Whether the move ends in helpless fall (glide recoveries end in normal air). */
export function endsHelpless(f: Fighter, move: number) {
  if (move !== MV.uspec) return false;
  const b = behOf(f, move);
  return !(b && b.k === 'rec' && b.mode === 'glide');
}

/** Tether grab hitboxes (Marejada's anchor) replacing the generic layout. */
export function tetherBoxes(f: Fighter): { x: number; y: number; r: number; grab: boolean }[] | null {
  const b = behOf(f, f.move);
  if (!b || b.k !== 'tether') return null;
  const p = phys(f.ci);
  const out = [];
  for (let i = 0; i < 4; i++) out.push({ x: f.x + f.face * (p.w * 0.6 + (i + 0.5) * b.range / 4), y: f.y + p.h * 0.55, r: 0.42, grab: true });
  return out;
}

/** Reflectors: enemy projectiles near a fighter in a reflect window bounce back. */
export function applyReflectors(m: Match, ctx: Ctx) {
  for (const f of m.fighters) {
    if (f.st !== S.ATTACK || f.hitlag > 0) continue;
    const b = behOf(f, f.move);
    if (!b || b.k !== 'reflect') continue;
    const d = ROSTER[f.ci].moves[MOVE_IDS[f.move]];
    if (f.mf < 1 || f.mf >= d.startup + d.active) continue;
    const p = phys(f.ci), cx = f.x, cy = center(f), R = b.r * p.h + 0.3;
    for (const q of m.projectiles) {
      const qd = PDEFS[q.kind];
      if (q.life <= 0 || qd.solid || q.owner === f.slot || q.kind === EXPLOSION) continue;
      if (m.rules.teams && m.fighters[q.owner].team === f.team) continue;
      const dx = q.x - cx, dy = q.y - cy;
      if (dx * dx + dy * dy > (R + q.r) ** 2) continue;
      reflectProj(m, q, f.slot, b.mul, ctx);
      if (b.boost) f.pv[0] = Math.min(180, f.pv[0] + 60); // Kometa: +1 momentum level
    }
  }
}

/** Fragile projectiles (clones, automatons, turrets) explode when an enemy attack touches them. */
export function hitFragile(m: Match, ctx: Ctx, boxes: (f: Fighter) => { x: number; y: number; r: number; grab: boolean }[]) {
  for (const f of m.fighters) {
    if (f.st !== S.ATTACK) continue;
    const bx = boxes(f);
    if (!bx.length) continue;
    for (const q of m.projectiles) {
      const qd = PDEFS[q.kind];
      if (!qd.fragile || q.life <= 0 || q.owner === f.slot) continue;
      for (const h of bx) {
        const dx = q.x - h.x, dy = q.y - h.y;
        if (dx * dx + dy * dy <= (q.r + h.r) ** 2) { if (qd.boom) explode(m, ctx, q); else q.life = 0; break; }
      }
    }
  }
}
