// Skeletal poses: per-bone euler rotations (degrees, XYZ, applied on top of the identity bind
// orientation) plus a hips offset. Poses blend with quaternion slerp; clips are keyed poses.
import * as THREE from 'three';
import type { FighterModel } from '../art/fighter.ts';
import type { AnimStyle } from '../art/types.ts';

export type Rot = [number, number, number];
export interface Pose { r: Record<string, Rot>; hips?: [number, number, number] }

const D = Math.PI / 180;
const eul = new THREE.Euler();
const q = new THREE.Quaternion();

/** mirror a pose authored for the left side onto the right (L↔R names, y/z rotations negated) */
export function mirrorPose(p: Pose): Pose {
  const r: Record<string, Rot> = {};
  for (const [k, v] of Object.entries(p.r)) {
    const m = /^(.*)([LR])(\d*)$/.exec(k);
    const n = m ? m[1] + (m[2] === 'L' ? 'R' : 'L') + m[3] : k;
    r[n] = [v[0], -v[1], -v[2]];
  }
  return { r, hips: p.hips ? [-p.hips[0], p.hips[1], p.hips[2]] : undefined };
}
/** left-side spec expanded symmetrically (right side gets the mirrored values) */
export function symPose(p: Pose): Pose {
  const m = mirrorPose(p);
  return { r: { ...p.r, ...Object.fromEntries(Object.entries(m.r).filter(([k]) => !(k in p.r))) }, hips: p.hips };
}

export function poseQuat(rot: Rot, out = new THREE.Quaternion()) {
  eul.set(rot[0] * D, rot[1] * D, rot[2] * D, 'XYZ');
  return out.setFromEuler(eul);
}

/** Write a pose to the model's bones (bones not in the pose go back to bind). */
export function applyPose(model: FighterModel, p: Pose, scale = 1) {
  for (const [name, bone] of model.bones) {
    const r = p.r[name];
    if (r) bone.quaternion.copy(poseQuat(r, q)); else bone.quaternion.identity();
  }
  const hips = model.bones.get('hips')!;
  const hb = model.bind.get('hips')!;
  hips.position.set(hb.x + (p.hips?.[0] ?? 0) * scale, hb.y + (p.hips?.[1] ?? 0) * scale, hb.z + (p.hips?.[2] ?? 0) * scale);
}

export function blendPoses(a: Pose, b: Pose, t: number): Pose {
  const r: Record<string, Rot> = {};
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  for (const k of new Set([...Object.keys(a.r), ...Object.keys(b.r)])) {
    poseQuat(a.r[k] ?? [0, 0, 0], qa); poseQuat(b.r[k] ?? [0, 0, 0], qb);
    qa.slerp(qb, t);
    eul.setFromQuaternion(qa, 'XYZ');
    r[k] = [eul.x / D, eul.y / D, eul.z / D];
  }
  const ha = a.hips ?? [0, 0, 0], hb = b.hips ?? [0, 0, 0];
  return { r, hips: [ha[0] + (hb[0] - ha[0]) * t, ha[1] + (hb[1] - ha[1]) * t, ha[2] + (hb[2] - ha[2]) * t] };
}

/** Fighting stance for the gallery/idle base, derived from the art style. Heights are metres at 1.8 m scale. */
export function stancePose(style: AnimStyle = {}, armAngle = 52): Pose {
  const g = style.guard ?? 'brawler';
  const hunch = style.hunch ?? 0.2, w = style.weight ?? 0.5;
  const drop = armAngle - 52; // arms already lower in bind for big characters
  const base: Pose = symPose({
    r: {
      spine: [6 + hunch * 6, 0, 0], chest: [4 + hunch * 6, 0, 0], neck: [-4 - hunch * 6, 0, 0], head: [-6 - hunch * 8, 0, 0],
      thighL: [-18 - w * 8, 0, 8], shinL: [34 + w * 10, 0, -2], footL: [-14 - w * 4, 0, -6],
      clavL: [0, 0, -4], armL: [-28, 18, -22 + drop * 0.2], foreL: [-62, -10, 6], handL: [0, 0, -10],
    },
    hips: [0, -0.06 - w * 0.03, 0],
  });
  // asymmetric fighter stance: left foot forward, torso turned
  base.r.thighL = [-30 - w * 6, -6, 10]; base.r.shinL = [40 + w * 8, 0, -2]; base.r.footL = [-10, 6, -6];
  base.r.thighR = [-4, 10, -10]; base.r.shinR = [26 + w * 8, 0, 2]; base.r.footR = [-20, -8, 4];
  base.r.hips = [0, 14, 0]; base.r.chest = [base.r.chest[0], -8, 0]; base.r.head = [base.r.head[0], -8, 0];
  if (g === 'heavy') {
    base.r.armL = [-30, 30, -34]; base.r.foreL = [-72, -30, 10]; base.r.handL = [0, 0, -16];
    base.r.armR = [-14, -12, 14]; base.r.foreR = [-26, 10, 0]; base.r.handR = [62, -10, 0];
  } else if (g === 'blade') {
    base.r.armL = [-20, 10, -32]; base.r.foreL = [-40, -20, 0];
    base.r.armR = [-40, -30, 30]; base.r.foreR = [-50, 30, 0]; base.r.handR = [30, 0, 0];
  } else if (g === 'caster') {
    base.r.armL = [-30, 20, -20]; base.r.foreL = [-50, -40, 0]; base.r.handL = [0, 0, -20];
    base.r.armR = [-10, -10, 18]; base.r.foreR = [-30, 10, 0];
  } else if (g === 'beast') {
    base.r.spine = [16, 0, 0]; base.r.chest = [14, -6, 0]; base.r.neck = [-14, 0, 0]; base.r.head = [-14, -6, 0];
    base.r.armL = [-30, 30, -10]; base.r.foreL = [-40, -10, 0]; base.r.armR = [-30, -30, 10]; base.r.foreR = [-40, 10, 0];
  } else if (g === 'float') {
    base.r.thighL = [-20, 0, 6]; base.r.shinL = [40, 0, 0]; base.r.thighR = [-6, 0, -6]; base.r.shinR = [50, 0, 0];
    base.r.armL = [-10, 10, -10]; base.r.foreL = [-30, -20, 0]; base.r.armR = [-10, -10, 10]; base.r.foreR = [-30, 20, 0];
    base.hips = [0, 0, 0];
  } else {
    base.r.armL = [-50, 0, -30 + drop * 0.3]; base.r.foreL = [-115, 0, 0]; base.r.handL = [0, 0, -10];
    base.r.armR = [-32, 0, 34 - drop * 0.3]; base.r.foreR = [-125, 0, 0]; base.r.handR = [0, 0, 10];
  }
  return base;
}

/** breathing / idle sway layered on a pose (t in seconds) */
export function breathe(p: Pose, t: number, amt = 1, weight = 0.5): Pose {
  const s = Math.sin(t * (2.2 - weight * 0.8)) * amt, s2 = Math.sin(t * 1.1 + 1.3) * amt;
  const add = (k: string, v: Rot) => { const o = p.r[k] ?? [0, 0, 0]; p.r[k] = [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; };
  add('chest', [-1.6 * s, 0, 0]); add('spine', [0.8 * s, 0, 0]); add('neck', [0.8 * s, 0, 0]);
  add('clavL', [0, 0, 1.2 * s]); add('clavR', [0, 0, -1.2 * s]);
  add('armL', [0, 0, -1.5 * s]); add('armR', [0, 0, 1.5 * s]);
  add('head', [0.8 * s2, 2 * s2, 0]);
  p.hips = [p.hips?.[0] ?? 0, (p.hips?.[1] ?? 0) - 0.008 * (s * 0.5 + 0.5) * amt, p.hips?.[2] ?? 0];
  return p;
}
