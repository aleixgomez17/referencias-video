// Keyed skeletal clips. Keys hold resolved poses (local quaternions); segments are eased (never
// linear) and may overshoot (outBack extrapolates the slerp). Optional root spins (flips, twirls)
// are layered on top because a keyed slerp cannot turn more than 180°.
import * as THREE from 'three';
import { ease } from './easing.ts';
import { blendResolved, newResolved, resolve, type PoseSpec, type Resolved, type RigInfo } from './rig.ts';

export type EaseFn = (t: number) => number;
export const E = {
  io: ease.inOutSine,
  io3: ease.inOutCubic,
  out: ease.outQuad,
  out3: ease.outCubic,
  strike: ease.outExpo,
  back: (t: number) => ease.outBack(t, 1.4),
  backS: (t: number) => ease.outBack(t, 0.8),
  in: ease.inQuad,
  hold: () => 0,
  snap: () => 1,
};

export interface KeyDef { t: number; pose: PoseSpec | Resolved; e?: EaseFn }
export interface Spin { from: number; to: number; axis: [number, number, number]; turns: number; e?: EaseFn }

const isRes = (p: PoseSpec | Resolved): p is Resolved => (p as Resolved).q instanceof Map;

export class Clip {
  readonly keys: { t: number; res: Resolved; e: EaseFn }[];
  constructor(rig: RigInfo, keys: KeyDef[], readonly len: number, readonly loop = false, readonly spins: Spin[] = []) {
    this.keys = keys.map((k) => ({ t: k.t, res: isRes(k.pose) ? k.pose : resolve(k.pose, rig), e: k.e ?? E.io }));
    this.keys.sort((a, b) => a.t - b.t);
  }
  /** sample at time t (frames); loops wrap to len */
  sample(t: number, out: Resolved = newResolved()): Resolved {
    const k = this.keys;
    if (this.loop) { t %= this.len; if (t < 0) t += this.len; }
    if (k.length === 1 || t <= k[0].t) {
      if (this.loop && t < k[0].t) return this.wrapSeg(t + this.len, out);
      blendResolved(k[0].res, k[0].res, 0, out);
    } else if (t >= k[k.length - 1].t) {
      if (this.loop) return this.wrapSeg(t, out);
      blendResolved(k[k.length - 1].res, k[k.length - 1].res, 0, out);
    } else {
      let i = 0;
      while (i < k.length - 2 && t >= k[i + 1].t) i++;
      const a = k[i], b = k[i + 1];
      const u = (t - a.t) / Math.max(1e-6, b.t - a.t);
      blendResolved(a.res, b.res, b.e(u), out);
    }
    this.applySpins(t, out);
    return out;
  }
  private wrapSeg(t: number, out: Resolved) {
    const k = this.keys, a = k[k.length - 1], b = k[0];
    const span = this.len - a.t + b.t;
    const u = (t - a.t) / Math.max(1e-6, span);
    blendResolved(a.res, b.res, b.e(Math.min(1, Math.max(0, u))), out);
    return out;
  }
  private applySpins(t: number, out: Resolved) {
    for (const s of this.spins) {
      if (t <= s.from) continue;
      const u = Math.min(1, (t - s.from) / Math.max(1, s.to - s.from));
      const ang = (s.e ?? E.io3)(u) * s.turns * Math.PI * 2;
      if (Math.abs(ang % (Math.PI * 2)) < 1e-5 && u >= 1) continue;
      _q.setFromAxisAngle(_ax.set(...s.axis).normalize(), ang);
      out.root.premultiply(_q);
    }
  }
}
const _q = new THREE.Quaternion(), _ax = new THREE.Vector3();
