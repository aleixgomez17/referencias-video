import * as THREE from 'three';
import type { CharacterRig, RigPart } from '../render/rig.ts';
import { ease, envelope } from './easing.ts';
import { mulberry32 } from '@shared/math/noise.ts';

type Gesture = (r: CharacterRig, t: number, w: number) => void;
const S = Math.sin;
const TAU = Math.PI * 2;

const rot = (r: CharacterRig, name: string, x: number, y: number, z: number) => {
  const p = r.part(name);
  if (p) { p.off.rot.x += x; p.off.rot.y += y; p.off.rot.z += z; }
};
const pos = (r: CharacterRig, name: string, x: number, y: number, z: number) => {
  const p = r.part(name);
  if (p) { p.off.pos.x += x; p.off.pos.y += y; p.off.pos.z += z; }
};

/** Personal idle gestures (t = 0..1 progress, w = blend weight). */
export const GESTURES: Record<string, Gesture> = {
  hammerTap(r, t, w) {
    const lift = t < 0.3 ? ease.outCubic(t / 0.3) : t < 0.4 ? 1 - ease.inCubic((t - 0.3) / 0.1) : t < 0.6 ? ease.outCubic((t - 0.4) / 0.2) * 0.8 : t < 0.68 ? 0.8 - 0.8 * ease.inCubic((t - 0.6) / 0.08) : 0;
    rot(r, 'armR', -1.6 * lift * w, 0, -0.2 * w * lift);
    rot(r, 'foreR', -0.8 * lift * w, 0, 0);
    rot(r, 'torso', 0.12 * lift * w, -0.15 * w, 0);
    rot(r, 'head', -0.1 * w, -0.25 * w, 0);
  },
  wave(r, t, w) {
    const k = envelope(t, 0.2, 0.25) * w;
    rot(r, 'armL', 0, 0, 2.2 * k);
    rot(r, 'foreL', 0, 0, (0.5 + 0.5 * S(t * TAU * 4)) * 0.8 * k);
    rot(r, 'head', 0, 0.2 * k, -0.15 * k);
  },
  stretch(r, t, w) {
    const k = envelope(t, 0.3, 0.3) * w;
    rot(r, 'armL', 0, 0, 2.6 * k); rot(r, 'armR', 0, 0, -2.6 * k);
    rot(r, 'torso', -0.2 * k, 0, 0); rot(r, 'head', -0.3 * k, 0, 0);
    pos(r, 'pelvis', 0, 1.2 * k, 0);
  },
  lookAround(r, t, w) {
    const k = w * envelope(t, 0.1, 0.15);
    const y = t < 0.45 ? ease.inOutCubic(t / 0.45) : 1 - 2 * ease.inOutCubic((t - 0.45) / 0.55);
    rot(r, 'head', 0, 0.7 * y * k, 0.05 * k);
    rot(r, 'torso', 0, 0.2 * y * k, 0);
  },
  spinTrick(r, t, w) {
    const k = envelope(t, 0.05, 0.1) * w;
    rot(r, 'pelvis', 0, TAU * ease.inOutCubic(t) * (w > 0.5 ? 1 : 0), 0);
    pos(r, 'pelvis', 0, 3 * S(Math.PI * t) * k, 0);
    rot(r, 'armL', 0, 0, 1.4 * k); rot(r, 'armR', 0, 0, -1.4 * k);
  },
  hop(r, t, w) {
    const k = w;
    const h = t > 0.15 && t < 0.75 ? S(Math.PI * (t - 0.15) / 0.6) : 0;
    const sq = t < 0.15 ? S(Math.PI * t / 0.15) : t > 0.75 && t < 0.95 ? S(Math.PI * (t - 0.75) / 0.2) : 0;
    pos(r, 'pelvis', 0, (6 * h - 2 * sq) * k, 0);
    rot(r, 'armL', 0, 0, 1.2 * h * k); rot(r, 'armR', 0, 0, -1.2 * h * k);
    rot(r, 'legL', -0.5 * h * k, 0, 0); rot(r, 'legR', 0.3 * h * k, 0, 0);
    const body = r.body.userData as { squash?: number };
    body.squash = (body.squash ?? 0) + (0.12 * sq - 0.08 * h) * k;
  },
  flex(r, t, w) {
    const k = envelope(t, 0.2, 0.25) * w;
    const pump = 1 + 0.15 * S(t * TAU * 3);
    rot(r, 'armL', 0, 0, 1.5 * k); rot(r, 'foreL', -2.0 * k * pump, 0, 0);
    rot(r, 'armR', 0, 0, -1.5 * k); rot(r, 'foreR', -2.0 * k * pump, 0, 0);
    rot(r, 'torso', -0.12 * k, 0, 0);
  },
  bow(r, t, w) {
    const k = envelope(t, 0.3, 0.3) * w;
    rot(r, 'torso', 0.45 * k, 0, 0); rot(r, 'head', 0.2 * k, 0, 0);
    rot(r, 'armL', 0.3 * k, 0, 0); rot(r, 'armR', 0.3 * k, 0, 0);
  },
  shake(r, t, w) {
    const k = envelope(t, 0.15, 0.2) * w;
    rot(r, 'head', 0, 0.35 * S(t * TAU * 5) * k, 0);
  },
  twirl(r, t, w) {
    const k = envelope(t, 0.15, 0.2) * w;
    rot(r, 'armR', -1.1 * k, 0, -0.3 * k);
    rot(r, 'foreR', 0, 0, 0);
    const p = r.part('weapon');
    if (p) p.off.rot.y += TAU * 2 * ease.inOutCubic(t) * (w > 0.5 ? 1 : 0);
    else rot(r, 'foreR', -TAU * ease.inOutCubic(t) * (w > 0.5 ? 1 : 0), 0, 0);
  },
  pulse(r, t, w) {
    const k = envelope(t, 0.1, 0.4) * w;
    const body = r.body.userData as { squash?: number };
    body.squash = (body.squash ?? 0) + 0.15 * S(t * TAU * 3) * k;
  },
  glitch(r, t, w) {
    const k = w * (t < 0.6 ? 1 : 0);
    const j = Math.floor(t * 30);
    const rnd = mulberry32(j * 77);
    pos(r, 'pelvis', (rnd() - 0.5) * 3 * k, 0, (rnd() - 0.5) * 2 * k);
    rot(r, 'head', 0, (rnd() - 0.5) * 0.6 * k, (rnd() - 0.5) * 0.3 * k);
  },
  dance(r, t, w) {
    const k = envelope(t, 0.1, 0.15) * w;
    const b = S(t * TAU * 4);
    pos(r, 'pelvis', 0, -1.5 * Math.abs(b) * k, 0);
    rot(r, 'torso', 0, 0.2 * b * k, 0.1 * b * k);
    rot(r, 'head', 0, 0, -0.15 * b * k);
    rot(r, 'armL', 0, 0, (1.2 + 0.6 * b) * k); rot(r, 'armR', 0, 0, (-1.2 + 0.6 * b) * k);
  },
  meditate(r, t, w) {
    const k = envelope(t, 0.3, 0.3) * w;
    rot(r, 'head', 0.25 * k, 0, 0);
    pos(r, 'pelvis', 0, -1 * k, 0);
    rot(r, 'armL', 0.6 * k, 0, 0.4 * k); rot(r, 'armR', 0.6 * k, 0, -0.4 * k);
    rot(r, 'foreL', -1.2 * k, 0, 0); rot(r, 'foreR', -1.2 * k, 0, 0);
  },
  punchCombo(r, t, w) {
    const k = w;
    const p1 = t < 0.25 ? S(Math.PI * t / 0.25) : 0;
    const p2 = t > 0.25 && t < 0.5 ? S(Math.PI * (t - 0.25) / 0.25) : 0;
    rot(r, 'armL', -1.5 * p1 * k, 0, 0); rot(r, 'foreL', 0.2 * p1 * k, 0, 0);
    rot(r, 'armR', -1.5 * p2 * k, 0, 0); rot(r, 'foreR', 0.2 * p2 * k, 0, 0);
    rot(r, 'torso', 0, (0.3 * p1 - 0.3 * p2) * k, 0);
    pos(r, 'pelvis', 0, -0.6 * (p1 + p2) * k, 0);
  },
  readStars(r, t, w) {
    const k = envelope(t, 0.2, 0.2) * w;
    rot(r, 'head', -0.5 * k, 0.15 * S(t * TAU) * k, 0);
    rot(r, 'armR', -1.2 * k, 0, 0); rot(r, 'foreR', -0.8 * k, 0, 0);
  },
  stir(r, t, w) {
    const k = envelope(t, 0.15, 0.2) * w;
    rot(r, 'armR', -0.7 * k, 0.3 * S(t * TAU * 3) * k, 0.3 * Math.cos(t * TAU * 3) * k);
    rot(r, 'head', 0.25 * k, 0, 0);
  },
};

/**
 * Procedural, personality-driven idle: breathing, bob, sway, overlapping head motion,
 * blinks, per-part loops, periodic personal gestures and spring secondary motion.
 */
export class IdleAnimator {
  private t = 0;
  private nextBlink = 1;
  private blinkT = -1;
  private gestureT = -1;
  private nextGesture: number;
  private rnd: () => number;
  private gestureOverride: string | null = null;
  private tmpV = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  baseScale: number;
  gestures = true;

  constructor(readonly rig: CharacterRig, seed = 1) {
    this.rnd = mulberry32(seed * 9973 + rig.def.num);
    this.nextGesture = 2 + this.rnd() * 3;
    this.baseScale = rig.body.scale.x;
  }

  /** Force a gesture now (gallery button). */
  playGesture(name?: string) {
    this.gestureOverride = name ?? null;
    this.gestureT = 0;
  }

  update(dt: number) {
    const r = this.rig;
    const d = r.def.idle;
    this.t += dt;
    const t = this.t;
    r.resetOffsets();
    (r.body.userData as { squash?: number }).squash = 0;

    const w = TAU * d.breathRate;
    const br = S(t * w);
    const breathe = (br + 1) / 2;

    // --- base stance & style
    const spread = d.armSpread ?? 0.12;
    switch (d.style) {
      case 'hover':
      case 'float': {
        const f = d.style === 'hover' ? 1.4 : 0.8;
        pos(r, 'pelvis', 0, d.bob * S(t * f * 1.3) + d.bob, 0);
        rot(r, 'pelvis', 0.04 * S(t * f), 0, d.sway * S(t * 0.7));
        rot(r, 'legL', 0.25 + 0.15 * S(t * 1.7), 0, 0.05); rot(r, 'legR', 0.2 + 0.15 * S(t * 1.7 + 1), 0, -0.05);
        rot(r, 'shinL', -0.4, 0, 0); rot(r, 'shinR', -0.35, 0, 0);
        break;
      }
      case 'bounce': {
        const b = Math.abs(S(t * 3.4));
        pos(r, 'pelvis', 0, d.bob * b, 0);
        (r.body.userData as { squash?: number }).squash! += (1 - b) * 0.05 - 0.02;
        rot(r, 'legL', -0.25 - 0.2 * (1 - b), 0, 0.05); rot(r, 'shinL', 0.45 * (1 - b) + 0.2, 0, 0);
        rot(r, 'legR', 0.1 - 0.2 * (1 - b), 0, -0.05); rot(r, 'shinR', 0.45 * (1 - b) + 0.2, 0, 0);
        rot(r, 'torso', 0.08 * (1 - b), 0, 0);
        break;
      }
      case 'slither': {
        pos(r, 'pelvis', 0, d.bob * S(t * 1.1) + d.bob, 0);
        break;
      }
      default: {
        // planted fighting stance: knees bend with breath to keep feet on ground
        const knee = 0.12 + 0.06 * breathe * (d.bob > 0 ? 1 : 0);
        pos(r, 'pelvis', 0, -d.bob * breathe, 0);
        rot(r, 'legL', -knee, 0, 0.06); rot(r, 'shinL', knee * 2, 0, 0);
        rot(r, 'legR', -knee * 0.6, 0, -0.06); rot(r, 'shinR', knee * 1.2, 0, 0);
        rot(r, 'pelvis', 0, 0, d.sway * S(t * 0.9));
      }
    }
    // breathing (torso), overlapping head lag, arms
    const tor = r.part('torso');
    if (tor) {
      tor.off.scale.set(1 + d.breath * breathe, 1 + d.breath * 0.6 * breathe, 1 + d.breath * breathe);
      tor.off.rot.x += -0.04 * br;
      tor.off.rot.z += -d.sway * 0.6 * S(t * 0.9);
    }
    rot(r, 'head', 0.05 * S(t * w - 0.8), 0.06 * S(t * 0.37), 0.03 * S(t * 0.53));
    rot(r, 'armL', 0.05 * S(t * w - 0.4), 0, spread + 0.06 * breathe);
    rot(r, 'armR', 0.05 * S(t * w - 0.4), 0, -spread - 0.06 * breathe);
    rot(r, 'foreL', -0.25 - 0.06 * breathe, 0, 0);
    rot(r, 'foreR', -0.25 - 0.06 * breathe, 0, 0);

    // continuous per-part loops (wings, tails, tentacles...)
    for (const l of d.loops ?? []) {
      const p = r.part(l.part);
      if (!p) continue;
      const val = l.amp * S(t * l.speed * TAU + (l.phase ?? 0));
      if (l.pos) p.off.pos[l.axis] += val; else p.off.rot[l.axis] += val;
    }

    // blink
    if (this.blinkT < 0 && t > this.nextBlink) { this.blinkT = 0; }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const bt = this.blinkT / 0.14;
      const close = bt < 1 ? S(Math.PI * bt) : 0;
      for (const p of r.parts.values()) if (p.def.tags?.includes('blink')) p.off.scale.y *= 1 - 0.88 * close;
      if (bt >= 1) {
        this.blinkT = -1;
        const dbl = this.rnd() < 0.2;
        this.nextBlink = t + (dbl ? 0.18 : (d.blinkEvery ?? 4) * (0.6 + this.rnd() * 0.8));
      }
    }

    // gesture
    const gname = this.gestureOverride ?? d.gesture;
    if (gname && GESTURES[gname]) {
      if (this.gestureT < 0 && t > this.nextGesture && this.gestures) this.gestureT = 0;
      if (this.gestureT >= 0) {
        this.gestureT += dt / 1.8;
        GESTURES[gname](r, Math.min(1, this.gestureT), 1);
        if (this.gestureT >= 1) {
          this.gestureT = -1; this.gestureOverride = null;
          this.nextGesture = t + (d.gestureEvery ?? 7) * (0.7 + this.rnd() * 0.6);
        }
      }
    }

    // squash & stretch on whole body (volume preserving)
    const sq = (r.body.userData as { squash?: number }).squash ?? 0;
    const sy = 1 - sq, sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    r.body.scale.set(this.baseScale * sxz, this.baseScale * sy, this.baseScale * sxz);

    r.applyOffsets();
    this.updateSprings(dt);
  }

  /** Secondary motion: pivots lag behind their parent's acceleration. */
  private updateSprings(dt: number) {
    const r = this.rig;
    r.root.updateMatrixWorld(true);
    const h = Math.min(dt, 1 / 30);
    for (const p of r.parts.values()) {
      const s = p.spring;
      if (!s || !p.def.spring) continue;
      const def = p.def.spring;
      const wp = p.node.getWorldPosition(this.tmpV);
      if (!s.init) { s.prevWorld.copy(wp); s.prevVel.set(0, 0, 0); s.init = true; }
      const vel = wp.clone().sub(s.prevWorld).divideScalar(Math.max(h, 1e-4));
      const acc = vel.clone().sub(s.prevVel).divideScalar(Math.max(h, 1e-4));
      s.prevWorld.copy(wp); s.prevVel.copy(vel);
      // acceleration into parent-local frame
      const parent = p.node.parent!;
      parent.getWorldQuaternion(this.tmpQ).invert();
      acc.applyQuaternion(this.tmpQ);
      acc.clampLength(0, 60);
      const amt = (def.amt ?? 1) * 0.02;
      const k = def.k, c = 2 * Math.sqrt(k) * def.d;
      // forward accel (z) tips the part back around x; sideways accel around z
      const fx = -k * s.ox - c * s.vx + amt * acc.z * k;
      const fz = -k * s.oz - c * s.vz - amt * acc.x * k;
      s.vx += fx * h; s.vz += fz * h;
      s.ox += s.vx * h; s.oz += s.vz * h;
      const max = def.max ?? 0.8;
      s.ox = Math.max(-max, Math.min(max, s.ox)); s.oz = Math.max(-max, Math.min(max, s.oz));
      p.node.rotation.x += s.ox; p.node.rotation.z += s.oz;
    }
  }
}

export type { RigPart };
