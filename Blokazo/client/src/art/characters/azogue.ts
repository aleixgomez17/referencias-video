// AZOGUE — El Caballero de Mercurio. Gothic knight whose broken plate armour shows a mirror-bright
// body of liquid metal beneath; narrow-visored helm with a crest, short tattered cape and a lance.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, panel, plate, rigCurve, rivets, type Build } from '../anatomy.ts';

export const azogueArt: ArtDef = {
  id: 'azogue', v: 1,
  prop: { height: 2.0, head: 0.155, shoulder: 0.115, hip: 0.052, leg: 0.5, arm: 0.45 },
  zones: {
    mercury: { color: 0xc8d0dc, color2: 0x9ad0ff, pattern: 'liquid', scale: 0.8, rough: 0.05, metal: 1 },
    steel: { color: 0x5a6274, color2: 0x8a92a4, pattern: 'hammered', rough: 0.35, metal: 1, wear: 0.9 },
    trim: { color: 0xe8c070, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.6 },
    cape: { color: 0x6a1a2a, color2: 0x3a0a14, pattern: 'cloth', rough: 0.8, wear: 0.8 },
    leather: { color: 0x1a1c24, color2: 0x3a3440, pattern: 'leather', rough: 0.55 },
    slit: { color: 0x9ad0ff, emissive: 0x9ad0ff, glow: 2.4 },
  },
  rig: (sk) => {
    const ch = sk.p('chest'), u = sk.H / 1.8;
    for (const sd of [1, -1]) rigCurve(sk, 'cape' + (sd > 0 ? 'L' : 'R'), 'chest', add(ch, [sd * 0.08 * u, 0.16 * u, -0.12 * u]), add(ch, [sd * 0.12 * u, -0.15 * u, -0.2 * u]), add(ch, [sd * 0.14 * u, -0.55 * u, -0.2 * u]), 4);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'mercury', muscle: 1.05, chest: 1.1, waist: 0.88, hand: 'fist', handZone: 'steel', foot: 'boot', footZone: 'steel', defn: 0.5 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // breastplate with a gothic ridge, broken open at the side; fauld plates
    s.ell('chest', add(ch, [0.02 * u, 0.04 * u, 0.02 * u]), [0.17 * u, 0.18 * u, 0.13 * u], 'steel', { k: 0.01 * u });
    s.cap('chest', add(ch, [0, 0.2 * u, 0.135 * u]), add(ch, [0, -0.1 * u, 0.12 * u]), 0.012 * u, 0.012 * u, 'trim', { k: 0.01 * u });
    s.sph('chest', add(ch, [-0.15 * u, 0.0, 0.06 * u]), 0.09 * u, 'mercury', { op: 'sub', k: 0.02 * u });
    for (let i = 0; i < 3; i++) plate(s, 'hips', add(hp, [0, (0.04 - i * 0.06) * u, 0.13 * u - i * 0.004 * u]), [0.13 * u - i * 0.01 * u, 0.03 * u, 0.012 * u], 'steel', [-8 - i * 6, 0, 0], 0.01 * u, 0.006 * u);
    s.tor('spine', add(sp, [0, -0.06 * u, 0]), 0.12 * u, 0.018 * u, 'leather', { k: 0.008 * u });
    s.sym(() => {
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL'), T = sk.p('thighL'), K = sk.p('shinL'), F = sk.p('footL');
      // fluted pauldron (left heavier), couter, vambrace; greaves and poleyn — gaps show mercury
      s.ell('armL', add(A, [0.03 * u, 0.06 * u, 0]), [0.11 * u, 0.075 * u, 0.1 * u], 'steel', { k: 0.008 * u, rot: [0, 0, -28] });
      s.ell('armL', add(A, [0.07 * u, 0.02 * u, 0]), [0.09 * u, 0.05 * u, 0.085 * u], 'steel', { k: 0.008 * u, rot: [0, 0, -40] });
      s.tor('armL', add(A, [0.03 * u, 0.1 * u, 0]), 0.07 * u, 0.008 * u, 'trim', { k: 0.004 * u, rot: [0, 0, -28] });
      s.sph('foreL', E, 0.05 * u, 'steel', { k: 0.01 * u });
      s.cap('foreL', lerp(E, W, 0.35), lerp(E, W, 0.95), 0.05 * u, 0.045 * u, 'steel', { k: 0.008 * u });
      s.cap('shinL', lerp(K, F, 0.3), lerp(K, F, 0.95), 0.06 * u, 0.05 * u, 'steel', { k: 0.008 * u });
      s.sph('shinL', K, 0.06 * u, 'steel', { k: 0.01 * u });
      s.cap('thighL', lerp(T, K, 0.15), lerp(T, K, 0.6), 0.085 * u, 0.07 * u, 'steel', { k: 0.008 * u });
      rivets(s, 'armL', [add(A, [0.1 * u, 0.06 * u, 0.06 * u]), add(A, [0.1 * u, 0.06 * u, -0.06 * u])], 0.008 * u, 'trim');
    });
    s.piece('cape', 0.008 * u, () => { panel(s, sk, 'capeL', 4, 0.11 * u, 0.13 * u, 0.012 * u, 'cape'); panel(s, sk, 'capeR', 4, 0.11 * u, 0.13 * u, 0.012 * u, 'cape'); });
    // gothic helm: tall skull, narrow visor slit, crest fin
    s.piece('head', 0.005 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.58, -0.02), [0.33 * hl, 0.44 * hl, 0.38 * hl], 'steel', { k: 0.05 * hl });
      s.cap('head', at(0, 0.5, 0.1), at(0, 0.3, 0.44), 0.26 * hl, 0.06 * hl, 'steel', { k: 0.1 * hl });
      s.cap('jaw', at(0, 0.12, -0.05), at(0, 0.2, 0.3), 0.2 * hl, 0.12 * hl, 'steel', { k: 0.06 * hl });
      s.box('head', at(0, 0.55, 0.38), [0.24 * hl, 0.022 * hl, 0.1 * hl], 0.01 * hl, 'slit', { op: 'sub', k: 0.01 * hl });
      s.box('head', at(0, 0.55, 0.3), [0.22 * hl, 0.018 * hl, 0.05 * hl], 0.01 * hl, 'slit', { k: 0.005 * hl });
      s.cap('head', at(0, 0.62, 0.38), at(0, 1.0, 0.05), 0.02 * hl, 0.01 * hl, 'trim', { k: 0.02 * hl });
      s.box('head', at(0, 1.05, -0.2), [0.02 * hl, 0.12 * hl, 0.3 * hl], 0.015 * hl, 'trim', { k: 0.04 * hl, rot: [20, 0, 0] });
      s.sym(() => {
        for (let i = 0; i < 4; i++) s.cap('head', at(0.24, 0.3 + i * 0.03, 0.3 - i * 0.02), at(0.28, 0.3 + i * 0.03, 0.2 - i * 0.02), 0.008 * hl, 0.008 * hl, 'slit', { op: 'sub', k: 0.004 * hl });
        s.cap('browL', at(0.04, 0.6, 0.38), at(0.24, 0.6, 0.32), 0.02 * hl, 0.015 * hl, 'steel', { k: 0.02 * hl });
      });
    });
    // lance: vamplate cone + long fluted shaft, mercury drips
    s.rigid('lance', 'weapon', () => {
      s.cap('weapon', [0, -0.35 * u, 0], [0, 0.0, 0], 0.028 * u, 0.028 * u, 'leather', { k: 0.005 * u });
      s.cap('weapon', [0, 0.06 * u, 0], [0, 0.2 * u, 0], 0.14 * u, 0.04 * u, 'steel', { k: 0.01 * u });
      s.cap('weapon', [0, 0.2 * u, 0], [0, 1.55 * u, 0], 0.045 * u, 0.006 * u, 'mercury', { k: 0.01 * u });
      s.tor('weapon', [0, 0.08 * u, 0], 0.13 * u, 0.012 * u, 'trim', { k: 0.004 * u, rot: [0, 0, 0] });
      for (let i = 0; i < 3; i++) s.sph('weapon', [0.02 * u * (i - 1), (0.5 + i * 0.3) * u, 0.035 * u - i * 0.008 * u], 0.016 * u, 'mercury', { k: 0.02 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.005 * u, budget: 4000 });
  },
  eyes: { style: 'none', iris: 0x9ad0ff },
  springs: [{ bones: ['capeL1', 'capeL2', 'capeL3', 'capeL4'], stiffness: 35, damping: 6, gravity: 0.6 }, { bones: ['capeR1', 'capeR2', 'capeR3', 'capeR4'], stiffness: 35, damping: 6, gravity: 0.6 }],
  style: { stance: 1.05, weight: 0.6, guard: 'blade', twoHanded: false },
};
