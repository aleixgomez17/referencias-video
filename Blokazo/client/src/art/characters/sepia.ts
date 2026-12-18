// SEPIA — La Asesina de la Tinta. Lithe assassin whose hood opens into six tentacles at her back,
// dark leather armour with suckers, a mother-of-pearl half mask and two curved daggers.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, norm, rigCurve, tube, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

const TENT: [number, number, number][] = [[0.07, 0.1, 0.0], [0.11, 0.0, -0.4], [0.08, -0.12, -0.75]];

export const sepiaArt: ArtDef = {
  id: 'sepia', v: 1,
  prop: { height: 1.95, head: 0.16, shoulder: 0.1, hip: 0.05, leg: 0.5, arm: 0.44 },
  zones: {
    leather: { color: 0x2a1a3a, color2: 0x14101e, pattern: 'leather', rough: 0.5, wear: 0.6 },
    skin: { color: 0xd9b8a0, color2: 0xb08878, pattern: 'skin', rough: 0.5, sss: 0.5 },
    ink: { color: 0x4a1a4a, color2: 0x7a2a5a, pattern: 'gel', scale: 1.4, rough: 0.2, sss: 0.6, emissive: 0xb07bff, glow: 0.35 },
    sucker: { color: 0xd9a0b8, color2: 0x7a2a5a, pattern: 'plain', rough: 0.3, sss: 0.5 },
    nacre: { color: 0xe8e0f0, color2: 0x5ad6c8, pattern: 'chitin', rough: 0.15 },
    steel: { color: 0x8890a6, pattern: 'metal', rough: 0.22, metal: 1, wear: 0.4 },
    violet: { color: 0x7a2a5a, color2: 0x3a1a3a, pattern: 'cloth', rough: 0.7 },
    hair: { color: 0x1a1020, color2: 0x4a2a5a, pattern: 'fur', scale: 1.6, rough: 0.45 },
    glow: { color: 0xb07bff, emissive: 0xb07bff, glow: 2.4, flow: 1.5 },
    lip: { color: 0x8a5a6a, pattern: 'skin', rough: 0.4, sss: 0.4 },
  },
  rig: (sk) => {
    const H = headPts(sk);
    for (let i = 0; i < 3; i++) for (const sd of [1, -1]) {
      const [x, y, z] = TENT[i];
      const S = sd > 0 ? 'L' : 'R';
      const root = H.at(sd * 0.2, 0.62 - i * 0.18, -0.38);
      const p = (dx: number, dy: number, dz: number): V3 => add(root, [sd * dx * sk.H, dy * sk.H, dz * sk.H]);
      rigCurve(sk, `t${i}${S}`, 'neck', root, p(x * 0.6 + 0.03, -0.12 - i * 0.04, -0.12), p(x * 0.9 + 0.05, -0.42 - i * 0.03, -0.22 + i * 0.05), 5);
    }
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'leather', fem: 1, bust: 0.75, muscle: 0.85, chest: 0.92, waist: 0.82, hand: 'grip', handZone: 'leather', foot: 'boot', footZone: 'leather', defn: 0.2, handS: 1.2 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // corset with violet trim, sucker rows down the front
    s.box('spine', add(sp, [0, 0.03 * u, 0.012 * u]), [0.12 * u, 0.13 * u, 0.1 * u], 0.07 * u, 'violet', { k: 0.012 * u });
    for (let i = 0; i < 5; i++) s.sym(() => s.sph('spine', add(sp, [0.03 * u, 0.1 * u - i * 0.05 * u, 0.105 * u]), 0.013 * u, 'sucker', { k: 0.004 * u }));
    s.tor('hips', add(hp, [0, 0.03 * u, 0]), 0.13 * u, 0.012 * u, 'steel', { k: 0.006 * u });
    // tasset tails
    s.box('hips', add(hp, [0, -0.2 * u, -0.12 * u]), [0.09 * u, 0.2 * u, 0.01 * u], 0.008 * u, 'violet', { k: 0.01 * u, rot: [12, 0, 0] });
    s.sym(() => {
      s.box('hips', add(hp, [0.1 * u, -0.15 * u, 0.04 * u]), [0.012 * u, 0.15 * u, 0.06 * u], 0.008 * u, 'violet', { k: 0.008 * u, rot: [0, 0, 8] });
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.4), lerp(E, W, 0.95), 0.042 * u, 0.036 * u, 'violet', { k: 0.006 * u });
      for (let i = 0; i < 3; i++) s.sph('foreL', add(lerp(E, W, 0.5 + i * 0.15), [0, 0.035 * u, 0]), 0.01 * u, 'sucker', { k: 0.004 * u });
      // thigh straps with throwing knives
      const T = sk.p('thighL'), K = sk.p('shinL');
      s.tor('thighL', lerp(T, K, 0.4), 0.075 * u, 0.008 * u, 'steel', { k: 0.004 * u });
    });
    // hood around the head (part of the body piece, skinned to neck/chest)
    const H = headPts(sk), at = H.at, hl = H.hl;
    s.ell('neck', at(0, 0.45, -0.18), [0.4 * hl, 0.5 * hl, 0.45 * hl], 'ink', { k: 0.04 * u });
    s.ell('neck', at(0, 0.5, 0.22), [0.33 * hl, 0.46 * hl, 0.38 * hl], 'ink', { op: 'sub', k: 0.03 * u });
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.85, brow: 0.7, nose: 0.75, cheek: 1.1 }, () => {
      // nacre half-mask over the lower face
      s.ell('head', at(0, 0.27, 0.2), [0.29 * hl, 0.2 * hl, 0.24 * hl], 'nacre', { k: 0.015 * hl });
      s.box('head', at(0, 0.27, 0.44), [0.08 * hl, 0.005 * hl, 0.03 * hl], 0.003 * hl, 'glow', { k: 0.006 * hl });
      s.ell('head', at(0, 0.72, -0.08), [0.33 * hl, 0.33 * hl, 0.38 * hl], 'hair', { k: 0.03 * hl });
      s.cap('head', at(0.0, 1.0, 0.12), at(0.22, 0.68, 0.32), 0.07 * hl, 0.012 * hl, 'hair', { k: 0.03 * hl });
      s.cap('head', at(-0.05, 0.98, 0.15), at(-0.28, 0.6, 0.27), 0.065 * hl, 0.01 * hl, 'hair', { k: 0.03 * hl });
    });
    // six tentacles from the hood
    s.piece('tentacles', 0.0055 * u, () => {
      for (let i = 0; i < 3; i++) for (const S of ['L', 'R']) {
        const pre = `t${i}${S}`;
        tube(s, sk, pre, 5, (0.05 - i * 0.008) * u, 0.012 * u, 'ink', { tip: 0.08 * u, k: 0.02 * u, extra: (j, a, bb, r) => {
          const m = lerp(a, bb, 0.5), d = norm([bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]]);
          s.sph(pre + j, add(m, [d[1] * r * 0.7, -d[0] * r * 0.7, 0]), r * 0.45, 'sucker', { k: r * 0.3 });
        } });
      }
    });
    // twin curved daggers
    const dagger = (bone: string) => () => {
      s.cyl(bone, [0, 0.0, 0], 0.014 * u, 0.06 * u, 0.006 * u, 'leather', { k: 0.003 * u });
      s.box(bone, [0, 0.07 * u, 0], [0.04 * u, 0.008 * u, 0.012 * u], 0.005 * u, 'steel', { k: 0.003 * u });
      for (let i = 0; i < 4; i++) s.wedge(bone, [(i * i) * -0.006 * u, (0.12 + i * 0.07) * u, 0], [0.02 * u - i * 0.003 * u, 0.04 * u, 0.005 * u], 0.1, 'steel', { k: 0.004 * u, rot: [0, 0, -i * 9] });
      s.cap(bone, [0, 0.08 * u, 0.0], [0, 0.34 * u, 0], 0.002 * u, 0.002 * u, 'glow', { op: 'paint' });
    };
    s.rigid('daggerR', 'weapon', dagger('weapon'), { local: true, attachRot: [90, 0, 0], cell: 0.0032 * u, budget: 3000 });
    s.rigid('daggerL', 'fingL', dagger('fingL'), { local: true, attachRot: [90, 0, 0], cell: 0.0032 * u, budget: 3000 });
  },
  eyes: { iris: 0xb07bff, style: 'human', irisSize: 0.62, glow: 1.2 },
  springs: [0, 1, 2].flatMap((i) => ['L', 'R'].map((S) => ({ bones: [1, 2, 3, 4, 5].map((j) => `t${i}${S}${j}`), stiffness: 22, damping: 4, gravity: 0.25 }))),
  style: { stance: 1.1, weight: 0.25, guard: 'blade' },
};
