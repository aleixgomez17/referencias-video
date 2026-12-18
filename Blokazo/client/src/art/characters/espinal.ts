// ESPINAL — El Púgil del Desierto. Enormous V-shaped torso of ribbed green cactus skin studded with
// spines, a red desert flower on the shoulder, bandaged forearms and leather gauntlets with bone knuckles.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, norm, sub, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

export const espinalArt: ArtDef = {
  id: 'espinal', v: 1,
  prop: { height: 2.0, head: 0.16, shoulder: 0.14, hip: 0.05, leg: 0.46, arm: 0.45, hunch: 0.03 },
  zones: {
    cactus: { color: 0x2f6b3a, color2: 0x1b3d22, pattern: 'skin', scale: 1.0, rough: 0.55, sss: 0.25, wear: 0.5 },
    rib: { color: 0x3f8a4a, color2: 0x2f6b3a, pattern: 'plain', rough: 0.45 },
    spine: { color: 0xe8e0c8, color2: 0xb8a070, pattern: 'plain', rough: 0.35 },
    flower: { color: 0xc23a2e, color2: 0xff7a5a, pattern: 'plain', rough: 0.55, sss: 0.6, emissive: 0x401008, glow: 0.4 },
    pollen: { color: 0xd9c27a, emissive: 0xffd060, glow: 1.2 },
    wrap: { color: 0xd9c8a0, color2: 0xa08a60, pattern: 'cloth', rough: 0.85, wear: 0.4 },
    leather: { color: 0x6b4a2e, color2: 0x3a2818, pattern: 'leather', rough: 0.6, wear: 0.7 },
    bone: { color: 0xe8e0c8, color2: 0xa89878, pattern: 'rock', scale: 3, rough: 0.5 },
    sash: { color: 0xc23a2e, color2: 0x6a1a14, pattern: 'cloth', rough: 0.8 },
    pants: { color: 0x6b5a3e, color2: 0x4a3a28, pattern: 'cloth', rough: 0.85 },
    lip: { color: 0x245a2e, pattern: 'skin', rough: 0.5 },
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'cactus', muscle: 1.35, chest: 1.3, waist: 0.88, traps: 1.4, armT: 1.12, legT: 1.0, neckT: 1.3, hand: 'none', foot: 'boot', footZone: 'leather', legZone: 'pants', defn: 0.9, handS: 1.4 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // vertical cactus ribs over chest and back
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.045 * u;
      s.cap('chest', add(ch, [x, 0.2 * u, 0.115 * u - Math.abs(i) * 0.012 * u]), add(sp, [x * 0.8, -0.02 * u, 0.1 * u - Math.abs(i) * 0.01 * u]), 0.016 * u, 0.012 * u, 'rib', { k: 0.02 * u });
      s.cap('chest', add(ch, [x, 0.2 * u, -0.12 * u + Math.abs(i) * 0.01 * u]), add(sp, [x * 0.8, -0.02 * u, -0.1 * u]), 0.016 * u, 0.012 * u, 'rib', { k: 0.02 * u });
    }
    // sash and loose desert trousers
    s.tor('hips', add(hp, [0, 0.04 * u, 0]), 0.14 * u, 0.03 * u, 'sash', { k: 0.015 * u });
    s.box('hips', add(hp, [0.09 * u, -0.1 * u, 0.12 * u]), [0.03 * u, 0.12 * u, 0.012 * u], 0.01 * u, 'sash', { k: 0.01 * u, rot: [-10, 0, -8] });
    s.sym(() => {
      const T = sk.p('thighL'), K = sk.p('shinL'), A = sk.p('footL');
      s.cap('thighL', T, lerp(T, K, 0.95), 0.1 * u, 0.075 * u, 'pants', { k: 0.03 * u });
      s.cap('shinL', K, lerp(K, A, 0.75), 0.075 * u, 0.065 * u, 'pants', { k: 0.03 * u });
      s.cap('shinL', lerp(K, A, 0.7), lerp(K, A, 0.95), 0.05 * u, 0.042 * u, 'wrap', { k: 0.01 * u });
      // bandaged forearms
      const E = sk.p('foreL'), W = sk.p('handL');
      for (let i = 0; i < 5; i++) s.tor('foreL', lerp(E, W, 0.3 + i * 0.14), (0.05 - i * 0.004) * u, 0.011 * u, 'wrap', { k: 0.008 * u, rot: [0, 0, -40 + (i % 2) * 14] });
    });
    // gauntlets with bone knuckle-dusters (rigid, both hands)
    s.sym(() => s.rigid('gauntL', 'handL', () => {
      const W = sk.p('handL'), d = norm(sk.p('armDirL'));
      const P = (t: number, o: V3 = [0, 0, 0]) => add(add(W, [d[0] * t * u, d[1] * t * u, d[2] * t * u]), [o[0] * u, o[1] * u, o[2] * u]);
      s.cap('handL', P(-0.02), P(0.1), 0.055 * u, 0.06 * u, 'leather', { k: 0.02 * u });
      s.box('handL', P(0.1), [0.06 * u, 0.06 * u, 0.06 * u], 0.035 * u, 'leather', { k: 0.02 * u });
      for (let i = 0; i < 4; i++) s.sph('handL', P(0.15, [0, 0, 0.045 - i * 0.03]), 0.022 * u, 'bone', { k: 0.008 * u });
      s.cap('handL', P(0.15, [0, 0, 0.05]), P(0.15, [0, 0, -0.05]), 0.012 * u, 0.012 * u, 'bone', { k: 0.008 * u });
      s.tor('handL', P(0.0), 0.06 * u, 0.012 * u, 'bone', { k: 0.006 * u, rot: [0, 0, -40] });
    }, { cell: 0.005 * u, budget: 5000 }));
    // red desert flower on the left shoulder
    s.rigid('flower', 'armL', () => {
      const c = add(sk.p('armL'), [0.0, 0.09 * u, 0.03 * u]);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        s.ell('armL', add(c, [Math.cos(a) * 0.05 * u, 0.01 * u, Math.sin(a) * 0.05 * u]), [0.045 * u, 0.012 * u, 0.025 * u], 'flower', { k: 0.008 * u, rot: [0, -a * 57.3, 18] });
      }
      s.sph('armL', add(c, [0, 0.02 * u, 0]), 0.025 * u, 'pollen', { k: 0.006 * u });
    }, { cell: 0.004 * u, budget: 4000 });
    // spines: clusters on shoulders, forearms, back and head (finer skinned piece)
    s.piece('spines', 0.0045 * u, () => {
      const spike = (bone: string, p: V3, dir: V3, l: number) => { const n = norm(dir); s.cap(bone, p, add(p, [n[0] * l * u, n[1] * l * u, n[2] * l * u]), 0.006 * u, 0.0008 * u, 'spine', { k: 0.002 * u }); };
      s.sym(() => {
        const A = sk.p('armL'), E = sk.p('foreL');
        for (let i = 0; i < 6; i++) spike('armL', add(A, [0.04 * u + (i % 3) * 0.03 * u, 0.06 * u, (Math.floor(i / 3) - 0.5) * 0.05 * u]), [0.5, 1, (Math.floor(i / 3) - 0.5)], 0.07);
        for (let i = 0; i < 4; i++) { const p = lerp(A, E, 0.3 + i * 0.15); spike('armL', add(p, [0, 0.03 * u, -0.04 * u]), [0.2, 0.6, -1], 0.05); }
        for (let i = 0; i < 4; i++) spike('chest', add(ch, [0.06 * u + i * 0.03 * u, 0.18 * u - i * 0.06 * u, -0.13 * u]), [0.4, 0.2, -1], 0.06);
      });
    });
    face(s, sk, { zone: 'cactus', lip: 'lip', jaw: 1.25, brow: 1.4, cheek: 1.1, nose: 1.05, ears: 'none', chin: 1.2 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // crown of ribs and spines on the bald cactus head
      for (let i = -2; i <= 2; i++) s.cap('head', at(i * 0.1, 0.98, -0.05), at(i * 0.14, 0.55, -0.38), 0.035 * hl, 0.03 * hl, 'rib', { k: 0.04 * hl });
      for (let i = 0; i < 5; i++) s.cap('head', at(-0.16 + i * 0.08, 0.9, 0.05), at(-0.2 + i * 0.1, 1.08, -0.02), 0.015 * hl, 0.002 * hl, 'spine', { k: 0.005 * hl });
      s.sym(() => s.cap('head', at(0.22, 0.85, -0.05), at(0.36, 0.98, -0.12), 0.015 * hl, 0.002 * hl, 'spine', { k: 0.005 * hl }));
      // scar across the brow
      s.cap('head', at(-0.2, 0.7, 0.26), at(0.05, 0.56, 0.35), 0.008 * hl, 0.008 * hl, 'lip', { op: 'paint' });
    });
    void sub;
  },
  eyes: { iris: 0xd9c27a, style: 'human', irisSize: 0.6, glow: 0.5, lid: 0x2f6b3a },
  style: { stance: 1.2, weight: 0.6, guard: 'brawler' },
};
