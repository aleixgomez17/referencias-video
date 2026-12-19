// Per-character clip library. Everything is generated from data: the guard / weight / weapon of
// the character give the poses, the frame data of each move gives the timing of its attack clip
// (anticipation reached at ~60 % of startup, strike pose exactly on the first active frame,
// follow-through held through the active window, overshoot, then recovery over the endlag).
import type { CharacterDef, MoveDesign, MoveId, WeaponKind } from '@shared/characters/types.ts';
import { MOVE_IDS } from '@shared/characters/types.ts';
import { ROSTER } from '@shared/characters/index.ts';
import { poseActive } from '@shared/sim/specials.ts';
import type { ArtDef } from '../art/types.ts';
import { stancePose } from './pose.ts';
import { Clip, E, type KeyDef, type Spin } from './clips.ts';
import { solve, type PoseSpec, type RigInfo, type V } from './rig.ts';

export type Family = 'heavy' | 'blade' | 'pole' | 'fist' | 'kick' | 'caster';
interface Strike { A: PoseSpec; S: PoseSpec; F: PoseSpec; spin?: Omit<Spin, 'from' | 'to'> & { at?: 'active' | 'whole' }; body?: 'stand' | 'lunge' | 'crouch' | 'air' | 'rise' }

export function familyOf(w: WeaponKind, guard?: string): Family {
  if (w === 'hammer' || w === 'axe' || w === 'anchor' || w === 'wrench') return 'heavy';
  if (w === 'katana' || w === 'rapier' || w === 'blades' || w === 'daggers') return 'blade';
  if (w === 'spear' || w === 'lance' || w === 'staff') return 'pole';
  if (w === 'kicks') return 'kick';
  if (w === 'tome' || guard === 'caster') return 'caster';
  return 'fist';
}

// ------------------------------------------------------------------ spec helpers
const SIDE_KEYS: Record<string, string[]> = { L: ['thighL', 'shinL'], R: ['thighR', 'shinR'] };
const ARM_KEYS: Record<string, string[]> = { L: ['armL', 'foreL'], R: ['armR', 'foreR'] };

/** merge specs left → right; later aims / IK targets replace earlier euler rotations of the same bones */
export function P(...specs: (PoseSpec | undefined)[]): PoseSpec {
  const o: PoseSpec = {};
  for (const b of specs) {
    if (!b) continue;
    const r = { ...o.r }, d = { ...o.d };
    const feet = { ...o.feet }, hands = { ...o.hands }, w = { ...o.w };
    if (b.d) for (const [k, v] of Object.entries(b.d)) {
      d[k] = v; delete r[k];
      for (const S of ['L', 'R'] as const) if (ARM_KEYS[S].includes(k)) delete hands[S];
      for (const S of ['L', 'R'] as const) if (SIDE_KEYS[S].includes(k)) delete feet[S];
    }
    if (b.feet) for (const S of ['L', 'R'] as const) if (b.feet[S]) { feet[S] = b.feet[S]; for (const k of SIDE_KEYS[S]) { delete r[k]; delete d[k]; } }
    if (b.hands) for (const S of ['L', 'R'] as const) if (b.hands[S]) { hands[S] = b.hands[S]; for (const k of ARM_KEYS[S]) { delete r[k]; delete d[k]; } }
    if (b.w) for (const S of ['L', 'R'] as const) if (b.w[S]) { w[S] = b.w[S]; delete r['hand' + S]; }
    if (b.r) Object.assign(r, b.r);
    o.r = r; o.d = d; o.feet = feet; o.hands = hands; o.w = w;
    if (b.hips) o.hips = b.hips;
    if (b.root) o.root = b.root;
    if (b.pole) o.pole = { ...o.pole, ...b.pole };
    if (b.grip !== undefined) o.grip = b.grip;
  }
  return o;
}
/** add euler deltas on top of whatever the spec already has */
function addR(s: PoseSpec, adds: Record<string, V>): PoseSpec {
  const r = { ...s.r };
  for (const [k, v] of Object.entries(adds)) { const o = r[k] ?? [0, 0, 0]; r[k] = [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; }
  return { ...s, r };
}
/** torso pitch (+ = bend forward) and yaw (+ = chest turns to its left), head counter-rotates to keep the eyes on target */
function torso(s: PoseSpec, pitch: number, yaw: number, headKeep = 0.7): PoseSpec {
  return addR(s, {
    spine: [pitch * 0.45, yaw * 0.4, 0], chest: [pitch * 0.55, yaw * 0.6, 0],
    neck: [-pitch * 0.35 * headKeep, -yaw * 0.3 * headKeep, 0], head: [-pitch * 0.5 * headKeep, -yaw * 0.5 * headKeep, 0],
  });
}
const vadd = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mx = (a: V): V => [-a[0], a[1], a[2]];
/** mirror a spec left ↔ right */
export function mirror(s: PoseSpec): PoseSpec {
  const sw = (k: string) => { const m = /^(.*?)([LR])(\d*)$/.exec(k); return m ? m[1] + (m[2] === 'L' ? 'R' : 'L') + m[3] : k; };
  const mapObj = <T>(o: Record<string, T> | undefined, f: (v: T) => T) => o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [sw(k), f(v)])) : undefined;
  return {
    hips: s.hips ? mx(s.hips) : undefined,
    root: s.root ? [s.root[0], -s.root[1], -s.root[2]] : undefined,
    r: mapObj(s.r, (v) => [v[0], -v[1], -v[2]] as V),
    d: mapObj(s.d, mx),
    w: s.w ? { L: s.w.R ? mx(s.w.R) : undefined, R: s.w.L ? mx(s.w.L) : undefined } : undefined,
    feet: s.feet ? { L: s.feet.R ? mx(s.feet.R) : undefined, R: s.feet.L ? mx(s.feet.L) : undefined } : undefined,
    hands: s.hands ? { L: s.hands.R ? mx(s.hands.R) : undefined, R: s.hands.L ? mx(s.hands.L) : undefined } : undefined,
    pole: s.pole, grip: s.grip,
  };
}
const arm = (S: 'L' | 'R', a: V, f: V, blade?: V): PoseSpec => {
  const A = S === 'R' ? a : mx(a), F = S === 'R' ? f : mx(f);
  return { d: { ['arm' + S]: A, ['fore' + S]: F }, w: blade ? { [S]: S === 'R' ? blade : mx(blade) } : undefined };
};
const leg = (S: 'L' | 'R', t: V, s: V): PoseSpec => ({ d: { ['thigh' + S]: S === 'R' ? t : mx(t), ['shin' + S]: S === 'R' ? s : mx(s) } });

// ------------------------------------------------------------------ library
export interface Library {
  fam: Family;
  clips: Record<string, Clip>;
  attacks: (Clip | undefined)[];
  /** forward/up of the ledge corner (fractions of H) for the hang pose */
  stride: { walk: number; run: number };
}

export function buildLibrary(rig: RigInfo, char: CharacterDef, art: ArtDef, physH: number, physW: number): Library {
  const ci = ROSTER.findIndex((c) => c.id === char.id);
  const st = art.style ?? {};
  const guard = st.guard ?? 'brawler';
  const wgt = st.weight ?? 0.5;
  const fam = familyOf(char.body.weapon, guard);
  const armed = fam === 'heavy' || fam === 'blade' || fam === 'pole';
  const twoH = !!st.twoHanded;
  const light = wgt < 0.45;
  const stanceW = st.stance ?? 1;
  const clips: Record<string, Clip> = {};
  const H = rig.H;

  // --- stance → ground base with planted IK feet
  const sp = stancePose(st, art.prop.armAngle);
  const stanceSpec: PoseSpec = { r: { ...sp.r }, hips: sp.hips ? [sp.hips[0] / 1.8, sp.hips[1] / 1.8, sp.hips[2] / 1.8] : undefined };
  const solved = solve(stanceSpec, rig);
  const footOff = (S: 'L' | 'R'): V => {
    const p = solved.wpos.get('foot' + S)!, b = rig.bind.get('foot' + S)!;
    return [(p.x - b.x) / H, 0, (p.z - b.z) / H];
  };
  const fL = footOff('L'), fR = footOff('R');
  const hip0 = stanceSpec.hips ?? [0, -0.04, 0];
  const legless = { ...stanceSpec.r };
  for (const k of ['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']) delete legless[k];
  const G: PoseSpec = P({ r: legless, hips: hip0 }, { feet: { L: fL, R: fR }, r: { footL: [0, 8, 0], footR: [0, -10, 0] } });
  const feetAt = (l: V, r: V, hips: V, extra?: PoseSpec) => P(G, { feet: { L: vadd(fL, l), R: vadd(fR, r) }, hips: vadd(hip0, hips) }, extra);
  const crouchB = feetAt([0, 0, 0.02], [0, 0, -0.02], [0, -0.12 - wgt * 0.02, -0.01], { r: { footL: [0, 8, 0], footR: [0, -10, 0] } });
  const lungeB = feetAt([0, 0, 0.09], [0, 0, -0.05], [0, -0.05, 0.05]);
  const lungeT = torso(lungeB, 14, 0);
  // air base: legs tucked, arms in guard
  const tuck = (k: number): PoseSpec => ({ r: { thighL: [-55 * k - 10, 0, 8], shinL: [85 * k + 10, 0, 0], footL: [20 * k, 0, 0], thighR: [-25 * k - 5, 0, -8], shinR: [70 * k + 15, 0, 0], footR: [25 * k, 0, 0] } });
  const AB = P({ r: legless, hips: [0, 0, 0] }, tuck(0.7));
  const fallB = P({ r: legless, hips: [0, 0, 0] }, tuck(0.15), addR({}, {}), { r: { armL: [-10, 20, -60], armR: [-10, -20, 60], foreL: [-30, 0, 0], foreR: [-30, 0, 0] } });
  const RISE = P(AB, { r: { thighL: [-80, 0, 8], shinL: [110, 0, 0], thighR: [-10, 0, -6], shinR: [40, 0, 0] } });

  const add = (name: string, keys: KeyDef[], len: number, loop = false, spins: Spin[] = []) => { clips[name] = new Clip(rig, keys, len, loop, spins); };

  // ---------------------------------------------------------------- locomotion
  add('idle', [{ t: 0, pose: G }], 1);
  {
    const sl = 0.12 * stanceW * (light ? 0.9 : 1.1), lift = 0.07;
    const x = 0, swing = 14;
    const cL = feetAt([x, 0, sl - fL[2]], [x, 0, -sl - fR[2]], [0, -0.025, 0], { r: { hips: [0, 8, 0] } });
    const pR = feetAt([x, 0, -fL[2]], [x, lift, 0.02 - fR[2]], [0, 0.005, 0], { r: { hips: [0, 0, 0] } });
    const cR = feetAt([x, 0, -sl - fL[2]], [x, 0, sl - fR[2]], [0, -0.025, 0], { r: { hips: [0, -8, 0] } });
    const pL = feetAt([x, lift, 0.02 - fL[2]], [x, 0, -fR[2]], [0, 0.005, 0], { r: { hips: [0, 0, 0] } });
    const sw = (s: PoseSpec, k: number) => addR(s, { armL: [swing * k, 0, 0], armR: [-swing * k, 0, 0], chest: [2, -6 * k, 0] });
    add('walk', [{ t: 0, pose: sw(cL, -1) }, { t: 15, pose: sw(pR, 0) }, { t: 30, pose: sw(cR, 1) }, { t: 45, pose: sw(pL, 0) }], 60, true);
  }
  // run: forward lean, arms pump (weapon arm trails the weapon)
  const runPose = (ph: number): PoseSpec => {
    const sl = 0.2 * stanceW, k = ph === 0 ? 1 : ph === 2 ? -1 : 0;
    const L: V = ph === 0 ? [0, 0.0, sl] : ph === 1 ? [0, 0.02, -0.02] : ph === 2 ? [0, 0.16, -sl] : [0, 0.18, 0.06];
    const R: V = ph === 0 ? [0, 0.16, -sl] : ph === 1 ? [0, 0.18, 0.06] : ph === 2 ? [0, 0, sl] : [0, 0.02, -0.02];
    const hipsY = ph === 1 || ph === 3 ? 0.0 : -0.045;
    let s = P(G, { feet: { L: [fL[0] * 0.5, L[1], L[2]], R: [fR[0] * 0.5, R[1], R[2]] }, hips: [0, hip0[1] * 0.4 + hipsY, 0.03], r: { hips: [0, 10 * k, 0], footL: [L[1] > 0.1 ? 40 : 0, 0, 0], footR: [R[1] > 0.1 ? 40 : 0, 0, 0] } });
    s = torso(s, guard === 'beast' ? 30 : 18, -8 * k, 0.9);
    const pumpL = arm('L', [0.2, -0.55, 0.75 * -k || 0.1], [0, 0.5, 1]);
    const pumpR = arm('R', [-0.2, -0.55, 0.75 * k || 0.1], [0, 0.5, 1]);
    if (armed) {
      const trail = arm('R', [-0.35, -0.7, -0.6], [-0.1, -0.3, -1], fam === 'heavy' ? [0, 0.45, -1] : [0, 0.25, -1]);
      return P(s, pumpL, trail);
    }
    if (fam === 'caster') return P(s, arm('L', [0.35, -0.8, -0.45], [0.1, -0.4, -1]), arm('R', [-0.35, -0.8, -0.45], [-0.1, -0.4, -1]));
    return P(s, pumpL, pumpR);
  };
  add('run', [0, 1, 2, 3].map((ph) => ({ t: ph * 15, pose: runPose(ph), e: E.io })), 60, true);
  const dash0 = torso(runPose(0), 14, 0);
  add('dash', [{ t: 0, pose: torso(crouchB, 18, 0) }, { t: 3, pose: dash0, e: E.out3 }, { t: 10, pose: runPose(1) }], 10);
  add('brake', [{ t: 0, pose: torso(feetAt([0, 0, 0.2], [0, 0, -0.1], [0, -0.09, -0.04], { r: { footL: [-25, 8, 0] } }), -14, 0) }, { t: 10, pose: G, e: E.back }], 10);
  add('turn', [{ t: 0, pose: torso(feetAt([0, 0, -0.02], [0, 0, 0.02], [0, -0.07, 0]), 8, 20) }, { t: 5, pose: G, e: E.back }], 5);
  const crouch = torso(P(crouchB, armed ? {} : { r: { armL: [-40, 20, -30], armR: [-40, -20, 30] } }), 22, 0);
  add('crouch', [{ t: 0, pose: G }, { t: 5, pose: crouch, e: E.back }], 5);
  add('squat', [{ t: 0, pose: G }, { t: 3, pose: torso(feetAt([0, 0, 0], [0, 0, 0], [0, -0.1, 0]), 20, 0), e: E.out3 }], 3);
  // airborne: param clip, t 0 = rising fast, 30 = apex, 60 = falling
  add('air', [{ t: 0, pose: RISE }, { t: 30, pose: AB }, { t: 60, pose: fallB }], 60);
  add('djump', [{ t: 0, pose: P(AB, tuck(1.1)) }, { t: 12, pose: P(AB, tuck(1.2)), e: E.out }, { t: 26, pose: AB, e: E.io }], 26, false,
    light ? [{ from: 1, to: 22, axis: [1, 0, 0], turns: 1, e: E.out3 }] : []);
  const landP = torso(feetAt([0, 0, 0.02], [0, 0, -0.02], [0, -0.14 - wgt * 0.03, 0]), 22, 0);
  add('land', [{ t: 0, pose: landP }, { t: 2, pose: landP }, { t: 10, pose: G, e: E.backS }], 10);
  add('helpless', [
    { t: 0, pose: P(fallB, { r: { head: [-20, 0, 0] } }, arm('L', [0.5, 0.8, 0.1], [0.3, 1, 0]), arm('R', [-0.5, 0.8, 0.1], [-0.3, 1, 0])) },
    { t: 20, pose: P(fallB, { r: { head: [-10, 0, 0] } }, arm('L', [0.8, 0.5, 0.2], [0.6, 0.8, 0.2]), arm('R', [-0.8, 0.5, -0.2], [-0.6, 0.8, -0.2])) },
  ], 40, true);

  // ---------------------------------------------------------------- defense
  const shieldArms = armed
    ? P(arm('R', [-0.3, -0.2, 0.9], [0.5, 0.6, 0.6], fam === 'pole' ? [1, 0.25, 0.1] : [0.35, 1, 0.2]), arm('L', [0.3, -0.25, 0.9], [-0.4, 0.7, 0.6]))
    : P(arm('L', [0.35, -0.2, 0.9], [-0.5, 0.75, 0.45]), arm('R', [-0.35, -0.2, 0.9], [0.5, 0.75, 0.45]));
  const shieldP = P(torso(feetAt([0, 0, 0.02], [0, 0, -0.03], [0, -0.07, -0.01]), 16, 6), shieldArms);
  add('shield', [{ t: 0, pose: G }, { t: 3, pose: shieldP, e: E.back }], 3);
  add('shielddrop', [{ t: 0, pose: shieldP }, { t: 7, pose: G, e: E.backS }], 7);
  const ball = P(torso(feetAt([0, 0.05, 0.08], [0, 0.03, -0.02], [0, -0.2, 0]), 45, 0, 0.2), { r: { head: [25, 0, 0] } },
    arm('L', [0.2, -0.6, 0.7], [-0.3, 0.6, 0.5]), arm('R', [-0.2, -0.6, 0.7], [0.3, 0.6, 0.5]));
  const airBall = P(AB, tuck(1.25), torso({}, 40, 0, 0.2), arm('L', [0.2, -0.6, 0.7], [-0.3, 0.6, 0.5]), arm('R', [-0.2, -0.6, 0.7], [0.3, 0.6, 0.5]));
  const side = P(torso(feetAt([0, 0, 0.02], [0, 0, -0.08], [0, -0.06, -0.08]), -16, -30), { r: { head: [10, 20, 0] } },
    arm('L', [0.3, -0.5, 0.6], [-0.4, 0.4, 0.6]), arm('R', [-0.3, -0.7, -0.3], [0, -0.3, 1]));
  add('spot', [{ t: 0, pose: G }, { t: 4, pose: side, e: E.out3 }, { t: 18, pose: side }, { t: 28, pose: G, e: E.backS }], 28);
  add('rollF', [{ t: 0, pose: G }, { t: 4, pose: ball, e: E.out3 }, { t: 22, pose: ball }, { t: 30, pose: G, e: E.backS }], 30, false, [{ from: 3, to: 22, axis: [1, 0, 0], turns: 1, e: E.io }]);
  add('rollB', [{ t: 0, pose: G }, { t: 4, pose: ball, e: E.out3 }, { t: 22, pose: ball }, { t: 30, pose: G, e: E.backS }], 30, false, [{ from: 3, to: 22, axis: [1, 0, 0], turns: -1, e: E.io }]);
  add('adodge', [{ t: 0, pose: AB }, { t: 4, pose: airBall, e: E.out3 }, { t: 22, pose: airBall }, { t: 34, pose: AB, e: E.io }], 34, false, [{ from: 2, to: 24, axis: [0, 1, 0], turns: 1, e: E.io3 }]);

  // ---------------------------------------------------------------- ledge
  const hW = physH * 1.1;
  const lz = (physW * 0.45) / hW, ly = 0.72 / 1.1;
  const hang = P({ r: legless }, torso({}, -6, 0, 0.3), { r: { head: [-24, 0, 0], neck: [-10, 0, 0] }, hips: [0, 0, -0.02] },
    { hands: { L: [0.09, ly + 0.01, lz - 0.01], R: [-0.09, ly + 0.01, lz - 0.01] }, pole: { elbow: [0.8, -0.4, -0.3] } },
    { r: { thighL: [-14, 0, 4], shinL: [18, 0, 0], thighR: [4, 0, -4], shinR: [26, 0, 0], footL: [30, 0, 0], footR: [36, 0, 0] } });
  add('ledge', [{ t: 0, pose: P(hang, { hips: [0, 0.04, 0] }) }, { t: 6, pose: hang, e: E.back }], 6);
  const pull = P(torso({ r: legless }, 25, 0, 0.6), { hands: { L: [0.1, 0.3, lz], R: [-0.1, 0.3, lz] }, pole: { elbow: [0.6, 0.2, -1] } },
    { r: { thighL: [-90, 0, 6], shinL: [120, 0, 0], thighR: [-30, 0, -6], shinR: [80, 0, 0] } });
  const knee = torso(feetAt([0, 0.16, 0.1], [0, 0, -0.12], [0, -0.16, 0.03]), 30, 0);
  add('ledgeup', [{ t: 0, pose: hang }, { t: 9, pose: pull, e: E.out3 }, { t: 18, pose: knee, e: E.io }, { t: 30, pose: G, e: E.backS }], 30);
  add('ledgeroll', [{ t: 0, pose: hang }, { t: 8, pose: pull, e: E.out3 }, { t: 14, pose: ball, e: E.io }, { t: 32, pose: ball }, { t: 40, pose: G, e: E.backS }], 40, false, [{ from: 10, to: 32, axis: [1, 0, 0], turns: 1, e: E.io }]);

  // ---------------------------------------------------------------- damage
  const flinch = P(torso(feetAt([0, 0, 0.03], [0, 0, -0.06], [0, -0.05, -0.04]), -24, -10, 0.1), { r: { head: [-18, 10, 0] } },
    arm('L', [0.6, 0.2, -0.6], [0.4, 0.5, -0.5]), arm('R', [-0.6, 0.1, -0.7], [-0.4, 0.4, -0.6]));
  add('hurtG', [{ t: 0, pose: flinch }, { t: 4, pose: flinch }, { t: 30, pose: P(G, { r: { head: [-6, 0, 0] } }), e: E.io }], 30);
  const flinchA = P(fallB, torso({}, -28, -10, 0.1), { r: { head: [-22, 10, 0], thighL: [-30, 0, 10], shinL: [50, 0, 0], thighR: [10, 0, -10], shinR: [30, 0, 0] } },
    arm('L', [0.6, 0.4, -0.5], [0.4, 0.7, -0.4]), arm('R', [-0.6, 0.3, -0.6], [-0.4, 0.7, -0.5]));
  add('hurtA', [{ t: 0, pose: flinchA }, { t: 40, pose: P(flinchA, { r: { head: [-8, 0, 0] } }), e: E.io }], 40);
  const tumble = P(airBall, { r: { head: [-30, 0, 0] } }, arm('L', [0.9, 0.3, -0.1], [0.8, 0.5, 0.2]), arm('R', [-0.9, 0.2, 0.1], [-0.7, 0.6, -0.2]),
    { r: { thighL: [-40, 0, 25], shinL: [60, 0, 0], thighR: [15, 0, -20], shinR: [40, 0, 0] } });
  add('tumble', [{ t: 0, pose: tumble }], 1);
  const lieY = -(rig.bind.get('hips')!.y / H) + 0.08;
  const lying = P({ r: legless }, { root: [-88, 0, 0], hips: [0, lieY, 0] }, { r: { head: [12, 25, 0], neck: [6, 0, 0], thighL: [-8, 0, 10], shinL: [14, 0, 0], thighR: [-30, 0, -6], shinR: [60, 0, 0] } },
    arm('L', [0.95, 0, -0.1], [0.8, 0.3, 0.4]), arm('R', [-0.9, 0.2, 0.2], [-0.7, 0.2, 0.6]));
  add('down', [{ t: 0, pose: P(lying, { root: [-70, 0, 0], hips: [0, lieY + 0.05, 0] }) }, { t: 5, pose: lying, e: E.backS }], 5);
  const sitUp = P(lying, { root: [-40, 0, 0], hips: [0, lieY + 0.05, 0.05] }, torso({}, 30, 0, 0.5), arm('L', [0.4, -0.9, -0.2], [0.1, -1, 0]), arm('R', [-0.4, -0.9, -0.2], [-0.1, -1, 0]));
  add('getup', [{ t: 0, pose: lying }, { t: 10, pose: sitUp, e: E.out3 }, { t: 18, pose: P(crouch), e: E.io }, { t: 30, pose: G, e: E.backS }], 30);
  add('getroll', [{ t: 0, pose: lying }, { t: 8, pose: ball, e: E.out3 }, { t: 24, pose: ball }, { t: 30, pose: G, e: E.backS }], 30, false, [{ from: 6, to: 24, axis: [1, 0, 0], turns: 1, e: E.io }]);
  add('tech', [{ t: 0, pose: ball }, { t: 14, pose: ball }, { t: 22, pose: G, e: E.backS }], 22, false, [{ from: 0, to: 14, axis: [1, 0, 0], turns: 1, e: E.out }]);
  add('sbreak', [{ t: 0, pose: P(flinchA, { r: { head: [-40, 0, 0] } }, arm('L', [0.5, 0.9, 0], [0.3, 1, 0]), arm('R', [-0.5, 0.9, 0], [-0.3, 1, 0])) }], 1);
  const dz = (k: number) => P(torso(feetAt([0, 0, 0.03], [0, 0, -0.03], [0, -0.09, 0]), 20, 0, 0), { root: [0, 0, 7 * k], r: { head: [26, 10 * k, 14 * k], neck: [10, 0, 0] } },
    arm('L', [0.2, -1, 0.15], [0.1, -1, 0.3]), arm('R', [-0.2, -1, 0.15], [-0.1, -1, 0.3]));
  add('dizzy', [{ t: 0, pose: dz(1) }, { t: 40, pose: dz(-1) }], 80, true);
  add('sleep', [{ t: 0, pose: P(dz(0), { r: { head: [40, 0, 10] } }) }, { t: 60, pose: P(dz(0), { r: { head: [34, 0, 8] }, hips: [0, -0.1, 0] }) }], 120, true);
  add('parried', [{ t: 0, pose: P(flinch, arm('L', [0.4, 0.9, -0.2], [0.2, 1, -0.2]), arm('R', [-0.4, 0.9, -0.2], [-0.2, 1, -0.2])) }, { t: 20, pose: G, e: E.io3 }], 20);
  const grabbed = P(fallB, torso({}, -10, 0, 0), { r: { head: [-25, 0, 0], thighL: [-10, 0, 6], shinL: [30, 0, 0], thighR: [5, 0, -6], shinR: [20, 0, 0] } },
    { hands: { L: [0.06, 0.78, 0.1], R: [-0.06, 0.76, 0.1] }, pole: { elbow: [1, 0, -0.2] } });
  add('grabbed', [{ t: 0, pose: grabbed }, { t: 10, pose: P(grabbed, { r: { thighL: [-30, 0, 6], shinL: [50, 0, 0] } }) }], 20, true);

  // ---------------------------------------------------------------- grab hold, taunts, presentation
  const hold = P(torso(G, 8, 0), { hands: { L: [0.07, 0.55, 0.24], R: [-0.07, 0.53, 0.25] }, pole: { elbow: [0.8, -0.6, 0] } });
  add('grabhold', [{ t: 0, pose: hold }, { t: 20, pose: P(hold, { hips: [0, hip0[1] - 0.01, 0] }) }], 40, true);
  const tauntP = taunt();
  add('taunt', [{ t: 0, pose: G }, { t: 12, pose: tauntP[0], e: E.out3 }, { t: 22, pose: tauntP[1], e: E.back }, { t: 46, pose: tauntP[1] }, { t: 60, pose: G, e: E.io3 }], 60);
  add('victory', [{ t: 0, pose: G }, { t: 16, pose: tauntP[0], e: E.out3 }, { t: 30, pose: tauntP[1], e: E.back }], 30);
  const kneel = P(torso(feetAt([0, 0, 0.12], [0, 0.03, -0.2], [0, -0.27, -0.02], { r: { footR: [60, 0, 0] } }), 30, 0, 0), { r: { head: [30, 0, 0] } },
    arm('L', [0.3, -0.6, 0.6], [0, -0.8, 0.5]), arm('R', [-0.3, -0.9, 0.2], [0, -1, 0.1]));
  add('defeat', [{ t: 0, pose: G }, { t: 30, pose: kneel, e: E.io3 }], 30);
  const landed = P(torso(feetAt([0, 0, 0.1], [0, 0.02, -0.16], [0, -0.22, 0]), 40, 0, 0.3), { r: { head: [20, 0, 0] } },
    arm('R', [-0.3, -0.8, 0.5], [0, -1, 0.3]), arm('L', [0.5, -0.4, -0.4], [0.3, -0.2, -0.8]));
  add('entrance', [{ t: 0, pose: landed }, { t: 14, pose: landed }, { t: 34, pose: torso(G, -8, 0), e: E.io3 }, { t: 50, pose: G, e: E.io }], 50);

  // ---------------------------------------------------------------- attacks
  const attacks: (Clip | undefined)[] = MOVE_IDS.map((id) => {
    const md = char.moves[id];
    if (!md) return undefined;
    try { return attackClip(id, md); } catch (e) { console.warn('anim', char.id, id, e); return undefined; }
  });

  return { fam, clips, attacks, stride: { walk: 0.12 * stanceW * (light ? 0.9 : 1.1) * 4, run: 0.2 * stanceW * 4 } };

  // ================================================================= helpers using the closure
  function taunt(): [PoseSpec, PoseSpec] {
    if (fam === 'heavy') {
      const up = P(torso(G, -14, 0), arm('R', [-0.15, 1, 0.1], [0, 1, 0.1], [0, 1, 0.15]), { grip: twoH ? 0.12 : 0 });
      return [P(torso(G, 10, 0), arm('R', [-0.3, -0.8, 0.4], [0, -0.6, 0.8], [0, -0.3, 1])), up];
    }
    if (fam === 'blade' || fam === 'pole') {
      const salute = P(torso(G, -6, 10), arm('R', [-0.2, -0.2, 0.9], [0.4, 0.9, 0.2], [0, 1, 0]), arm('L', [0.4, -0.9, -0.1], [0.2, -0.9, -0.3]));
      return [P(G, arm('R', [-0.5, 0.3, 0.6], [-0.3, 0.7, 0.4], [0.3, 0.8, -0.5])), salute];
    }
    if (fam === 'caster') {
      const raise = P(torso(G, -16, 0), arm('L', [0.45, 0.85, 0.2], [0.2, 1, 0.1]), arm('R', [-0.45, 0.85, 0.2], [-0.2, 1, 0.1]));
      return [P(G, arm('L', [0.3, -0.3, 0.9], [0, 0.6, 1]), arm('R', [-0.3, -0.3, 0.9], [0, 0.6, 1])), raise];
    }
    // fist / kick / beasts: roar with chest out, arms spread
    const roar = P(torso(G, -20, 0, 0.2), { r: { head: [-24, 0, 0] } }, arm('L', [0.9, 0.2, 0.2], [0.6, 0.7, 0.2]), arm('R', [-0.9, 0.2, 0.2], [-0.6, 0.7, 0.2]));
    return [P(torso(G, 20, 0), arm('L', [0.3, -0.5, 0.8], [-0.6, 0.3, 0.6]), arm('R', [-0.3, -0.5, 0.8], [0.6, 0.3, 0.6])), roar];
  }

  function strikeFor(id: MoveId, md: MoveDesign): Strike {
    const tags = md.tags ?? [];
    const grounded = !['nair', 'fair', 'bair', 'uair', 'dair'].includes(id);
    const big = id.endsWith('smash') || id === 'super';
    const k = big ? 1.25 : 1;
    // ---------- generic arm verbs (right = weapon hand, near the camera)
    const blade = (b: V | undefined) => (armed ? b : undefined);
    const chop = (low = 0): Strike => ({
      A: P(arm('R', [-0.25, 0.9, -0.35], [-0.1, 0.55, -0.85], blade([0, 0.2, -1])), torso({}, -12 * k, -10 * k)),
      S: P(arm('R', [-0.12, -0.1 - low, 1], [0, -0.35 - low, 1], blade([0, -0.45 - low, 1])), torso({}, 16 * k, 8)),
      F: P(arm('R', [-0.18, -0.75, 0.6], [0, -0.95, 0.35], blade([0, -0.9, 0.35])), torso({}, 24 * k, 10)),
    });
    const sweep = (h = 0): Strike => ({
      A: P(arm('R', [-0.75, 0.15 + h, -0.65], [-0.4, 0.1 + h, -0.9], blade([-0.35, 0.1, -1])), torso({}, 0, -30 * k)),
      S: P(arm('R', [-0.25, 0.05 + h, 1], [0.1, h, 1], blade([0.2, 0, 1])), torso({}, 6, 18 * k)),
      F: P(arm('R', [0.45, 0 + h, 0.85], [0.9, h, 0.35], blade([1, -0.05, 0.1])), torso({}, 8, 36 * k)),
    });
    const thrust = (S: 'L' | 'R' = 'R', h = 0.05): Strike => ({
      A: P(arm(S, [-0.25, -0.45, -0.85], [0.05, 0.1, 1], blade([0, 0.05, 1])), torso({}, 0, (S === 'R' ? -22 : 16) * k)),
      S: P(arm(S, [-0.06, h, 1], [0.02, h, 1], blade([0, h, 1])), torso({}, 8, (S === 'R' ? 20 : -14) * k)),
      F: P(arm(S, [-0.08, h - 0.05, 1], [0, h - 0.1, 1], blade([0, h - 0.12, 1])), torso({}, 10, (S === 'R' ? 22 : -16) * k)),
    });
    const rising = (): Strike => ({
      A: P(arm('R', [-0.3, -0.9, -0.2], [-0.1, -0.7, 0.6], blade([0, -0.4, -1])), torso({}, 16, -10)),
      S: P(arm('R', [-0.15, 0.95, 0.35], [-0.05, 1, 0.1], blade([0, 1, -0.05])), torso({}, -14, 6)),
      F: P(arm('R', [-0.1, 0.8, -0.45], [0, 0.55, -0.85], blade([0, 0.35, -1])), torso({}, -20, 8)),
    });
    const uppercut = (): Strike => ({
      A: P(arm('R', [-0.3, -0.9, -0.3], [0, 0.4, 1]), torso({}, 22, -14)),
      S: P(arm('R', [-0.15, 0.9, 0.4], [0, 1, 0.1]), torso({}, -18, 12)),
      F: P(arm('R', [-0.12, 0.95, 0.2], [0, 1, -0.1]), torso({}, -22, 14)),
    });
    const lowSweep = (): Strike => ({
      A: P(arm('R', [-0.5, -0.5, -0.7], [-0.2, -0.3, -1], blade([0, -0.2, -1])), torso({}, 20, -20)),
      S: P(arm('R', [-0.2, -0.65, 0.75], [0, -0.35, 1], blade([0, -0.25, 1])), torso({}, 30, 14)),
      F: P(arm('R', [0.35, -0.7, 0.6], [0.8, -0.3, 0.5], blade([0.9, -0.2, 0.3])), torso({}, 30, 28)),
    });
    const palm = (both = true, up = 0): Strike => {
      const a = (S: 'L' | 'R', x: V, y: V) => arm(S, x, y);
      return {
        A: P(a('R', [-0.35, -0.3, -0.8], [0, 0.5, 0.8]), both ? a('L', [-0.35, -0.3, -0.8], [0, 0.5, 0.8]) : {}, torso({}, -8, -18), { r: { handR: [-50, 0, 0], handL: [-50, 0, 0] } }),
        S: P(a('R', [-0.15, 0.1 + up, 1], [0, 0.15 + up, 1]), both ? a('L', [-0.15, 0.05 + up, 1], [0, 0.1 + up, 1]) : {}, torso({}, 10, 12), { r: { handR: [-70, 0, 0], handL: [-70, 0, 0] } }),
        F: P(a('R', [-0.18, 0.05 + up, 1], [0, 0.1 + up, 1]), both ? a('L', [-0.18, 0 + up, 1], [0, 0.05 + up, 1]) : {}, torso({}, 12, 14), { r: { handR: [-70, 0, 0], handL: [-70, 0, 0] } }),
      };
    };
    const slam = (): Strike => {
      const c = chop(0.45);
      return { A: P(c.A, torso({}, -10, 0)), S: P(c.S, torso({}, 18, 0)), F: P(c.F, torso({}, 14, 0)), body: 'lunge' };
    };
    const backSlash = (): Strike => ({
      A: P(arm('R', [-0.4, 0.3, 0.8], [0.3, 0.4, 0.8], blade([0.5, 0.3, 0.8])), torso({}, 0, 20)),
      S: P(arm('R', [-0.4, 0, -1], [-0.2, 0, -1], blade([-0.1, 0, -1])), torso({}, -6, -36)),
      F: P(arm('R', [-0.2, -0.3, -1], [0.1, -0.3, -1], blade([0.3, -0.4, -0.9])), torso({}, -8, -42)),
    });
    const kick = (dir: 'F' | 'U' | 'B' | 'D' | 'low', S: 'L' | 'R' = 'R'): Strike => {
      const T: Record<string, [V, V, V, V]> = {
        // chamber thigh, chamber shin, extended thigh, extended shin
        F: [[0, -0.1, 1], [0, -1, 0.1], [0, 0.05, 1], [0, 0.08, 1]],
        U: [[0, 0.2, 1], [0, -0.6, 0.6], [0, 0.85, 0.5], [0, 1, 0.25]],
        B: [[0, -0.4, 0.6], [0, -0.5, -0.8], [0, 0.15, -1], [0, 0.2, -1]],
        D: [[0, 0.2, 0.9], [0, -0.7, 0.5], [0, -1, 0.15], [0, -1, 0]],
        low: [[0, -0.6, 0.6], [0, -1, -0.2], [0, -0.45, 0.9], [0, -0.3, 1]],
      };
      const [tc, sc, te, se] = T[dir];
      const lean = dir === 'B' ? 30 : dir === 'U' ? -18 : dir === 'D' ? 6 : -12;
      return {
        A: P(leg(S, tc, sc), torso({}, lean * 0.6, 0), guardArms()),
        S: P(leg(S, te, se), torso({}, lean, dir === 'F' ? 10 : 0), guardArms(), { r: { ['foot' + S]: [dir === 'F' ? 40 : 30, 0, 0] } }),
        F: P(leg(S, vadd(te, [0, -0.1, 0]), vadd(se, [0, -0.15, 0])), torso({}, lean, 0), guardArms()),
        body: grounded ? 'stand' : 'air',
      };
    };
    const twoArmsDown = (): Strike => ({
      A: P(arm('R', [-0.4, 0.9, -0.2], [-0.1, 0.8, -0.6]), arm('L', [0.4, 0.9, -0.2], [0.1, 0.8, -0.6]), torso({}, -16, 0)),
      S: P(arm('R', [-0.2, -0.75, 0.6], [0, -1, 0.2]), arm('L', [0.2, -0.75, 0.6], [0, -1, 0.2]), torso({}, 34, 0)),
      F: P(arm('R', [-0.25, -0.8, 0.5], [0, -1, 0.15]), arm('L', [0.25, -0.8, 0.5], [0, -1, 0.15]), torso({}, 38, 0)),
      body: 'crouch',
    });
    const spinOut = (): Strike => ({
      A: P(arm('R', [-0.9, 0.1, -0.2], [-1, 0, -0.1], blade([-1, 0, 0.2])), arm('L', [0.9, 0.1, -0.2], [1, 0, -0.1]), torso({}, 6, -30)),
      S: P(arm('R', [-1, 0.05, 0.15], [-1, 0.05, 0.2], blade([-1, 0, 0.3])), arm('L', [1, 0.05, 0.15], [1, 0.05, 0.2]), torso({}, 0, 10)),
      F: P(arm('R', [-1, 0, 0.2], [-1, 0, 0.3], blade([-1, -0.1, 0.4])), arm('L', [1, 0, 0.2], [1, 0, 0.3]), torso({}, 0, 20)),
      spin: { axis: [0, 1, 0], turns: 1, at: 'active' },
    });
    const reach = (): Strike => ({
      A: P(arm('R', [-0.3, -0.4, -0.6], [0, 0.2, 1]), arm('L', [0.3, -0.4, -0.6], [0, 0.2, 1]), torso({}, -4, -10)),
      S: P(arm('R', [-0.1, 0.0, 1], [0.05, 0.05, 1]), arm('L', [0.1, 0.0, 1], [-0.05, 0.05, 1]), torso({}, 14, 0), { r: { handR: [-30, 0, 0], handL: [-30, 0, 0] } }),
      F: P(arm('R', [-0.12, -0.05, 1], [0.1, 0, 1]), arm('L', [0.12, -0.05, 1], [-0.1, 0, 1]), torso({}, 16, 0)),
      body: 'lunge',
    });
    const guardArms = (): PoseSpec => armed ? {} : P(arm('L', [0.35, -0.4, 0.8], [-0.2, 0.7, 0.6]), arm('R', [-0.35, -0.4, 0.8], [0.2, 0.7, 0.6]));
    const caster = fam === 'caster' || (fam === 'pole' && guard === 'caster');

    // ---------- slot → verb, by family
    switch (id) {
      case 'jab1': return armed ? shrink(thrust('R', 0.08), 0.7) : fam === 'kick' ? kick('F', 'L') : thrust(caster ? 'R' : 'L', 0.12);
      case 'jab2': return armed ? shrink(sweep(0.05), 0.7) : fam === 'kick' ? kick('F') : thrust('R', 0.12);
      case 'jab3': return fam === 'kick' ? kick('U') : fam === 'fist' ? uppercut() : armed ? chop() : palm(true);
      case 'ftilt': return fam === 'kick' ? kick('F') : armed ? (fam === 'pole' ? lunge(thrust()) : sweep()) : caster ? palm(false) : lunge(thrust('R', 0.08));
      case 'utilt': return fam === 'kick' ? kick('U') : armed ? rising() : uppercut();
      case 'dtilt': return crouchy(fam === 'kick' || fam === 'fist' && guard !== 'beast' ? kick('low') : lowSweep());
      case 'dash': return lunge(fam === 'kick' ? kick('F') : armed ? (fam === 'heavy' ? sweep() : thrust()) : shoulder());
      case 'fsmash': return lunge(fam === 'heavy' ? slam() : fam === 'blade' ? chop() : fam === 'pole' ? thrust() : fam === 'kick' ? kick('F') : caster ? palm(true) : thrust('R', 0.05), 1.3);
      case 'usmash': return fam === 'kick' ? kick('U') : armed ? rising() : caster ? palm(true, 1.2) : uppercut();
      case 'dsmash': return crouchy(fam === 'heavy' || !armed ? twoArmsDown() : { ...lowSweep(), spin: { axis: [0, 1, 0], turns: 1, at: 'active' } });
      case 'nair': return air(fam === 'kick' || fam === 'fist' ? { ...kick('F'), A: P(tuck(1)), body: 'air' } : spinOut());
      case 'fair': return air(fam === 'kick' ? kick('F') : armed || guard === 'beast' ? chop() : thrust('R', 0.1));
      case 'bair': return air(armed ? backSlash() : kick('B'));
      case 'uair': return air({ ...(fam === 'kick' ? kick('U') : armed ? rising() : uppercut()), spin: light ? { axis: [1, 0, 0], turns: -1, at: 'whole' } : undefined });
      case 'dair': return air(fam === 'kick' || fam === 'fist' ? kick('D') : armed ? stabDown() : twoArmsDown());
      case 'nspec': return caster ? palm(true) : tags.includes('projectile') ? palm(!armed) : armed ? thrust() : palm(true);
      case 'sspec': return lunge(caster ? palm(true) : armed ? thrust() : fam === 'kick' ? kick('F') : thrust('R', 0.05), 1.2);
      case 'uspec': return { ...(caster ? palm(true, 1.4) : armed ? rising() : fam === 'kick' ? kick('U') : uppercut()), body: 'rise', spin: light ? { axis: [1, 0, 0], turns: 1, at: 'active' } : undefined };
      case 'dspec': return tags.includes('counter') ? counter() : caster ? palm(true, -0.6) : fam === 'heavy' ? slam() : crouchy(twoArmsDown());
      case 'super': return { ...(fam === 'heavy' ? slam() : armed ? chop() : caster ? palm(true, 0.4) : twoArmsDown()), A: P(arm('R', [-0.4, 0.9, 0.1], [-0.2, 1, 0.1], blade([0, 1, 0.1])), arm('L', [0.4, 0.9, 0.1], [0.2, 1, 0.1]), torso({}, -22, 0)) };
      case 'grab': return reach();
      case 'pummel': return { A: P(torso({}, -6, 0)), S: P(torso({}, 18, 0), { r: { head: [20, 0, 0] } }), F: P(torso({}, 14, 0)) };
      case 'fthrow': return lunge({ A: P(reach().S, torso({}, -10, -30)), S: P(reach().S, torso({}, 20, 20)), F: P(reach().F, torso({}, 22, 25)) });
      case 'bthrow': return { A: P(reach().S, torso({}, 0, 40)), S: P(arm('R', [-0.4, 0.1, -1], [-0.3, 0.1, -1]), arm('L', [0.4, 0.1, -1], [0.3, 0.1, -1]), torso({}, -10, -70)), F: P(arm('R', [-0.5, 0, -1], [-0.3, 0, -1]), torso({}, -10, -60)), body: 'lunge' };
      case 'uthrow': return { A: P(reach().S, torso({}, 14, 0)), S: P(arm('R', [-0.2, 1, 0.1], [0, 1, 0.1]), arm('L', [0.2, 1, 0.1], [0, 1, 0.1]), torso({}, -16, 0)), F: P(arm('R', [-0.2, 0.95, 0.2], [0, 1, 0.2]), arm('L', [0.2, 0.95, 0.2], [0, 1, 0.2]), torso({}, -18, 0)) };
      case 'dthrow': return crouchy(twoArmsDown());
    }
    return thrust();

    function lunge(s: Strike, extra = 1): Strike { return { ...s, body: s.body === 'air' ? 'air' : 'lunge', S: P(s.S, torso({}, 6 * extra, 0)) }; }
    function crouchy(s: Strike): Strike { return { ...s, body: 'crouch' }; }
    function air(s: Strike): Strike { return { ...s, body: 'air' }; }
    function shrink(s: Strike, f: number): Strike { void f; return s; }
    function shoulder(): Strike {
      return { A: P(torso({}, 10, -20), arm('R', [-0.4, -0.7, -0.4], [0.3, 0.4, 0.8])), S: P(torso({}, 30, 30), arm('R', [-0.3, -0.6, 0.6], [0.6, 0.4, 0.6]), arm('L', [0.6, -0.6, -0.4], [0.2, -0.2, -0.9])), F: P(torso({}, 28, 30)) };
    }
    function stabDown(): Strike {
      return {
        A: P(arm('R', [-0.3, 0.6, 0.6], [-0.1, 0.9, 0.3], blade([0, 0.9, 0.3])), tuck(1)),
        S: P(arm('R', [-0.15, -0.8, 0.5], [0, -1, 0.15], blade([0, -1, 0.05])), torso({}, 24, 0), { r: { thighL: [-10, 0, 8], shinL: [20, 0, 0], thighR: [10, 0, -8], shinR: [20, 0, 0] } }),
        F: P(arm('R', [-0.15, -0.85, 0.45], [0, -1, 0.1], blade([0, -1, 0])), torso({}, 26, 0), { r: { thighL: [-10, 0, 8], shinL: [20, 0, 0], thighR: [10, 0, -8], shinR: [20, 0, 0] } }),
      };
    }
    function counter(): Strike {
      const pose = armed ? arm('R', [-0.3, 0.1, 0.9], [0.6, 0.6, 0.4], [0.4, 1, 0]) : P(arm('L', [0.3, -0.1, 0.9], [-0.6, 0.6, 0.4]), arm('R', [-0.3, -0.1, 0.9], [0.6, 0.6, 0.4]));
      return { A: P(pose, torso({}, 10, 10)), S: P(pose, torso({}, 14, 12)), F: P(arm('R', [-0.2, 0.2, 1], [0.1, 0.3, 1], armed ? [0, 0.3, 1] : undefined), torso({}, 16, 18)), body: 'crouch' };
    }
  }

  function attackClip(id: MoveId, md: MoveDesign): Clip {
    const s0 = strikeFor(id, md);
    const s = md.startup, a = Math.max(1, ci >= 0 ? poseActive(ci, MOVE_IDS.indexOf(id)) : md.active), e = Math.max(4, md.endlag);
    const tags = md.tags ?? [];
    const air = s0.body === 'air' || ['nair', 'fair', 'bair', 'uair', 'dair'].includes(id);
    const base = air ? AB : id === 'pummel' || id.endsWith('throw') ? hold : G;
    let body: PoseSpec = base;
    if (s0.body === 'lunge') body = lungeT;
    else if (s0.body === 'crouch') body = torso(crouchB, 18, 0);
    else if (s0.body === 'air') body = AB;
    else if (s0.body === 'rise') body = RISE;
    const grip = twoH && armed ? { grip: 0.11 } : {};
    const A = P(base === AB ? AB : G, s0.A, grip);
    const Sx = P(body, s0.S, grip), F = P(body, s0.F, grip);
    const settle = P(body, s0.F, grip);
    const heavy = wgt;
    let tA = Math.max(1, Math.round(s * (0.5 + heavy * 0.2)));
    if (tags.includes('charge')) tA = Math.max(1, s - 3); // the sim holds the move here while charging
    if (tA >= s) tA = Math.max(0.5, s - 1);
    const keys: KeyDef[] = [{ t: 0, pose: base }, { t: tA, pose: A, e: E.io3 }, { t: s, pose: Sx, e: E.in }];
    if (tags.includes('multihit') && a >= 8) {
      for (let t = s + 4, i = 0; t < s + a; t += 4, i++) keys.push({ t, pose: i % 2 ? Sx : F, e: E.io });
    }
    keys.push({ t: s + a, pose: F, e: E.out });
    keys.push({ t: s + a + Math.round(e * (0.3 + heavy * 0.15)), pose: settle, e: E.out });
    keys.push({ t: s + a + e, pose: base, e: E.io3 });
    const spins: Spin[] = [];
    if (s0.spin) {
      const from = s0.spin.at === 'whole' ? tA : s - 1;
      const to = s0.spin.at === 'whole' ? s + a + Math.round(e * 0.5) : s + a;
      spins.push({ from, to, axis: s0.spin.axis, turns: s0.spin.turns, e: s0.spin.e ?? E.out3 });
    }
    return new Clip(rig, keys, s + a + e, false, spins);
  }
}
