// Drives a fighter's skeleton from the simulation state: picks the clip for the state (attacks are
// timed by the sim's move frame, so animation and hitboxes never drift), crossfades between clips,
// then layers procedural motion — breathing, lean, look-at, tumble spin, hitlag shake, squash &
// stretch — and finally the spring chains (hair, capes, tails, wings) and facial expressions.
import * as THREE from 'three';
import type { CharacterDef } from '@shared/characters/types.ts';
import { MOVE_IDS } from '@shared/characters/types.ts';
import { phys } from '@shared/sim/phys.ts';
import { S, type Fighter } from '@shared/sim/types.ts';
import type { ArtDef, SpringDef } from '../art/types.ts';
import type { FighterModel, Mood } from '../art/fighter.ts';
import { applyResolved, blendResolved, copyResolved, newResolved, RigInfo, type Resolved } from './rig.ts';
import { buildLibrary, type Library } from './library.ts';
import type { Clip } from './clips.ts';
import { ease } from './easing.ts';

const SMASH_SPECIAL = new Set(['fsmash', 'usmash', 'dsmash', 'nspec', 'sspec', 'uspec', 'dspec', 'super']);
const LOOK_STATES = new Set<number>([S.IDLE, S.WALK, S.RUN, S.SHIELD, S.CROUCH, S.AIR, S.DASH, S.BRAKE, S.LEDGE]);

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _ax = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export interface AnimCtx { alpha: number; frame: number; opp?: Fighter | null }

export class Animator {
  readonly rig: RigInfo;
  readonly lib: Library;
  private out = newResolved();
  private from = newResolved();
  private tmp = newResolved();
  private key = '';
  private fade = 0;
  private fadeLen = 1;
  private phase = 0;
  private airT = 30;
  private lastJumps = -1;
  private djT = 99;
  private tumbleAng = 0;
  private lean = 0;
  private look = 0;
  private sq = 0; private sqV = 0;
  private lastSt = -1;
  private time = 0;
  private baseScale: number;
  private springs: SpringChains;
  private physH: number;
  /** preview mode (gallery): play a named clip in a loop */
  preview: { clip: string; speed: number; at?: number } | null = null;
  private basePos: THREE.Vector3;

  constructor(readonly model: FighterModel, readonly char: CharacterDef, readonly art: ArtDef, ci = -1) {
    this.rig = new RigInfo(model.baked.bones.map((b) => ({ name: b.name, parent: b.parent, pos: b.pos })), art.prop.height);
    const p = ci >= 0 ? phys(ci) : { h: char.body.height * 0.82, w: char.body.width * 0.6 };
    this.physH = p.h;
    this.lib = buildLibrary(this.rig, char, art, p.h, p.w);
    this.baseScale = model.root.scale.x;
    this.basePos = model.root.position.clone();
    this.springs = new SpringChains(model, art.springs ?? []);
  }

  clip(name: string): Clip | undefined {
    const i = MOVE_IDS.indexOf(name as never);
    return i >= 0 ? this.lib.attacks[i] : this.lib.clips[name];
  }

  /** Pick clip + local time for the fighter's state. */
  private select(f: Fighter, alpha: number, dtF: number): { k: string; c: Clip; t: number; fade: number } {
    const L = this.lib.clips;
    const ta = f.t + alpha;
    const air = f.gnd < 0;
    switch (f.st) {
      case S.ENTRANCE: return { k: 'entrance', c: L.entrance, t: ta, fade: 0 };
      case S.IDLE: case S.TAUNT: case S.RESPAWN:
        if (f.st === S.TAUNT) return { k: 'taunt', c: L.taunt, t: ta, fade: 6 };
        return { k: 'idle', c: L.idle, t: 0, fade: 8 };
      case S.WALK: case S.RUN: {
        const run = f.st === S.RUN;
        const stride = (run ? this.lib.stride.run : this.lib.stride.walk) * this.physH * 1.1;
        this.phase += (Math.abs(f.vx) * dtF / Math.max(0.05, stride)) * 60;
        return { k: run ? 'run' : 'walk', c: run ? L.run : L.walk, t: this.phase, fade: 8 };
      }
      case S.DASH: return { k: 'dash', c: L.dash, t: ta, fade: 3 };
      case S.BRAKE: return { k: 'brake', c: L.brake, t: ta, fade: 4 };
      case S.TURN: return { k: 'turn', c: L.turn, t: ta, fade: 2 };
      case S.CROUCH: return { k: 'crouch', c: L.crouch, t: ta, fade: 3 };
      case S.JUMPSQUAT: return { k: 'squat', c: L.squat, t: ta, fade: 2 };
      case S.AIR: {
        if (this.djT < 26) return { k: 'djump', c: L.djump, t: this.djT, fade: 3 };
        const p = phys(f.ci);
        const target = 30 - Math.max(-1, Math.min(1, f.vy / Math.max(0.01, p.jumpV))) * 30;
        this.airT += (target - this.airT) * (1 - Math.exp(-dtF * 0.25));
        return { k: 'air', c: L.air, t: this.airT, fade: 5 };
      }
      case S.LAND: {
        const len = Math.max(4, f.respawnT || 4);
        return { k: 'land', c: L.land, t: (ta / len) * 10, fade: 1 };
      }
      case S.HELPLESS: return { k: 'helpless', c: L.helpless, t: this.time * 60, fade: 6 };
      case S.SHIELD: return { k: 'shield', c: L.shield, t: ta, fade: 2 };
      case S.SHIELDDROP: return { k: 'shielddrop', c: L.shielddrop, t: ta, fade: 1 };
      case S.SPOTDODGE: return { k: 'spot', c: L.spot, t: ta, fade: 1 };
      case S.ROLL: { const fw = (f.aux[3] || 1) === f.face; return { k: fw ? 'rollF' : 'rollB', c: fw ? L.rollF : L.rollB, t: ta, fade: 1 }; }
      case S.AIRDODGE: return { k: 'adodge', c: L.adodge, t: ta, fade: 2 };
      case S.LEDGE: return { k: 'ledge', c: L.ledge, t: ta, fade: 2 };
      case S.LEDGEUP: return { k: 'ledgeup', c: L.ledgeup, t: ta, fade: 1 };
      case S.LEDGEROLL: return { k: 'ledgeroll', c: L.ledgeroll, t: ta, fade: 1 };
      case S.LEDGEATK: {
        const c = this.lib.attacks[MOVE_IDS.indexOf('dtilt')] ?? L.ledgeup;
        // climb (0-18) then the low attack
        if (f.t < 18) return { k: 'ledgeatk0', c: L.ledgeup, t: ta, fade: 1 };
        return { k: 'ledgeatk1', c, t: (ta - 18) * (c.len / 24), fade: 3 };
      }
      case S.ATTACK: case S.THROW: {
        const c = this.lib.attacks[f.move];
        if (!c) return { k: 'idle', c: L.idle, t: 0, fade: 4 };
        const t = f.hitlag > 0 ? f.mf : f.mf + alpha;
        return { k: 'atk' + f.move, c, t, fade: f.st === S.THROW ? 3 : 2 };
      }
      case S.HITSTUN:
        if (f.tumble) return { k: 'tumble', c: L.tumble, t: 0, fade: 3 };
        return air ? { k: 'hurtA', c: L.hurtA, t: ta, fade: 0 } : { k: 'hurtG', c: L.hurtG, t: ta, fade: 0 };
      case S.KNOCKDOWN: return { k: 'down', c: L.down, t: ta, fade: 2 };
      case S.GETUP: return f.aux[3] ? { k: 'getroll', c: L.getroll, t: ta, fade: 1 } : { k: 'getup', c: L.getup, t: ta, fade: 1 };
      case S.TECH: return { k: 'tech', c: L.tech, t: ta, fade: 1 };
      case S.SHIELDBREAK: return { k: 'sbreak', c: L.sbreak, t: 0, fade: 2 };
      case S.DIZZY: return { k: 'dizzy', c: L.dizzy, t: this.time * 60, fade: 8 };
      case S.SLEEP: return { k: 'sleep', c: L.sleep, t: this.time * 60, fade: 10 };
      case S.PARRIED: return { k: 'parried', c: L.parried, t: ta, fade: 1 };
      case S.GRAB: return { k: 'grabhold', c: L.grabhold, t: this.time * 60, fade: 3 };
      case S.GRABBED: return { k: 'grabbed', c: L.grabbed, t: this.time * 60, fade: 2 };
      case S.FROZEN: return { k: this.key || 'idle', c: L.idle, t: 0, fade: 0 };
      default: return { k: 'idle', c: L.idle, t: 0, fade: 6 };
    }
  }

  update(f: Fighter, dt: number, ctx: AnimCtx) {
    this.time += dt;
    const dtF = dt * 60;
    const frozen = f.st === S.FROZEN;
    if (this.preview) {
      const c = this.clip(this.preview.clip) ?? this.lib.clips.idle;
      const t = this.preview.at ?? (this.time * 60 * this.preview.speed) % (c.len + 30);
      c.sample(Math.min(t, c.len), this.out);
      this.layers(f, dt, ctx, true);
      return this.finish(dt, f, false);
    }
    // double jump detection
    if (f.gnd < 0 && this.lastJumps >= 0 && f.jumps < this.lastJumps && f.st === S.AIR) this.djT = 0;
    this.lastJumps = f.jumps;
    if (this.djT < 99) this.djT += f.hitlag > 0 ? 0 : dtF;
    if (f.gnd >= 0) this.djT = 99;
    // squash & stretch triggers
    if (f.st !== this.lastSt) {
      if (f.st === S.LAND || (f.st === S.KNOCKDOWN && this.lastSt !== S.KNOCKDOWN)) this.sqV -= 2.2 + (art_w(this.art)) * 1.2;
      if (f.st === S.AIR && this.lastSt === S.JUMPSQUAT) this.sqV += 2.6;
      if (f.st === S.JUMPSQUAT) this.sqV -= 1.2;
      this.lastSt = f.st;
    }
    if (!frozen) {
      const sel = this.select(f, f.hitlag > 0 ? 0 : ctx.alpha, f.hitlag > 0 ? 0 : dtF);
      if (sel.k !== this.key) {
        copyResolved(this.out, this.from);
        this.key = sel.k;
        this.fade = 0;
        this.fadeLen = sel.fade;
      }
      sel.c.sample(sel.t, this.tmp);
      if (this.fade < this.fadeLen) {
        this.fade = Math.min(this.fadeLen, this.fade + dtF);
        blendResolved(this.from, this.tmp, ease.inOutSine(this.fade / this.fadeLen), this.out);
      } else copyResolved(this.tmp, this.out);
      this.layers(f, dt, ctx, false);
    }
    this.finish(dt, f, frozen);
  }

  /** procedural layers on top of the clip pose */
  private layers(f: Fighter, dt: number, ctx: AnimCtx, preview: boolean) {
    const o = this.out, w = this.art.style?.weight ?? 0.5;
    const rot = (bone: string, axis: THREE.Vector3, ang: number) => {
      const q = o.q.get(bone);
      if (q && ang) q.multiply(_q.setFromAxisAngle(axis, ang));
    };
    // breathing (stronger when idle, slower for heavies)
    const calm = preview || f.st === S.IDLE || f.st === S.SHIELD || f.st === S.CROUCH || f.st === S.LEDGE || f.st === S.DIZZY;
    const br = Math.sin(this.time * (2.4 - w * 0.9)) * (calm ? 1 : 0.4);
    rot('chest', X, -0.028 * br); rot('spine', X, 0.012 * br); rot('neck', X, 0.012 * br);
    rot('clavL', Z, 0.02 * br); rot('clavR', Z, -0.02 * br);
    o.hips.y -= 0.004 * this.art.prop.height * (br * 0.5 + 0.5);
    if (calm) { const s2 = Math.sin(this.time * 1.1 + 1.3); rot('head', Y, 0.03 * s2); rot('head', X, 0.012 * s2); }
    if (preview) return;
    const dtF = dt * 60;
    // lean into velocity in the air, and forward with speed on the ground
    const p = phys(f.ci);
    let leanT = 0;
    if (f.gnd < 0 && (f.st === S.AIR || f.st === S.HELPLESS)) leanT = Math.max(-0.35, Math.min(0.35, (f.vx * f.face) / Math.max(0.01, p.air) * 0.22));
    else if (f.st === S.RUN || f.st === S.DASH) leanT = 0.05;
    this.lean += (leanT - this.lean) * (1 - Math.exp(-dt * 8));
    if (this.lean) o.root.premultiply(_q.setFromAxisAngle(X, this.lean));
    // tumble spin from launch speed
    if (f.st === S.HITSTUN && f.tumble) {
      const sp = Math.hypot(f.kx, f.ky + f.vy * 0.3);
      if (f.hitlag <= 0) this.tumbleAng += (0.06 + sp * 1.6) * dtF * (f.kx * f.face <= 0 ? -1 : 1);
      o.root.premultiply(_q.setFromAxisAngle(X, this.tumbleAng));
    } else this.tumbleAng *= 0;
    // look-at: pitch the head toward the opponent
    let lookT = 0;
    if (ctx.opp && LOOK_STATES.has(f.st)) {
      const dx = Math.abs(ctx.opp.x - f.x), dy = ctx.opp.y - f.y;
      lookT = Math.max(-0.45, Math.min(0.45, Math.atan2(dy, Math.max(1, dx))));
    }
    this.look += (lookT - this.look) * (1 - Math.exp(-dt * 5));
    rot('neck', X, -this.look * 0.4); rot('head', X, -this.look * 0.6);
    this.model.eyes?.look(0, this.look * 0.5);
    // smash charge: tremble
    if (f.st === S.ATTACK && f.charge > 0) {
      const tr = Math.sin(this.time * 90) * 0.012 * Math.min(1, f.charge / 20);
      rot('chest', Z, tr); rot('armR', X, tr * 2);
    }
  }

  private finish(dt: number, f: Fighter, frozen: boolean) {
    const m = this.model;
    applyResolved(m.bones, m.bind, this.out);
    // hitlag shake (victims shake hard, attackers barely)
    const H = this.art.prop.height;
    if (f.hitlag > 0 && !frozen) {
      const amp = (f.st === S.HITSTUN ? 0.035 : 0.008) * H;
      m.root.position.set(Math.sin(this.time * 160) * amp, Math.cos(this.time * 130) * amp * 0.3, 0).add(this.basePos);
    } else m.root.position.copy(this.basePos);
    // squash & stretch spring
    const k = 260, c = 20;
    this.sqV += (-k * this.sq - c * this.sqV) * dt;
    this.sq += this.sqV * dt;
    this.sq = Math.max(-0.16, Math.min(0.14, this.sq));
    const s = this.baseScale;
    m.root.scale.set(s * (1 - this.sq * 0.45), s * (1 + this.sq), s * (1 - this.sq * 0.45));
    // expressions
    m.setMood(moodFor(f));
    m.update(dt);
    if (!frozen) this.springs.update(dt);
  }
}

function art_w(a: ArtDef) { return a.style?.weight ?? 0.5; }

function moodFor(f: Fighter): Mood {
  switch (f.st) {
    case S.HITSTUN: case S.KNOCKDOWN: case S.DIZZY: case S.GRABBED: case S.SHIELDBREAK: case S.PARRIED: case S.SLEEP: return 'pain';
    case S.TAUNT: return 'victory';
    case S.ATTACK: case S.THROW: case S.GRAB: return SMASH_SPECIAL.has(MOVE_IDS[f.move] ?? '') || f.st !== S.ATTACK ? 'anger' : 'normal';
    default: return 'normal';
  }
}

// ---------------------------------------------------------------- springs
interface Node { bone: THREE.Bone; tipLocal: THREE.Vector3; len: number; p: THREE.Vector3; v: THREE.Vector3 }

/** Verlet-ish spring chains: every bone's tip chases where the animation puts it, with lag,
 *  damping and gravity; the bone is then rotated to point at the simulated tip. */
class SpringChains {
  private chains: { def: SpringDef; nodes: Node[] }[] = [];
  private init = false;
  private wp = new THREE.Vector3(); private tgt = new THREE.Vector3();
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  private pw = new THREE.Quaternion(); private bw = new THREE.Quaternion();
  constructor(readonly model: FighterModel, defs: SpringDef[]) {
    for (const def of defs) {
      const nodes: Node[] = [];
      const names = def.bones.filter((n) => model.bones.has(n));
      names.forEach((n, i) => {
        const bone = model.bones.get(n)!;
        const next = names[i + 1] ? model.bones.get(names[i + 1]) : bone.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
        let tipLocal: THREE.Vector3;
        if (next && next.parent === bone) tipLocal = next.position.clone();
        else {
          // last bone: extend along the previous segment
          const prevLen = bone.position.length();
          tipLocal = bone.position.clone().normalize().multiplyScalar(prevLen * 0.9 || 0.05);
        }
        nodes.push({ bone, tipLocal, len: tipLocal.length(), p: new THREE.Vector3(), v: new THREE.Vector3() });
      });
      if (nodes.length) this.chains.push({ def, nodes });
    }
  }
  reset() { this.init = false; }
  update(dt: number) {
    if (!this.chains.length) return;
    this.model.root.updateMatrixWorld(true);
    const sub = Math.max(1, Math.min(4, Math.ceil(dt * 120)));
    const h = Math.min(dt, 0.05) / sub;
    for (const ch of this.chains) {
      const { stiffness: k, damping: c } = ch.def;
      const g = (ch.def.gravity ?? 0.4) * 9.8;
      for (const n of ch.nodes) {
        n.bone.getWorldPosition(this.wp);
        this.tgt.copy(n.tipLocal).applyMatrix4(n.bone.matrixWorld);
        const len = this.tgt.distanceTo(this.wp);
        if (!this.init || n.p.distanceToSquared(this.tgt) > 4) { n.p.copy(this.tgt); n.v.set(0, 0, 0); }
        for (let i = 0; i < sub; i++) {
          n.v.addScaledVector(this.a.copy(this.tgt).sub(n.p), k * h);
          n.v.multiplyScalar(Math.max(0, 1 - c * h));
          n.v.y -= g * h;
          n.p.addScaledVector(n.v, h);
          // keep the segment length
          this.a.copy(n.p).sub(this.wp);
          const l = this.a.length() || 1e-6;
          n.p.copy(this.wp).addScaledVector(this.a, len / l);
        }
        // rotate the bone so its tip points at the simulated position
        this.a.copy(this.tgt).sub(this.wp).normalize();
        this.b.copy(n.p).sub(this.wp).normalize();
        if (this.a.dot(this.b) > 0.99999) continue;
        _q2.setFromUnitVectors(this.a, this.b);
        n.bone.getWorldQuaternion(this.bw);
        (n.bone.parent as THREE.Object3D).getWorldQuaternion(this.pw);
        this.bw.premultiply(_q2);
        n.bone.quaternion.copy(this.pw.invert().multiply(this.bw));
        n.bone.updateMatrixWorld(true);
      }
    }
    this.init = true;
    void _e; void _ax;
  }
}
