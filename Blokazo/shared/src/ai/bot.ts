// CPU opponents (levels 1–9). A bot reads the match through a delayed "perception" buffer, picks an
// intent with a small decision tree (recover > escape hazards > defend > items > punish > edge-guard >
// neutral), scores the candidate attacks by utility and turns the result into a packed input — the
// same thing a human pad produces, so bots go through exactly the same rules as players.
//
// Determinism: a bot owns its own PRNG seeded from (match seed, slot); given the same match history it
// always produces the same inputs. Replays and the network layer store the resulting inputs, so the bot
// itself never has to be rolled back.
import { BTN, encodeInput, has } from '../sim/input.ts';
import { S, type Fighter, type Match } from '../sim/types.ts';
import { MV } from '../sim/fighter.ts';
import { phys } from '../sim/phys.ts';
import { moveDef, totalFrames, moveReach, type Reach } from '../sim/combat.ts';
import { behOf } from '../sim/specials.ts';
import { matchStage } from '../sim/match.ts';
import { dropState, zoneLevel, canonBall } from '../sim/events.ts';
import { IK, IS } from '../sim/items.ts';
import { rngNext } from '../sim/dmath.ts';

/** Tunables per level (index 1..9). */
export interface BotLevel {
  /** perception delay (frames) */
  react: number;
  /** frames between neutral decisions */
  think: number;
  /** probability of choosing a sensible move when one is available */
  skill: number;
  /** chance per threat of blocking / dodging */
  defend: number;
  /** aggression: how eagerly it approaches */
  aggro: number;
  /** recovery quality: 0 drifts badly, 1 sweet-spots the ledge */
  recover: number;
  /** extra abilities */
  parry: boolean; edgeguard: boolean; punish: boolean; tech: number; di: boolean; items: boolean; hazards: boolean; shorthop: boolean;
}

export const BOT_LEVELS: BotLevel[] = [
  null as unknown as BotLevel,
  { react: 30, think: 34, skill: 0.25, defend: 0.0, aggro: 0.35, recover: 0.35, parry: false, edgeguard: false, punish: false, tech: 0, di: false, items: false, hazards: false, shorthop: false },
  { react: 26, think: 28, skill: 0.35, defend: 0.05, aggro: 0.45, recover: 0.55, parry: false, edgeguard: false, punish: false, tech: 0, di: false, items: true, hazards: false, shorthop: false },
  { react: 22, think: 22, skill: 0.45, defend: 0.12, aggro: 0.55, recover: 0.7, parry: false, edgeguard: false, punish: false, tech: 0, di: false, items: true, hazards: true, shorthop: false },
  { react: 18, think: 18, skill: 0.55, defend: 0.22, aggro: 0.6, recover: 0.8, parry: false, edgeguard: false, punish: false, tech: 0.2, di: true, items: true, hazards: true, shorthop: false },
  { react: 15, think: 14, skill: 0.65, defend: 0.32, aggro: 0.65, recover: 0.88, parry: false, edgeguard: false, punish: false, tech: 0.35, di: true, items: true, hazards: true, shorthop: true },
  { react: 12, think: 11, skill: 0.74, defend: 0.42, aggro: 0.7, recover: 0.93, parry: false, edgeguard: true, punish: false, tech: 0.5, di: true, items: true, hazards: true, shorthop: true },
  { react: 9, think: 8, skill: 0.82, defend: 0.52, aggro: 0.75, recover: 0.97, parry: true, edgeguard: true, punish: true, tech: 0.65, di: true, items: true, hazards: true, shorthop: true },
  { react: 7, think: 6, skill: 0.9, defend: 0.62, aggro: 0.8, recover: 1, parry: true, edgeguard: true, punish: true, tech: 0.8, di: true, items: true, hazards: true, shorthop: true },
  { react: 5, think: 4, skill: 0.96, defend: 0.72, aggro: 0.85, recover: 1, parry: true, edgeguard: true, punish: true, tech: 0.92, di: true, items: true, hazards: true, shorthop: true },
];

/** What the bot "sees" of another fighter (a delayed copy). */
interface Seen { slot: number; x: number; y: number; vx: number; vy: number; st: number; move: number; mf: number; dmg: number; gnd: number; face: number; team: number; alive: boolean; shield: number }

const GROUND_MOVES = ['jab1', 'ftilt', 'utilt', 'dtilt', 'fsmash', 'usmash', 'dsmash', 'grab'] as const;
const AIR_MOVES = ['nair', 'fair', 'bair', 'uair', 'dair'] as const;

interface Plan { move: string; x: number; y: number; smash?: boolean; spec?: boolean; grab?: boolean; air?: boolean }

export class Bot {
  readonly slot: number;
  readonly level: number;
  readonly L: BotLevel;
  private rng: number;
  private hist: Seen[][] = [];
  private held = 0; // buttons held last frame
  private wait = 0; // frames until the next neutral decision
  private plan: Plan | null = null;
  private planT = 0;
  private ledgeWait = -1;
  private shieldT = 0;
  private parryAt = -1;
  private stickHold: [number, number] = [0, 0];
  private holdT = 0;
  private fullJ = 0;
  private pummels = 0;

  constructor(slot: number, level: number, seed = 1) {
    this.slot = slot;
    this.level = Math.max(1, Math.min(9, level | 0));
    this.L = BOT_LEVELS[this.level];
    this.rng = ((seed * 2654435761) ^ (slot * 40503 + 977)) >>> 0 || 1;
  }

  private r(): number { const [v, s] = rngNext(this.rng); this.rng = s; return v; }

  /** Produce this frame's input for the bot's fighter. Call once per simulation frame, before step(). */
  think(m: Match): number {
    this.observe(m);
    const f = m.fighters[this.slot];
    const out = this.decide(m, f);
    // edge-trigger: a button that was held last frame must be released before it can be pressed again
    let btn = out.b;
    for (const b of [BTN.JUMP, BTN.ATTACK, BTN.SPECIAL, BTN.GRAB, BTN.SUPER, BTN.SMASH]) {
      if (has(btn, b) && has(this.held, b) && !out.hold) btn &= ~b;
    }
    if (this.fullJ > 0) { this.fullJ--; if (has(this.held, BTN.JUMP) || has(btn, BTN.JUMP)) btn |= BTN.JUMP; }
    this.held = btn;
    return encodeInput(out.x, out.y, btn);
  }

  // ---------------------------------------------------------------- perception
  private observe(m: Match) {
    const snap: Seen[] = m.fighters.map((o) => ({
      slot: o.slot, x: o.x, y: o.y, vx: o.vx + o.kx, vy: o.vy + o.ky, st: o.st, move: o.move, mf: o.mf, dmg: o.dmg, gnd: o.gnd, face: o.face, team: o.team, shield: o.shield,
      alive: o.st !== S.DEAD && o.st !== S.OUT && o.st !== S.RESPAWN && (o.stocks > 0 || m.rules.stocks === 0 || o.st !== S.DEAD),
    }));
    this.hist.push(snap);
    if (this.hist.length > 40) this.hist.shift();
  }
  /** delayed view of fighter `slot`, extrapolated forward by a fraction of the delay (higher levels predict) */
  private seen(slot: number): Seen {
    const d = Math.min(this.L.react, this.hist.length - 1);
    const s = this.hist[this.hist.length - 1 - d][slot];
    const k = this.level >= 6 ? d * 0.6 : 0;
    return { ...s, x: s.x + s.vx * k, y: s.y + (s.gnd >= 0 ? 0 : s.vy * k * 0.5) };
  }

  private target(m: Match, f: Fighter): Seen | null {
    let best: Seen | null = null, bs = 1e9;
    for (const o of m.fighters) {
      if (o.slot === f.slot) continue;
      if (m.rules.teams && o.team === f.team) continue;
      const s = this.seen(o.slot);
      if (!s.alive || o.st === S.DEAD || o.st === S.OUT) continue;
      let score = Math.abs(s.x - f.x) + Math.abs(s.y - f.y) * 0.7;
      if (o.slot === f.lastHitBy) score -= 3;
      if (this.level >= 5) score -= s.dmg * 0.02; // finish off the weak
      if (score < bs) { bs = score; best = s; }
    }
    return best;
  }

  // ---------------------------------------------------------------- decision tree
  private decide(m: Match, f: Fighter): { x: number; y: number; b: number; hold?: boolean } {
    const st = matchStage(m);
    const main = st.solids[0];
    const p = phys(f.ci);
    const L = this.L;
    const none = { x: 0, y: 0, b: 0 };
    if (f.st === S.DEAD || f.st === S.OUT || f.st === S.RESPAWN || f.st === S.ENTRANCE || m.freeze > 0) { this.plan = null; return none; }
    const center = (main.x0 + main.x1) / 2;
    const toC = f.x < center ? 1 : -1;

    // grabbed: mash
    if (f.st === S.GRABBED) return { x: (m.frame & 2) ? 1 : -1, y: 0, b: (m.frame & 1) ? BTN.JUMP : 0 };

    // hitlag / hitstun: survival DI (perpendicular-ish, toward the stage and up), tech on landing
    if (f.st === S.HITSTUN || f.hitlag > 0) {
      this.plan = null;
      let b = 0;
      if (L.tech > 0 && f.st === S.HITSTUN && f.gnd < 0 && f.y < main.top + 1.4 && f.vy < 0 && this.chance(L.tech * 0.25)) b |= BTN.SHIELD;
      if (L.di) return { x: toC * 0.8, y: 0.6, b };
      return { x: 0, y: 0, b };
    }
    if (f.st === S.KNOCKDOWN) return this.chance(0.4) ? { x: this.r() < 0.5 ? toC : 0, y: 0.8, b: 0 } : none;
    if (f.st === S.DIZZY || f.st === S.SLEEP || f.st === S.FROZEN) return { x: (m.frame & 4) ? 1 : -1, y: 0, b: 0 };

    // holding someone: a few pummels, then throw toward the closest blast zone (up-throw for kills)
    if (f.st === S.GRAB) {
      const v = m.fighters[f.grabbing];
      if (!v) return none;
      if (f.t < 10) this.pummels = this.level >= 4 ? Math.floor(this.r() * 3) : 0;
      if (this.pummels > 0 && f.grabT > 8) { if ((m.frame & 7) === 0) this.pummels--; return { x: 0, y: 0, b: (m.frame & 7) === 0 ? BTN.ATTACK : 0 }; }
      if (f.grabT < 10) return none;
      const edgeDir = f.x > center ? 1 : -1;
      if (v.dmg > 110 && this.chance(0.5)) return { x: 0, y: 1, b: 0 };
      if (v.dmg < 40 && this.chance(0.4)) return { x: 0, y: -1, b: 0 };
      return { x: edgeDir, y: 0, b: 0 };
    }

    // on the ledge: wait a little, then a getup option
    if (f.st === S.LEDGE) {
      if (this.ledgeWait < 0) this.ledgeWait = 8 + Math.floor(this.r() * (40 - this.level * 3));
      if (f.t < this.ledgeWait) return none;
      this.ledgeWait = -1;
      const opt = this.r();
      const side = f.face; // faces the stage
      if (opt < 0.35) return { x: side, y: 0, b: 0 }; // neutral getup
      if (opt < 0.6) return { x: 0, y: 0, b: BTN.JUMP };
      if (opt < 0.8) return { x: 0, y: 0, b: BTN.SHIELD }; // roll
      return { x: 0, y: 0, b: BTN.ATTACK };
    }
    this.ledgeWait = -1;

    // recovery: airborne and outside the main stage
    const off = f.gnd < 0 && (f.x < main.x0 - 0.1 || f.x > main.x1 + 0.1 || f.y < main.top - 0.6);
    if (off && f.st !== S.ATTACK) return this.recover(m, f, main);
    if (off && f.st === S.ATTACK) return { x: toC, y: 0, b: 0 };

    const tgt = this.target(m, f);

    // super meter
    if (f.meter >= 100 && tgt && Math.abs(tgt.x - f.x) < 3.2 && Math.abs(tgt.y - f.y) < 2 && this.chance(0.15 + L.skill * 0.3) && this.free(f)) {
      return { x: 0, y: 0, b: BTN.SUPER };
    }

    // stage hazards
    if (L.hazards) {
      const h = this.hazard(m, f, main);
      if (h) return h;
    }

    // projectile / attack threats
    const def = this.defend(m, f, tgt);
    if (def) return def;
    if (f.st === S.SHIELD) { this.shieldT--; if (this.shieldT > 0) return { x: 0, y: 0, b: BTN.SHIELD, hold: true }; }

    // items
    if (L.items && m.items.length && this.free(f)) {
      const it = this.items(m, f, tgt);
      if (it) return it;
    }
    if (!tgt) return this.wander(m, f, main);

    // punish: target is in the endlag of a whiffed move
    if (L.punish && tgt.move >= 0 && tgt.st === S.ATTACK) {
      const o = m.fighters[tgt.slot];
      const d = moveDef(o, tgt.move);
      if (tgt.mf > d.startup + d.active && totalFrames(d) - tgt.mf > 10 && Math.abs(tgt.x - f.x) < 4) {
        const pl = this.choose(f, tgt, true);
        if (pl) { this.plan = pl; this.planT = 20; }
      }
    }

    // edge-guard: target offstage
    if (L.edgeguard && (tgt.x < main.x0 - 0.3 || tgt.x > main.x1 + 0.3) && tgt.gnd < 0) {
      const eg = this.edgeguard(m, f, tgt, main);
      if (eg) return eg;
    }

    return this.neutral(m, f, tgt, main, p);
  }

  private free(f: Fighter) {
    return f.st === S.IDLE || f.st === S.WALK || f.st === S.RUN || f.st === S.DASH || f.st === S.CROUCH || f.st === S.AIR || f.st === S.BRAKE || f.st === S.TURN || f.st === S.LAND && f.t > 2 || f.st === S.SHIELDDROP;
  }
  private chance(p: number) { return this.r() < p; }

  // ---------------------------------------------------------------- recovery
  private recover(m: Match, f: Fighter, main: { x0: number; x1: number; top: number }) {
    const L = this.L;
    const edge = f.x < (main.x0 + main.x1) / 2 ? main.x0 : main.x1;
    const dir = edge > f.x ? 1 : -1;
    const dx = Math.abs(edge - f.x), below = main.top - f.y;
    // bad recoveries at low levels: hesitate (hold nothing) some frames
    if (this.r() > L.recover && (m.frame % 16) < 10) return { x: dir * 0.4, y: 0, b: 0 };
    if (f.st === S.HELPLESS) return { x: dir, y: 0, b: 0 };
    let b = 0;
    const falling = f.vy < 0.02;
    // double jump when falling and low/far
    if (f.jumps > 0 && falling && (below > -1.2 || dx > 4)) b |= BTN.JUMP;
    // up special when out of jumps and close enough or too low
    else if (f.jumps === 0 && falling && !f.uspecUsed && (below > 0.6 || dx > 3) && f.st === S.AIR) {
      const bh = behOf(f, MV.uspec);
      const dirMode = bh && (bh.k === 'teleport' || (bh.k === 'rec' && bh.mode === 'dir8'));
      return { x: dirMode ? dir * 0.6 : dir * 0.45, y: 0.85, b: BTN.SPECIAL };
    }
    // side special as a horizontal boost when far (not helpless-safe for everyone, so only L≥6 when level)
    if (this.level >= 6 && dx > 5 && below < 0.5 && f.sspecUsed === 0 && f.jumps === 0 && falling) {
      const bh = behOf(f, MV.sspec);
      if (bh && (bh.k === 'dash' || bh.k === 'teleport')) return { x: dir, y: 0, b: BTN.SPECIAL };
    }
    // glide / float recoveries keep the special held
    if (f.st === S.ATTACK && f.move === MV.uspec) return { x: dir * 0.7, y: 0.7, b: BTN.SPECIAL, hold: true };
    return { x: dir, y: 0, b };
  }

  // ---------------------------------------------------------------- hazards
  private hazard(m: Match, f: Fighter, main: { x0: number; x1: number; top: number }) {
    const d = dropState(m);
    if (d && Math.abs(d.x - f.x) < 2.2 && f.gnd >= 0) {
      const away = f.x >= d.x ? 1 : -1;
      const nx = f.x + away * 2;
      const dir = nx > main.x1 - 1 || nx < main.x0 + 1 ? -away : away;
      return { x: dir, y: 0, b: 0 };
    }
    const z = zoneLevel(m);
    if (z > main.top - 1 && f.gnd >= 0 && f.gnd < 100) {
      // rising lava/tide: get on a platform
      const st = matchStage(m);
      let best = -1, bd = 1e9;
      st.plats.forEach((p, i) => { const c = (p.x0 + p.x1) / 2, dd = Math.abs(c - f.x); if (p.y > z + 0.5 && dd < bd) { bd = dd; best = i; } });
      if (best >= 0) {
        const p = st.plats[best], c = (p.x0 + p.x1) / 2;
        if (Math.abs(c - f.x) < 1.2) return { x: 0, y: 0, b: BTN.JUMP };
        return { x: c > f.x ? 1 : -1, y: 0, b: 0 };
      }
    }
    const cb = canonBall(m, { stage: matchStage(m) });
    if (cb && Math.abs(cb.y - (f.y + 0.8)) < 1.3 && (cb.x - f.x) * cb.dir < 0 && Math.abs(cb.x - f.x) < 4 && f.gnd >= 0) {
      return { x: 0, y: 0, b: BTN.JUMP };
    }
    return null;
  }

  // ---------------------------------------------------------------- defense
  private defend(m: Match, f: Fighter, tgt: Seen | null) {
    const L = this.L;
    if (L.defend <= 0 || f.gnd < 0) return null;
    if (!(this.free(f) || f.st === S.SHIELD)) return null;
    // parry timing: release the shield the frame before the hit lands
    if (this.parryAt >= 0) {
      if (m.frame >= this.parryAt) { this.parryAt = -1; return { x: 0, y: 0, b: 0 }; }
      return { x: 0, y: 0, b: BTN.SHIELD, hold: true };
    }
    let threat = 0; // frames until something hits
    // projectiles flying at us
    for (const pr of m.projectiles) {
      if (pr.owner === f.slot) continue;
      const o = m.fighters[pr.owner];
      if (m.rules.teams && o && o.team === f.team) continue;
      const dx = f.x - pr.x, dy = f.y + 0.8 - pr.y;
      if (Math.abs(dy) > 1.6 || dx * pr.vx <= 0) continue;
      const tt = Math.abs(dx) / Math.max(0.05, Math.abs(pr.vx));
      if (tt < 14 + L.react * 0.3) { threat = Math.max(1, Math.floor(tt)); break; }
    }
    // melee: target attacking near us (seen with delay)
    if (!threat && tgt && tgt.st === S.ATTACK && tgt.move >= 0) {
      const o = m.fighters[tgt.slot];
      const d = moveDef(o, tgt.move);
      const reach = moveReach(o.ci, tgt.move);
      const dx = (f.x - tgt.x) * tgt.face;
      if (tgt.mf < d.startup + d.active && dx > reach.x0 - 0.6 && dx < reach.x1 + 0.6 && Math.abs(f.y - tgt.y) < 2.4) threat = Math.max(1, d.startup - tgt.mf);
    }
    if (!threat) return null;
    if (!this.chance(L.defend)) return null;
    if (L.parry && threat > 2 && threat < 12 && this.chance(0.45)) { this.parryAt = m.frame + threat - 2; return { x: 0, y: 0, b: BTN.SHIELD, hold: true }; }
    const r = this.r();
    if (r < 0.65 || f.st === S.SHIELD) { this.shieldT = 10 + Math.floor(this.r() * 10); return { x: 0, y: 0, b: BTN.SHIELD, hold: true }; }
    if (r < 0.85) return { x: 0, y: 0, b: BTN.JUMP };
    return { x: 0, y: -1, b: BTN.SHIELD }; // spot dodge
  }

  // ---------------------------------------------------------------- items
  private items(m: Match, f: Fighter, tgt: Seen | null) {
    if (f.item >= 0) {
      if (!tgt) return null;
      const dx = tgt.x - f.x, dy = tgt.y - f.y;
      if (Math.abs(dy) < 1.5 && Math.abs(dx) < 9 && f.gnd >= 0) return { x: dx > 0 ? 1 : -1, y: 0, b: BTN.ATTACK };
      if (Math.abs(dx) < 1.2 && dy > 1.5) return { x: 0, y: 1, b: BTN.ATTACK };
      return null;
    }
    let best = null as null | { x: number; y: number }, bd = 6;
    for (const it of m.items) {
      if (it.state !== IS.FREE || it.kind === IK.ESFERA) continue;
      if (it.kind === IK.BOMBA && it.t > 0 && it.vx === 0 && it.vy === 0 && it.holder >= 0) continue;
      const d = Math.abs(it.x - f.x) + Math.abs(it.y - f.y);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return null;
    if (tgt && Math.abs(tgt.x - f.x) < 1.8 && Math.abs(tgt.y - f.y) < 1.5) return null; // fight first
    const dx = best.x - f.x;
    if (Math.abs(dx) < 0.9 && Math.abs(best.y - f.y - 0.3) < 1.2) return { x: 0, y: 0, b: BTN.ATTACK };
    if (best.y > f.y + 1.5 && f.gnd >= 0 && Math.abs(dx) < 2) return { x: Math.sign(dx), y: 0, b: BTN.JUMP };
    return { x: Math.sign(dx), y: 0, b: 0 };
  }

  // ---------------------------------------------------------------- edge-guard
  private edgeguard(m: Match, f: Fighter, tgt: Seen, main: { x0: number; x1: number; top: number }) {
    const side = tgt.x < main.x0 ? -1 : 1;
    const ex = side < 0 ? main.x0 + 0.8 : main.x1 - 0.8;
    if (f.gnd < 0) return null;
    if (Math.abs(f.x - ex) > 0.5) return { x: ex > f.x ? 1 : -1, y: 0, b: 0 };
    const dx = Math.abs(tgt.x - f.x), dy = tgt.y - f.y;
    // projectile at a recovering foe
    if (dx > 2.5 && dx < 9 && Math.abs(dy) < 2 && this.chance(0.08)) return { x: side, y: 0, b: BTN.SPECIAL };
    // low / ledge-snapping foe: down smash; high foe: up tilt / forward smash
    if (dx < 2.2 && dy < -0.3 && dy > -2) return { x: 0, y: -1, b: BTN.SMASH };
    if (dx < 2.4 && dy >= -0.3 && dy < 2) return { x: side, y: 0, b: BTN.SMASH };
    if (this.level >= 8 && dx < 3.5 && dy < 1 && dy > -3 && this.chance(0.05)) return { x: side, y: 0, b: BTN.JUMP };
    return { x: side * 0.2, y: 0, b: 0 };
  }

  // ---------------------------------------------------------------- neutral
  private wander(m: Match, f: Fighter, main: { x0: number; x1: number }) {
    const c = (main.x0 + main.x1) / 2;
    if (Math.abs(f.x - c) > 2) return { x: c > f.x ? 0.6 : -0.6, y: 0, b: 0 };
    return { x: 0, y: 0, b: 0 };
  }

  /** Choose the best attack that reaches the (predicted) target from where we stand. */
  private choose(f: Fighter, tgt: Seen, punish = false): Plan | null {
    const air = f.gnd < 0;
    const dxw = tgt.x - f.x, dy = tgt.y - f.y;
    const list = air ? AIR_MOVES : GROUND_MOVES;
    let best: Plan | null = null, bs = -1e9;
    const killPct = 95; // threshold for going for smashes
    for (const id of list) {
      const mv = MV[id];
      const d = moveDef(f, mv);
      const rc = moveReach(f.ci, mv);
      // predicted target position when the hitbox comes out
      const tx = dxw + tgt.vx * d.startup * (this.level >= 5 ? 1 : 0.3);
      const ty = dy + (tgt.gnd < 0 ? tgt.vy * d.startup * 0.5 : 0);
      // ground moves turn toward the target; aerials keep the current facing (bair hits behind)
      const face = air ? f.face : (Math.sign(tx) || f.face);
      const lx = rc.both ? Math.abs(tx) : tx * face;
      if (lx < rc.x0 - 0.25 || lx > rc.x1 + 0.25) continue;
      if (ty < rc.y0 - 0.6 || ty > rc.y1 + 0.3) continue;
      let s = d.dmg * 1.2 - d.startup * 1.1 - (punish ? 0 : d.endlag * 0.25);
      if (id === 'fsmash' || id === 'usmash' || id === 'dsmash') s += tgt.dmg > killPct ? 22 : -10;
      if (id === 'grab') s += tgt.st === S.SHIELD ? 30 : -6;
      else if (tgt.st === S.SHIELD) s -= 8;
      if (id === 'utilt' || id === 'uair' || id === 'usmash') s += ty > 0.8 ? 6 : 0;
      s += (this.r() - 0.5) * (1 - this.L.skill) * 30;
      if (s > bs) { bs = s; best = { move: id, x: face, y: 0, air, smash: id.endsWith('smash'), grab: id === 'grab' }; }
    }
    return best;
  }

  private neutral(m: Match, f: Fighter, tgt: Seen, main: { x0: number; x1: number; top: number }, p: ReturnType<typeof phys>) {
    const L = this.L;
    const dx = tgt.x - f.x, dy = tgt.y - f.y, adx = Math.abs(dx);
    const dir = dx > 0 ? 1 : -1;
    // execute a pending plan
    if (this.plan && this.planT-- > 0 && this.free(f)) {
      const pl = this.plan;
      const out = this.attackInput(f, pl);
      if (out) { this.plan = null; return out; }
    } else if (this.planT <= 0) this.plan = null;

    // airborne in neutral: look for an aerial every frame, drift toward the target
    if (f.gnd < 0 && f.st === S.AIR) {
      const pa = this.choose(f, tgt);
      if (pa && this.r() < 0.15 + L.skill * 0.5) { const out = this.attackInput(f, pa); if (out) return out; }
      // second jump to reach a higher target
      if (dy > 1.8 && f.jumps > 0 && f.vy < 0 && this.r() < 0.2) return { x: dir * 0.6, y: 0, b: BTN.JUMP };
      const ff = L.shorthop && f.vy < 0 && dy < -0.5 && this.r() < 0.1;
      return { x: adx > 0.4 ? dir * 0.8 : 0, y: ff ? -1 : 0, b: 0 };
    }
    // decision throttle
    if (--this.wait > 0) {
      const hx = this.stickHold[0];
      if (Math.abs(hx) > 0.5 && f.gnd >= 0 && this.wallAhead(m, f, Math.sign(hx))) { this.fullJ = 10; return { x: hx, y: 0, b: BTN.JUMP }; }
      return { x: hx, y: this.stickHold[1], b: 0 };
    }
    this.wait = L.think + Math.floor(this.r() * L.think * 0.5);

    if (!this.free(f)) return { x: 0, y: 0, b: 0 };
    // mistakes: sometimes just stand there or walk the wrong way
    if (this.r() > L.skill + 0.25) { this.hold(this.r() < 0.5 ? 0 : -dir * 0.5, 0, 10); return { x: this.stickHold[0], y: 0, b: 0 }; }

    // in range: attack
    const pl = this.choose(f, tgt);
    if (pl && this.r() < 0.35 + L.skill * 0.6) {
      const out = this.attackInput(f, pl);
      if (out) return out;
      this.plan = pl; this.planT = 6;
    }

    // target above on a platform / in the air: jump + aerial
    if (dy > 1.6 && adx < 3.5 && f.gnd >= 0) { this.fullJ = 8; return { x: dir * 0.5, y: 0, b: BTN.JUMP }; }
    // target below us on the main floor while we stand on a platform: drop through
    if (dy < -1.4 && f.gnd >= 100) return { x: 0, y: -1, b: 0 };

    // zoning: projectile from range (everyone has a neutral special shot)
    if (adx > 4 && adx < 11 && Math.abs(dy) < 1.5 && this.r() < 0.25 + (1 - L.aggro) * 0.35) {
      this.plan = { move: 'nspec', x: dir, y: 0, air: f.gnd < 0 }; this.planT = 8;
      const out = this.attackInput(f, this.plan);
      if (out) return out;
    }
    // short-hop aerial approach
    if (L.shorthop && f.gnd >= 0 && adx > 1.6 && adx < 3.6 && this.r() < 0.3) {
      return { x: dir * 0.8, y: 0, b: BTN.JUMP };
    }
    // approach or space
    const want = this.r() < L.aggro ? 0.9 : 2.6;
    if (adx > want && f.gnd >= 0 && this.wallAhead(m, f, dir)) { this.fullJ = 10; return { x: dir, y: 0, b: BTN.JUMP }; }
    if (adx > want) {
      const run = adx > 3.5 ? 1 : 0.6;
      // don't run off the stage
      const nx = f.x + dir * 1.2;
      if (f.gnd >= 0 && (nx < main.x0 + 0.4 || nx > main.x1 - 0.4)) { this.hold(0, 0, 6); return { x: 0, y: 0, b: 0 }; }
      this.hold(dir * run, 0, Math.max(4, L.think));
      return { x: dir * run, y: 0, b: 0 };
    }
    // too close without a good option: shield or back off
    if (this.r() < 0.3) { this.hold(-dir * 0.7, 0, 8); return { x: -dir * 0.7, y: 0, b: 0 }; }
    return { x: dir * 0.3, y: 0, b: 0 };
  }

  /** a raised solid (wall) right in front of us that we have to jump over */
  private wallAhead(m: Match, f: Fighter, dir: number) {
    const st = matchStage(m), p = phys(f.ci);
    for (let i = 0; i < st.solids.length; i++) {
      if (i === f.gnd) continue;
      const s = st.solids[i];
      if (s.top <= f.y + 0.05 || s.bottom >= f.y + p.h) continue;
      const gap = dir > 0 ? s.x0 - f.x : f.x - s.x1;
      if (gap > -0.1 && gap < p.w * 0.5 + 1.1) return true;
    }
    return false;
  }

  private hold(x: number, y: number, t: number) { this.stickHold = [x, y]; this.holdT = t; }

  /** Turn a plan into this frame's input (null if it cannot be performed right now). */
  private attackInput(f: Fighter, pl: Plan): { x: number; y: number; b: number } | null {
    const air = f.gnd < 0;
    if (pl.air !== air) {
      if (pl.air && !air) return null;
      if (!pl.air && air) return null;
    }
    const face = pl.x;
    switch (pl.move) {
      case 'jab1': if (f.face !== face) return { x: face, y: 0, b: 0 }; return { x: 0, y: 0, b: BTN.ATTACK };
      case 'ftilt': return { x: face * 0.6, y: 0, b: BTN.ATTACK };
      case 'utilt': return { x: 0, y: 0.6, b: BTN.ATTACK };
      case 'dtilt': if (f.face !== face) return { x: face, y: 0, b: 0 }; return { x: 0, y: -0.6, b: BTN.ATTACK };
      case 'fsmash': return { x: face, y: 0, b: BTN.SMASH };
      case 'usmash': return { x: 0, y: 1, b: BTN.SMASH };
      case 'dsmash': return { x: 0, y: -1, b: BTN.SMASH };
      case 'grab': if (f.face !== face) return { x: face, y: 0, b: 0 }; return { x: 0, y: 0, b: BTN.GRAB };
      case 'nspec': if (f.face !== face && !air) return { x: face * 0.5, y: 0, b: 0 }; return { x: 0, y: 0, b: BTN.SPECIAL };
      case 'nair': return { x: 0, y: 0, b: BTN.ATTACK };
      case 'fair': return { x: f.face, y: 0, b: BTN.ATTACK };
      case 'bair': return { x: -f.face, y: 0, b: BTN.ATTACK };
      case 'uair': return { x: 0, y: 1, b: BTN.ATTACK };
      case 'dair': return { x: 0, y: -1, b: BTN.ATTACK };
    }
    return null;
  }
}

/** Convenience: bots for every CPU slot of a match. */
export function makeBots(m: Match, seed = 1): (Bot | null)[] {
  return m.fighters.map((f) => (f.cpu > 0 ? new Bot(f.slot, f.cpu, seed) : null));
}

export type { Reach };
