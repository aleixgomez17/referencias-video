// Pose solver. Poses are authored as intent — where limbs point, where feet and hands go, where the
// weapon blade points — and resolved per character into local bone quaternions (bind = identity).
// Model space: +Z forward (the way the fighter faces), +Y up, +X the fighter's LEFT side.
// Distances in specs are fractions of the character height H.
import * as THREE from 'three';

export type V = [number, number, number];
export type QPose = Map<string, THREE.Quaternion>;
export interface Resolved { q: QPose; hips: THREE.Vector3; root: THREE.Quaternion }

export interface PoseSpec {
  /** hips offset from bind (fractions of H) */
  hips?: V;
  /** whole-body rotation pivoting on the hips (degrees, XYZ) — leans, knockdowns */
  root?: V;
  /** local euler rotations in degrees (spine twist, head nods, fingers, chains) */
  r?: Record<string, V>;
  /** aim directions in model space: the bone (→ its child) points along this vector */
  d?: Record<string, V>;
  /** weapon blade direction for the right / left hand (model space) */
  w?: { R?: V; L?: V };
  /** ankle targets relative to the bind ankle (fractions of H), 2-bone IK, feet kept flat */
  feet?: { L?: V; R?: V };
  /** wrist targets (model space from the feet origin, fractions of H), 2-bone IK */
  hands?: { L?: V; R?: V };
  /** knee / elbow pole hints (elbow is given for the left side; the right side mirrors it) */
  pole?: { knee?: V; elbow?: V };
  /** left hand grips the weapon shaft this many H below the right hand (two-handed weapons) */
  grip?: number;
}

const CHILD: Record<string, string> = {
  hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head',
  clavL: 'armL', armL: 'foreL', foreL: 'handL', handL: 'fingL',
  clavR: 'armR', armR: 'foreR', foreR: 'handR', handR: 'fingR',
  thighL: 'shinL', shinL: 'footL', footL: 'toeL',
  thighR: 'shinR', shinR: 'footR', footR: 'toeR',
};

export class RigInfo {
  readonly names: string[] = [];
  readonly parent = new Map<string, string | null>();
  readonly bind = new Map<string, THREE.Vector3>();
  private dirs = new Map<string, THREE.Vector3 | null>();
  constructor(bones: { name: string; parent: string | null; pos: ArrayLike<number> }[], readonly H: number) {
    for (const b of bones) { this.names.push(b.name); this.parent.set(b.name, b.parent); this.bind.set(b.name, new THREE.Vector3(b.pos[0], b.pos[1], b.pos[2])); }
  }
  has(n: string) { return this.bind.has(n); }
  /** bind direction of a bone toward its main child */
  bindDir(n: string): THREE.Vector3 | null {
    if (this.dirs.has(n)) return this.dirs.get(n)!;
    let c = CHILD[n];
    if (!c) {
      const m = /^(.*?)(\d+)$/.exec(n);
      if (m) c = m[1] + (Number(m[2]) + 1);
    }
    const v = c && this.bind.has(c) ? this.bind.get(c)!.clone().sub(this.bind.get(n)!).normalize() : null;
    this.dirs.set(n, v);
    return v;
  }
}

const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
const D = Math.PI / 180;
export const eulerQ = (r: V, out = new THREE.Quaternion()) => out.setFromEuler(tmpE.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ'));
const vv = (a: V) => new THREE.Vector3(a[0], a[1], a[2]);
const BLADE_LOCAL = new THREE.Vector3(0, 0, 1); // weapon +Y → hand-local +Z (attachRot [90,0,0])
const DOWN = new THREE.Vector3(0, -1, 0);

/** rotation that maps local axis `pa` → `ta` exactly and `sa` → as close to `ts` as possible */
function lookRot(pa: THREE.Vector3, ta: THREE.Vector3, sa: THREE.Vector3, ts: THREE.Vector3, out: THREE.Quaternion) {
  const q1 = new THREE.Quaternion().setFromUnitVectors(pa, ta);
  const s1 = sa.clone().applyQuaternion(q1);
  const p1 = s1.sub(ta.clone().multiplyScalar(s1.dot(ta)));
  const p2 = ts.clone().sub(ta.clone().multiplyScalar(ts.dot(ta)));
  if (p1.lengthSq() < 1e-8 || p2.lengthSq() < 1e-8) return out.copy(q1);
  p1.normalize(); p2.normalize();
  return out.setFromUnitVectors(p1, p2).multiply(q1);
}

/** analytic 2-bone IK: world directions of the upper and lower segments */
function twoBone(root: THREE.Vector3, target: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const toT = target.clone().sub(root);
  let d = toT.length();
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.9995);
  const dir = toT.normalize();
  const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const side = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (side.lengthSq() < 1e-8) side.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
  side.normalize();
  const up = dir.clone().multiplyScalar(Math.cos(a)).add(side.multiplyScalar(Math.sin(a))).normalize();
  const mid = root.clone().add(up.clone().multiplyScalar(l1));
  const tgt = root.clone().add(dir.multiplyScalar(d));
  return [up, tgt.sub(mid).normalize()];
}

export interface Solved { res: Resolved; wpos: Map<string, THREE.Vector3>; world: Map<string, THREE.Quaternion> }

/** Full solve: local rotations plus world positions/rotations of every joint (model space). */
export function solve(spec: PoseSpec, rig: RigInfo): Solved {
  const s = solveOnce(spec, rig);
  if (!spec.grip || !rig.has('handR')) return s;
  // two-handed grip: left wrist goes on the shaft, `grip` × H below the right hand along the blade
  const hp = s.wpos.get('handR')!, hw = s.world.get('handR')!;
  const blade = BLADE_LOCAL.clone().applyQuaternion(hw);
  const g = hp.clone().addScaledVector(blade, -spec.grip * rig.H);
  const rootQ = s.res.root, rootP = s.wpos.get('root')!;
  g.sub(rootP).applyQuaternion(rootQ.clone().invert()).multiplyScalar(1 / rig.H);
  return solveOnce({ ...spec, grip: 0, hands: { ...spec.hands, L: [g.x, g.y, g.z] } }, rig);
}

function solveOnce(spec: PoseSpec, rig: RigInfo): Solved {
  const H = rig.H;
  const q: QPose = new Map();
  const world = new Map<string, THREE.Quaternion>();
  const wpos = new Map<string, THREE.Vector3>();
  const hipsOff = spec.hips ? vv(spec.hips).multiplyScalar(H) : new THREE.Vector3();
  const rootQ = spec.root ? eulerQ(spec.root) : new THREE.Quaternion();
  const ik = new Map<string, THREE.Vector3>();
  for (const n of rig.names) {
    const par = rig.parent.get(n) ?? null;
    const pw = par ? world.get(par)! : new THREE.Quaternion();
    const bp = rig.bind.get(n)!;
    let pos: THREE.Vector3;
    if (!par) {
      // the root rotates around the hips pivot
      const pivot = (rig.bind.get('hips') ?? bp).clone().add(hipsOff);
      pos = pivot.clone().sub(pivot.clone().applyQuaternion(rootQ));
    } else {
      const off = bp.clone().sub(rig.bind.get(par)!);
      if (n === 'hips') off.add(hipsOff);
      pos = off.applyQuaternion(pw).add(wpos.get(par)!);
    }
    wpos.set(n, pos);
    // 2-bone IK solved when reaching the upper bone, from the real (posed) joint position
    const m = /^(thigh|arm)([LR])$/.exec(n);
    if (m) {
      const S = m[2] as 'L' | 'R';
      const leg = m[1] === 'thigh';
      const tgt = leg ? spec.feet?.[S] : spec.hands?.[S];
      if (tgt) {
        const mid = leg ? 'shin' + S : 'fore' + S, end = leg ? 'foot' + S : 'hand' + S;
        const l1 = rig.bind.get(mid)!.distanceTo(bp), l2 = rig.bind.get(end)!.distanceTo(rig.bind.get(mid)!);
        const target = leg ? rig.bind.get(end)!.clone().add(vv(tgt).multiplyScalar(H)) : vv(tgt).multiplyScalar(H);
        if (spec.root) target.applyQuaternion(rootQ).add(wpos.get('root')!);
        let pole: THREE.Vector3;
        if (leg) pole = spec.pole?.knee ? vv(spec.pole.knee) : new THREE.Vector3(S === 'L' ? 0.2 : -0.2, 0, 1);
        else {
          const e = spec.pole?.elbow ?? [0.7, -0.5, -0.4];
          pole = new THREE.Vector3(S === 'L' ? e[0] : -e[0], e[1], e[2]);
        }
        if (spec.root) pole.applyQuaternion(rootQ);
        const [u, l] = twoBone(pos, target, l1, l2, pole.normalize());
        ik.set(n, u); ik.set(mid, l);
      }
    }
    let w: THREE.Quaternion;
    const bd = rig.bindDir(n);
    const ikDir = ik.get(n);
    const dd = spec.d?.[n];
    const aim = ikDir ?? (dd ? vv(dd).normalize().applyQuaternion(rootQ) : undefined);
    const blade = n === 'handR' ? spec.w?.R : n === 'handL' ? spec.w?.L : undefined;
    const fm = /^foot([LR])$/.exec(n);
    if (!par) {
      w = rootQ.clone();
    } else if (fm && spec.feet?.[fm[1] as 'L' | 'R']) {
      // IK feet stay flat (plus an optional authored tilt), following the root
      w = rootQ.clone().multiply(eulerQ(spec.r?.[n] ?? [0, 0, 0], tmpQ));
    } else if (blade) {
      // hand: blade axis exact, knuckles continue the forearm
      const foreDir = (rig.bindDir(par) ?? DOWN).clone().applyQuaternion(pw);
      w = lookRot(BLADE_LOCAL, vv(blade).normalize().applyQuaternion(rootQ), bd ?? DOWN, foreDir, new THREE.Quaternion());
      if (spec.r?.[n]) w.multiply(eulerQ(spec.r[n], tmpQ));
    } else if (aim && bd) {
      const inherited = bd.clone().applyQuaternion(pw);
      w = new THREE.Quaternion().setFromUnitVectors(inherited, aim).multiply(pw);
      if (spec.r?.[n]) w.multiply(eulerQ(spec.r[n], tmpQ));
    } else {
      w = pw.clone().multiply(spec.r?.[n] ? eulerQ(spec.r[n], tmpQ) : tmpQ.identity());
    }
    world.set(n, w);
    q.set(n, par ? pw.clone().invert().multiply(w) : w);
  }
  return { res: { q, hips: hipsOff, root: rootQ }, wpos, world };
}

export const resolve = (spec: PoseSpec, rig: RigInfo): Resolved => solve(spec, rig).res;

const _pv = new THREE.Vector3(), _pq = new THREE.Vector3();
/** Write resolved quaternions to model bones. The root rotation pivots around the hips. */
export function applyResolved(bones: Map<string, THREE.Bone>, bind: Map<string, THREE.Vector3>, r: Resolved) {
  for (const [name, bone] of bones) {
    const qq = r.q.get(name);
    if (qq) bone.quaternion.copy(qq); else bone.quaternion.identity();
  }
  const hips = bones.get('hips')!, hb = bind.get('hips')!;
  hips.position.set(hb.x + r.hips.x, hb.y + r.hips.y, hb.z + r.hips.z);
  const root = bones.get('root');
  if (root) {
    root.quaternion.copy(r.root);
    _pv.set(hb.x + r.hips.x, hb.y + r.hips.y, hb.z + r.hips.z);
    _pq.copy(_pv).applyQuaternion(r.root);
    root.position.copy(_pv).sub(_pq);
  }
}

export function newResolved(): Resolved { return { q: new Map(), hips: new THREE.Vector3(), root: new THREE.Quaternion() }; }

/** Blend two resolved poses (slerp per bone, lerp hips). t may exceed [0,1] for overshoot. */
export function blendResolved(a: Resolved, b: Resolved, t: number, out: Resolved = newResolved()): Resolved {
  for (const [k, qa] of a.q) {
    const qb = b.q.get(k);
    let t2 = out.q.get(k);
    if (!t2) { t2 = new THREE.Quaternion(); out.q.set(k, t2); }
    if (qb) slerpX(qa, qb, t, t2); else t2.copy(qa);
  }
  out.hips.lerpVectors(a.hips, b.hips, t);
  slerpX(a.root, b.root, t, out.root);
  return out;
}

const _d = new THREE.Quaternion(), _e = new THREE.Quaternion();
/** slerp that also extrapolates (t outside [0,1]) */
function slerpX(a: THREE.Quaternion, b: THREE.Quaternion, t: number, out: THREE.Quaternion) {
  if (t >= 0 && t <= 1) return out.slerpQuaternions(a, b, t);
  _d.copy(a).invert().multiply(b);
  if (_d.w < 0) _d.set(-_d.x, -_d.y, -_d.z, -_d.w);
  const s = Math.sqrt(Math.max(0, 1 - _d.w * _d.w));
  if (s < 1e-6) return out.copy(a);
  const na = 2 * Math.acos(Math.min(1, _d.w)) * t;
  const sn = Math.sin(na / 2) / s;
  _e.set(_d.x * sn, _d.y * sn, _d.z * sn, Math.cos(na / 2));
  return out.copy(a).multiply(_e);
}

export function copyResolved(a: Resolved, out: Resolved = newResolved()): Resolved {
  for (const [k, v] of a.q) { const o = out.q.get(k); if (o) o.copy(v); else out.q.set(k, v.clone()); }
  out.hips.copy(a.hips); out.root.copy(a.root);
  return out;
}
