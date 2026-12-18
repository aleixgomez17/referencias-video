// Heroic anatomy kit for SDF sculpting. Every helper places primitives relative to the skeleton
// landmarks, so the same code fits a 1.75 m duelist or a 2.6 m titan. Proportions follow a
// stylised "console fighter" canon: broad shoulders, narrow waist, big hands and feet, 5.5–6 heads.
import type { Sculpt, V3, PrimOpts } from '../sdf/sculpt.ts';
import type { Skel } from './skeleton.ts';

export const ANATOMY_VERSION = 3;

// ---------------------------------------------------------------- vector helpers
export const v = (x: number, y: number, z: number): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const DEG = 180 / Math.PI;

/** Euler XYZ rotation (deg) that maps local +Y onto direction d. Optional extra roll around d is not supported; use `alongRoll`. */
export function rotY(d: V3): V3 {
  const n = norm(d);
  return [Math.atan2(n[2], n[1]) * DEG, 0, Math.asin(Math.max(-1, Math.min(1, -n[0]))) * DEG];
}
/** Euler XYZ (deg) for a frame whose local Y = d and local Z ≈ fwd (orthogonalised). */
export function frame(d: V3, fwd: V3 = [0, 0, 1]): V3 {
  const y = norm(d);
  let z = sub(fwd, mul(y, fwd[0] * y[0] + fwd[1] * y[1] + fwd[2] * y[2]));
  if (len(z) < 1e-4) z = [1, 0, 0];
  z = norm(z);
  const x = cross(y, z);
  // R columns = x,y,z ; R = Rx(a)Ry(b)Rz(c) → R[0][2] = sin b
  const r02 = z[0], r12 = z[1], r22 = z[2], r01 = y[0], r00 = x[0];
  const b = Math.asin(Math.max(-1, Math.min(1, r02)));
  const a = Math.atan2(-r12, r22);
  const c = Math.atan2(-r01, r00);
  return [a * DEG, b * DEG, c * DEG];
}

/** ellipsoid aligned along a segment a→b (length = |ab|/2 radius along it) */
export function ellAlong(s: Sculpt, bone: string, a: V3, b: V3, rx: number, rz: number, zone: string, o: PrimOpts = {}, fwd: V3 = [0, 0, 1]) {
  const c = lerp(a, b, 0.5), d = sub(b, a);
  s.ell(bone, c, [rx, len(d) / 2, rz], zone, { ...o, rot: frame(d, fwd) });
}

/** box aligned along a→b */
export function boxAlong(s: Sculpt, bone: string, a: V3, b: V3, hx: number, hz: number, round: number, zone: string, o: PrimOpts = {}, fwd: V3 = [0, 0, 1]) {
  const c = lerp(a, b, 0.5), d = sub(b, a);
  s.box(bone, c, [hx, len(d) / 2, hz], round, zone, { ...o, rot: frame(d, fwd) });
}

// ---------------------------------------------------------------- body
export interface Build {
  /** flesh / base material zone */
  skin: string;
  torsoZone?: string;
  armZone?: string;
  legZone?: string;
  /** 0.7 lean … 1.5 colossal */
  muscle?: number;
  /** 0 masculine … 1 feminine silhouette */
  fem?: number;
  /** ribcage width multiplier */
  chest?: number;
  /** waist width multiplier */
  waist?: number;
  belly?: number;
  /** limb thickness multipliers */
  armT?: number;
  legT?: number;
  neckT?: number;
  /** trapezius mass */
  traps?: number;
  hand?: 'fist' | 'open' | 'claw' | 'grip' | 'none';
  /** hand size multiplier (heroic default 1.15) */
  handS?: number;
  handZone?: string;
  /** claw/nail zone */
  nailZone?: string;
  foot?: 'bare' | 'boot' | 'paw' | 'talon' | 'none';
  footZone?: string;
  /** bust size (feminine builds) */
  bust?: number;
  /** muscle definition (abs, pec lines) 0..1 */
  defn?: number;
}

const U = (sk: Skel) => sk.H / 1.8;

export function torso(s: Sculpt, sk: Skel, b: Build) {
  const u = U(sk), m = b.muscle ?? 1, f = b.fem ?? 0, z = b.torsoZone ?? b.skin;
  const cw = (b.chest ?? 1) * (1 - f * 0.14), ww = (b.waist ?? 1) * (1 - f * 0.12);
  const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips'), nk = sk.p('neck');
  const shL = sk.p('armL');
  const k = 0.05 * u;
  // ribcage, tapering to the waist
  s.ell('chest', add(ch, [0, 0.045 * u, -0.005 * u]), [0.158 * u * cw * Math.sqrt(m), 0.175 * u, 0.112 * u * (0.9 + m * 0.1)], z, { k });
  s.ell('chest', add(ch, [0, 0.14 * u, -0.02 * u]), [0.12 * u * cw * Math.sqrt(m), 0.07 * u, 0.09 * u], z, { k });
  // abdomen + obliques
  s.ell('spine', add(sp, [0, -0.01 * u, 0.005 * u]), [0.118 * u * ww, 0.13 * u, 0.092 * u * (1 + (b.belly ?? 0) * 0.35)], z, { k });
  // pelvis
  s.ell('hips', add(hp, [0, -0.035 * u, -0.005 * u]), [0.135 * u * (1 + f * 0.18) * Math.sqrt(ww), 0.1 * u, 0.1 * u], z, { k: k * 0.9 });
  // back of the neck to shoulders (trapezius) + lats
  const tr = Math.min((b.traps ?? 1) * m, 1.45);
  s.sym(() => {
    s.cap('chest', add(nk, [0, -0.02 * u, -0.03 * u]), add(shL, [-0.035 * u, 0.025 * u, -0.025 * u]), 0.05 * u * tr, 0.04 * u * tr, z, { k: 0.04 * u });
    s.ell('chest', add(ch, [0.1 * u * cw, -0.01 * u, -0.035 * u]), [0.07 * u * m, 0.13 * u, 0.08 * u], z, { k: 0.04 * u, rot: [0, 0, 12] });
    // pectorals / bust
    if (f < 0.5) {
      s.ell('chest', add(ch, [0.068 * u * cw, 0.085 * u, 0.072 * u]), [0.085 * u * m, 0.056 * u * Math.sqrt(m), 0.04 * u * Math.sqrt(m)], z, { k: 0.04 * u, rot: [8, -12, -8] });
    } else {
      s.ell('chest', add(ch, [0.062 * u, 0.06 * u, 0.068 * u]), [0.055 * u, 0.05 * u, 0.045 * u].map((r) => r * (b.bust ?? 1)) as V3, z, { k: 0.05 * u, rot: [10, -15, 0] });
    }
    // glutes
    s.sph('hips', add(hp, [0.065 * u, -0.06 * u, -0.06 * u]), 0.078 * u * (1 + f * 0.12), z, { k: 0.04 * u });
    // serratus/obliques
    s.ell('spine', add(sp, [0.085 * u * ww, 0.04 * u, 0.02 * u]), [0.05 * u, 0.1 * u, 0.07 * u], z, { k: 0.035 * u, rot: [0, 0, -8] });
  });
  // abs
  const dn = b.defn ?? (f < 0.5 ? 0.7 : 0.3);
  if (dn > 0.1 && (b.belly ?? 0) < 0.5) {
    for (let r = 0; r < 3; r++) s.sym(() => {
      s.ell('spine', add(sp, [0.034 * u, (0.1 - r * 0.065) * u, 0.075 * u]), [0.03 * u, 0.028 * u, 0.025 * u * dn], z, { k: 0.02 * u });
    });
  }
}

export function neck(s: Sculpt, sk: Skel, b: Build, zone?: string) {
  const u = U(sk), t = Math.min((b.neckT ?? 1) * (b.muscle ?? 1) ** 0.5, 1.45) * (1 - (b.fem ?? 0) * 0.2);
  const nk = sk.p('neck'), hd = sk.p('head');
  s.cap('neck', add(nk, [0, -0.04 * u, -0.01 * u]), add(hd, [0, 0.01 * u, -0.012 * u]), 0.06 * u * t, 0.048 * u * t, zone ?? b.skin, { k: 0.04 * u });
}

export function arms(s: Sculpt, sk: Skel, b: Build) {
  const u = U(sk), m = (b.muscle ?? 1) * (b.armT ?? 1) * (1 - (b.fem ?? 0) * 0.18), z = b.armZone ?? b.skin;
  s.sym(() => {
    const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL');
    const up = norm(sub(E, A));
    // deltoid cap
    s.ell('armL', add(A, [0.012 * u, 0.012 * u, 0]), [0.068 * u * m, 0.072 * u * m, 0.074 * u * m], z, { k: 0.035 * u, rot: rotY(up) });
    s.cap('armL', A, E, 0.055 * u * m, 0.042 * u * m, z, { k: 0.03 * u });
    // biceps / triceps
    ellAlong(s, 'armL', lerp(A, E, 0.22), lerp(A, E, 0.88), 0.044 * u * m, 0.045 * u * m, z, { k: 0.03 * u });
    s.ell('armL', add(lerp(A, E, 0.5), [0, 0, 0.026 * u * m]), [0.04 * u * m, 0.075 * u, 0.04 * u * m], z, { k: 0.03 * u, rot: rotY(up) });
    s.ell('armL', add(lerp(A, E, 0.45), [0, 0, -0.024 * u * m]), [0.042 * u * m, 0.085 * u, 0.04 * u * m], z, { k: 0.03 * u, rot: rotY(up) });
    // forearm with brachioradialis bulge
    s.cap('foreL', E, W, 0.046 * u * m, 0.031 * u * m, z, { k: 0.03 * u });
    ellAlong(s, 'foreL', lerp(E, W, 0.05), lerp(E, W, 0.6), 0.047 * u * m, 0.042 * u * m, z, { k: 0.03 * u });
  });
}

/** Hands live in their own finer piece. */
export function hands(s: Sculpt, sk: Skel, b: Build) {
  const u = U(sk), z = b.handZone ?? b.skin, kind = b.hand ?? 'fist', hm = (b.muscle ?? 1) ** 0.3 * (1 - (b.fem ?? 0) * 0.12) * (b.handS ?? 1.15);
  if (kind === 'none') return;
  s.piece('hands', 0.0052 * u, () => s.sym(() => {
    const W = sk.p('handL'), dir = sk.p('armDirL');
    const d = norm(dir);
    const side: V3 = norm(cross(d, [0, 0, 1])); // points to the back of the hand (up-ish)
    const P = (t: number, sOff = 0, zOff = 0): V3 => add(add(add(W, mul(d, t * u * hm)), mul(side, sOff * u * hm)), [0, 0, zOff * u * hm]);
    const rot = frame(d, [0, 0, 1]);
    // wrist + palm
    s.cap('handL', add(W, mul(d, -0.02 * u)), P(0.03), 0.03 * u * hm, 0.034 * u * hm, z, { k: 0.015 * u });
    s.box('handL', P(0.06), [0.042 * u * hm, 0.045 * u * hm, 0.021 * u * hm], 0.017 * u * hm, z, { k: 0.016 * u, rot });
    if (kind === 'fist' || kind === 'grip') {
      // curled fingers: 4 knuckle rolls folded towards the palm
      for (let i = 0; i < 4; i++) {
        const zz = (0.03 - i * 0.02);
        const base = P(0.1, 0.006, zz);
        const tip = P(0.105, -0.032, zz * 0.95);
        s.cap(kind === 'grip' ? 'fingL' : 'fingL', base, tip, 0.0125 * u * hm, 0.0115 * u * hm, z, { k: 0.006 * u });
        s.sph('fingL', P(0.106, 0.012, zz), 0.0118 * u * hm, z, { k: 0.008 * u });
        if (b.nailZone) s.sph('fingL', P(0.12, -0.03, zz), 0.006 * u, b.nailZone, { op: 'paint' });
      }
      // thumb wrapped over the front
      s.cap('thumbL', P(0.035, -0.01, 0.035), P(0.07, -0.035, 0.045), 0.015 * u * hm, 0.012 * u * hm, z, { k: 0.008 * u });
      s.cap('thumbL', P(0.07, -0.035, 0.045), P(0.095, -0.04, 0.025), 0.012 * u * hm, 0.011 * u * hm, z, { k: 0.006 * u });
    } else {
      // open / claw hand: separated fingers
      const curl = kind === 'claw' ? 0.6 : 0.25;
      for (let i = 0; i < 4; i++) {
        const zz = 0.03 - i * 0.02, l = [0.052, 0.058, 0.054, 0.044][i];
        const p0 = P(0.098, 0.004, zz), p1 = P(0.098 + l * 0.55, -0.004 - curl * 0.01, zz * 1.08);
        const p2 = P(0.098 + l * (0.9 - curl * 0.25), -0.012 - curl * 0.035, zz * 1.12);
        s.cap('fingL', p0, p1, 0.011 * u * hm, 0.0095 * u * hm, z, { k: 0.005 * u });
        s.cap('fingL', p1, p2, 0.0095 * u * hm, 0.008 * u * hm, z, { k: 0.004 * u });
        if (kind === 'claw') s.cap('fingL', p2, add(p2, add(mul(d, 0.012 * u), mul(side, -0.025 * u))), 0.0075 * u, 0.0015 * u, b.nailZone ?? z, { k: 0.003 * u });
      }
      s.cap('thumbL', P(0.03, -0.012, 0.036), P(0.062, -0.03, 0.058), 0.014 * u * hm, 0.011 * u * hm, z, { k: 0.006 * u });
      s.cap('thumbL', P(0.062, -0.03, 0.058), P(0.084, -0.036, 0.062), 0.011 * u * hm, 0.009 * u * hm, z, { k: 0.004 * u });
    }
    void rot;
  }));
}

export function legs(s: Sculpt, sk: Skel, b: Build) {
  const u = U(sk), f = b.fem ?? 0, m = (b.muscle ?? 1) * (b.legT ?? 1), z = b.legZone ?? b.skin;
  s.sym(() => {
    const H = sk.p('thighL'), K = sk.p('shinL'), A = sk.p('footL');
    s.cap('thighL', add(H, [0.005 * u, 0.04 * u, 0]), K, 0.088 * u * m * (1 + f * 0.08), 0.052 * u * m, z, { k: 0.04 * u });
    // quads, adductor, hamstring
    ellAlong(s, 'thighL', lerp(H, K, 0.12), lerp(H, K, 0.85), 0.064 * u * m, 0.06 * u * m, z, { k: 0.035 * u });
    s.ell('thighL', add(lerp(H, K, 0.55), [0.02 * u, 0, 0.034 * u]), [0.05 * u * m, 0.13 * u, 0.045 * u * m], z, { k: 0.03 * u, rot: rotY(sub(K, H)) });
    s.ell('thighL', add(lerp(H, K, 0.3), [-0.035 * u, 0, 0]), [0.045 * u * m, 0.12 * u, 0.055 * u * m], z, { k: 0.035 * u, rot: rotY(sub(K, H)) });
    // knee
    s.sph('shinL', add(K, [0, 0.005 * u, 0.022 * u]), 0.045 * u * Math.sqrt(m), z, { k: 0.03 * u });
    // shin + calf
    s.cap('shinL', K, A, 0.05 * u * m, 0.032 * u * m, z, { k: 0.03 * u });
    s.ell('shinL', add(lerp(K, A, 0.3), [0.006 * u, 0, -0.03 * u]), [0.048 * u * m, 0.11 * u, 0.048 * u * m], z, { k: 0.035 * u, rot: rotY(sub(A, K)) });
  });
}

export function feet(s: Sculpt, sk: Skel, b: Build) {
  const u = U(sk), kind = b.foot ?? 'boot', z = b.footZone ?? b.skin;
  if (kind === 'none') return;
  s.sym(() => {
    const A = sk.p('footL'), T = sk.p('toeL'), E = sk.p('toeEndL');
    if (kind === 'boot' || kind === 'bare') {
      const heel = add(A, [0, -0.03 * u, -0.035 * u]);
      s.box('footL', lerp(heel, [T[0], 0.035 * u, T[2]], 0.5), [0.042 * u, 0.034 * u, 0.085 * u], 0.03 * u, z, { k: 0.02 * u, rot: [-6, 0, 0] });
      s.cap('toeL', add(T, [0, 0.005 * u, -0.01 * u]), [E[0], 0.028 * u, E[2] + 0.005 * u], 0.034 * u, 0.026 * u, z, { k: 0.02 * u });
      s.sph('footL', heel, 0.038 * u, z, { k: 0.02 * u });
      s.cap('footL', add(A, [0, 0.02 * u, 0]), add(A, [0, -0.02 * u, 0.04 * u]), 0.038 * u, 0.035 * u, z, { k: 0.02 * u });
    } else if (kind === 'paw' || kind === 'talon') {
      const tz = kind === 'talon' ? b.nailZone ?? z : z;
      s.cap('footL', add(A, [0, 0.01 * u, 0]), add(T, [0, 0.01 * u, 0]), 0.04 * u, 0.034 * u, z, { k: 0.02 * u });
      for (let i = -1; i <= 1; i++) {
        const base = add(T, [i * 0.028 * u, 0.0, 0.005 * u]);
        const tip = add(base, [i * 0.012 * u, -0.01 * u, 0.06 * u]);
        s.cap('toeL', base, tip, 0.022 * u, 0.017 * u, z, { k: 0.012 * u });
        s.cap('toeL', add(tip, [0, 0.004 * u, -0.005 * u]), add(tip, [i * 0.004 * u, -0.012 * u, 0.03 * u]), 0.012 * u, 0.002 * u, tz, { k: 0.004 * u });
      }
    }
  });
}

/** whole body in one call */
export function body(s: Sculpt, sk: Skel, b: Build) {
  torso(s, sk, b); neck(s, sk, b); arms(s, sk, b); legs(s, sk, b); feet(s, sk, b); hands(s, sk, b);
}

// ---------------------------------------------------------------- head
export interface Face {
  zone: string;
  /** lip / mouth interior zone */
  lip?: string;
  /** brow ridge zone (fur, rock…) */
  browZone?: string;
  jaw?: number;
  chin?: number;
  brow?: number;
  cheek?: number;
  nose?: number;
  /** 0 human … 1 muzzle */
  muzzle?: number;
  ears?: 'human' | 'pointed' | 'none';
  fem?: number;
  /** cranium size multiplier */
  skull?: number;
  /** cell size override for the head piece */
  cell?: number;
}

/** head landmarks in model space */
export function headPts(sk: Skel) {
  const hl = sk.headLen, ch = sk.p('chin'), hz = sk.p('headC')[2];
  const chinY = ch[1];
  return {
    hl, hz, chinY,
    /** point in head space: x,y as fractions of head length above the chin, z fraction forward */
    at: (x: number, y: number, z: number): V3 => [x * hl, chinY + y * hl, hz + z * hl],
    eye: [0.13 * hl, chinY + 0.52 * hl, hz + 0.245 * hl] as V3,
  };
}

export function face(s: Sculpt, sk: Skel, f: Face, extra?: () => void) {
  const H = headPts(sk), hl = H.hl, at = H.at, z = f.zone, fm = f.fem ?? 0;
  const jaw = (f.jaw ?? 1) * (1 - fm * 0.12), brow = (f.brow ?? 1) * (1 - fm * 0.35), sk1 = f.skull ?? 1, mz = f.muzzle ?? 0;
  const ck = f.cheek ?? 1, nz = f.nose ?? 1, ch = f.chin ?? 1;
  const cell = f.cell ?? 0.0046 * (sk.H / 1.8) ** 0.5;
  const lip = f.lip ?? z;
  s.piece('head', cell, () => {
    // skull, forehead, mid-face, maxilla
    s.ell('head', at(0, 0.6, -0.1), [0.31 * hl * sk1, 0.39 * hl * sk1, 0.38 * hl * sk1], z, { k: 0.06 * hl });
    s.ell('head', at(0, 0.68, 0.1), [0.25 * hl, 0.2 * hl, 0.21 * hl], z, { k: 0.08 * hl });
    s.ell('head', at(0, 0.42, 0.1), [0.265 * hl, 0.28 * hl, 0.235 * hl], z, { k: 0.08 * hl });
    s.ell('head', at(0, 0.28, 0.28 + mz * 0.08), [0.13 * hl, 0.11 * hl, 0.11 * hl * (1 + mz)], z, { k: 0.12 * hl });
    s.sym(() => {
      // jaw line (bone jaw) to a defined chin
      s.cap('jaw', at(0.05 * jaw, 0.085, 0.29 + mz * 0.06), at(0.235 * jaw, 0.29, -0.05), 0.07 * hl * jaw, 0.075 * hl, z, { k: 0.07 * hl });
      // soft cheeks under the eyes
      s.sph('head', at(0.13, 0.4, 0.25), 0.08 * hl, z, { k: 0.12 * hl });
      // cheekbones
      s.sph('head', at(0.175, 0.46, 0.2), 0.08 * hl * ck, z, { k: 0.11 * hl });
      // brow ridge (bone brow)
      s.cap('browL', at(0.05, 0.63, 0.32), at(0.225, 0.645, 0.23), 0.04 * hl * brow, 0.03 * hl * brow, f.browZone ?? z, { k: 0.07 * hl });
      // eye sockets
      s.ell('head', at(0.13, 0.52, 0.34), [0.074 * hl, 0.052 * hl, 0.052 * hl], z, { op: 'sub', k: 0.035 * hl, rot: [0, 0, 8] });
      // ears
      if (f.ears === 'human' || f.ears === undefined) {
        s.ell('head', at(0.3, 0.5, -0.06), [0.035 * hl, 0.105 * hl, 0.068 * hl], z, { k: 0.03 * hl, rot: [0, 20, -6] });
        s.ell('head', at(0.33, 0.5, -0.05), [0.02 * hl, 0.06 * hl, 0.035 * hl], z, { op: 'sub', k: 0.02 * hl, rot: [0, 20, -6] });
      }
      if (f.ears === 'pointed') s.cap('head', at(0.29, 0.5, -0.06), at(0.52, 0.74, -0.16), 0.07 * hl, 0.008 * hl, z, { k: 0.04 * hl });
      // nostril wings
      s.sph('head', at(0.035, 0.35, 0.385 + mz * 0.12), 0.024 * hl * nz, z, { k: 0.03 * hl });
    });
    s.sph('jaw', at(0, 0.08, 0.3 + mz * 0.06), 0.07 * hl * ch * jaw, z, { k: 0.06 * hl });
    // nose bridge and tip
    s.cap('head', at(0, 0.6, 0.335), at(0, 0.39, 0.405 + mz * 0.12), 0.018 * hl * nz, 0.028 * hl * nz, z, { k: 0.04 * hl });
    s.sph('head', at(0, 0.375, 0.41 + mz * 0.12), 0.03 * hl * nz, z, { k: 0.03 * hl });
    // lips and the line between them
    s.ell('head', at(0, 0.262, 0.37 + mz * 0.1), [0.062 * hl, 0.02 * hl, 0.026 * hl], lip, { k: 0.022 * hl });
    s.ell('jaw', at(0, 0.215, 0.36 + mz * 0.1), [0.055 * hl, 0.022 * hl, 0.026 * hl], lip, { k: 0.022 * hl });
    s.box('head', at(0, 0.24, 0.4 + mz * 0.1), [0.058 * hl, 0.003 * hl, 0.05 * hl], 0.003 * hl, lip, { op: 'sub', k: 0.008 * hl });
    // neck join
    s.cap('head', at(0, 0.18, -0.12), at(0, 0.45, -0.14), 0.17 * hl, 0.17 * hl, z, { k: 0.06 * hl });
    extra?.();
  });
}

/** Simple strand-cluster hair: a list of (root, tip, radius) locks clustered on the skull. */
export function lock(s: Sculpt, sk: Skel, root: V3, tip: V3, r0: number, r1: number, zone: string, bone = 'head', k = 0.02) {
  const hl = sk.headLen;
  s.cap(bone, root, tip, r0 * hl, r1 * hl, zone, { k: k * hl });
}

/** bevelled plate (armour, pauldrons): rounded box with sharp-ish edges */
export function plate(s: Sculpt, bone: string, c: V3, half: V3, zone: string, rot?: V3, round = 0.008, k = 0.004) {
  s.box(bone, c, half, round, zone, { rot, k });
}

/** ring of rivets around a centre (for armour) */
export function rivets(s: Sculpt, bone: string, pts: V3[], r: number, zone: string) {
  for (const p of pts) s.sph(bone, p, r, zone, { k: r * 0.4 });
}

// ---------------------------------------------------------------- chains: tails, capes, tentacles, hair tails
/** add a bone chain following a quadratic curve from `start` through `mid` to `end` (n bones) */
export function rigCurve(sk: Skel, prefix: string, parent: string, start: V3, mid: V3, end: V3, n: number) {
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1);
    const a = lerp(start, mid, t), b = lerp(mid, end, t);
    pts.push(lerp(a, b, t));
  }
  sk.chain(prefix, parent, pts);
}
/** tapering tube along a bone chain (prefix1..prefixN), each segment skinned to its bone */
export function tube(s: Sculpt, sk: Skel, prefix: string, n: number, r0: number, r1: number, zone: string, o: { k?: number; tip?: number; extra?: (i: number, a: V3, b: V3, r: number) => void } = {}) {
  for (let i = 1; i < n; i++) {
    const a = sk.p(prefix + i), b = sk.p(prefix + (i + 1));
    const ra = r0 + (r1 - r0) * ((i - 1) / (n - 1)), rb = r0 + (r1 - r0) * (i / (n - 1));
    s.cap(prefix + i, a, b, ra, rb, zone, { k: o.k ?? ra * 0.5 });
    o.extra?.(i, a, b, ra);
  }
  if (o.tip) {
    const a = sk.p(prefix + (n - 1)), b = sk.p(prefix + n);
    const d = norm(sub(b, a));
    s.cap(prefix + n, b, add(b, mul(d, o.tip)), r1, r1 * 0.1, zone, { k: r1 * 0.4 });
  }
}
/** cloth panel hanging along a chain (capes, coat tails, tabards): flat rounded boxes per segment */
export function panel(s: Sculpt, sk: Skel, prefix: string, n: number, w0: number, w1: number, thick: number, zone: string, o: { k?: number; curve?: number } = {}) {
  for (let i = 1; i < n; i++) {
    const a = sk.p(prefix + i), b = sk.p(prefix + (i + 1));
    const wa = w0 + (w1 - w0) * ((i - 1) / (n - 1)), wb = w0 + (w1 - w0) * (i / (n - 1));
    const w = (wa + wb) / 2;
    const c = lerp(a, b, 0.5), d = sub(b, a);
    s.box(prefix + i, c, [w, len(d) / 2 + thick, thick], thick * 0.9, zone, { k: o.k ?? thick * 2, rot: frame(d, [0, 0, 1]) });
  }
}
