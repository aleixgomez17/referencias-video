// MAREJADA — El Capitán de la Marea Negra. Hammerhead colossus with scarred grey hide, a ragged
// captain's coat with gold epaulettes, an eyepatch, coral grown into one shoulder and a chained anchor.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, panel, rigCurve, type Build } from '../anatomy.ts';

export const marejadaArt: ArtDef = {
  id: 'marejada', v: 1,
  prop: { height: 2.4, head: 0.165, shoulder: 0.145, hip: 0.058, leg: 0.44, arm: 0.47, hunch: 0.05, neck: 0.02, armAngle: 58 },
  zones: {
    hide: { color: 0x5d7b96, color2: 0x3a5068, pattern: 'skin', scale: 0.7, rough: 0.45, sss: 0.15, wear: 0.4 },
    belly: { color: 0xd8e0e6, color2: 0xa8b4c0, pattern: 'skin', rough: 0.45 },
    coat: { color: 0x2c3a4a, color2: 0x1a2430, pattern: 'cloth', rough: 0.8, wear: 0.6 },
    red: { color: 0x7a2a22, color2: 0x4a1612, pattern: 'cloth', rough: 0.75 },
    gold: { color: 0xc9a24a, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.7 },
    coral: { color: 0xff6b4a, color2: 0xffb08a, pattern: 'rock', scale: 4, rough: 0.7, sss: 0.3 },
    iron: { color: 0x4a5058, color2: 0x8a4a2a, pattern: 'hammered', rough: 0.6, metal: 1, wear: 0.8 },
    leather: { color: 0x2a1a12, color2: 0x4a3020, pattern: 'leather', rough: 0.6 },
    scar: { color: 0xc8d0d8, rough: 0.6 },
    teeth: { color: 0xf0ece0, rough: 0.3 },
    mouth: { color: 0x3a1010, rough: 0.8 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    for (const sd of [1, -1]) rigCurve(sk, 'coat' + (sd > 0 ? 'L' : 'R'), 'hips', add(hp, [sd * 0.1 * u, -0.02 * u, -0.1 * u]), add(hp, [sd * 0.13 * u, -0.25 * u, -0.15 * u]), add(hp, [sd * 0.15 * u, -0.55 * u, -0.2 * u]), 4);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'hide', muscle: 1.4, chest: 1.25, waist: 1.05, traps: 1.15, armT: 1.15, legT: 1.1, neckT: 1.2, hand: 'fist', foot: 'boot', footZone: 'leather', legZone: 'coat', torsoZone: 'coat', defn: 0.4, belly: 0.25, handS: 1.35 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // open captain's coat: bare scarred chest and pale belly in a V between red-lined lapels
    s.ell('chest', add(ch, [0, 0.0, 0.1 * u]), [0.13 * u, 0.24 * u, 0.09 * u], 'hide', { op: 'paint' });
    s.ell('spine', add(sp, [0, 0.0, 0.09 * u]), [0.1 * u, 0.16 * u, 0.07 * u], 'hide', { op: 'paint' });
    s.ell('spine', add(sp, [0, -0.01 * u, 0.1 * u]), [0.075 * u, 0.14 * u, 0.05 * u], 'belly', { op: 'paint' });
    s.sym(() => {
      s.cap('chest', add(ch, [0.12 * u, 0.2 * u, 0.06 * u]), add(sp, [0.095 * u, -0.08 * u, 0.08 * u]), 0.016 * u, 0.012 * u, 'red', { op: 'paint' });
      s.cap('chest', add(ch, [0.13 * u, 0.21 * u, 0.06 * u]), add(sp, [0.105 * u, -0.08 * u, 0.075 * u]), 0.012 * u, 0.01 * u, 'coat', { k: 0.008 * u });
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL');
      s.cap('armL', A, E, 0.08 * u, 0.065 * u, 'coat', { k: 0.02 * u });
      s.cap('foreL', E, lerp(E, W, 0.55), 0.068 * u, 0.075 * u, 'coat', { k: 0.02 * u });
      s.tor('foreL', lerp(E, W, 0.55), 0.072 * u, 0.012 * u, 'gold', { k: 0.004 * u, rot: [0, 0, -32] });
      // gold epaulettes with fringe
      s.ell('armL', add(A, [0.02 * u, 0.07 * u, 0]), [0.08 * u, 0.025 * u, 0.07 * u], 'gold', { k: 0.006 * u, rot: [0, 0, -20] });
      for (let i = 0; i < 5; i++) s.cap('armL', add(A, [0.08 * u, 0.05 * u, (i - 2) * 0.025 * u]), add(A, [0.1 * u, -0.01 * u, (i - 2) * 0.027 * u]), 0.007 * u, 0.005 * u, 'gold', { k: 0.002 * u });
      // scars
      s.cap('chest', add(ch, [0.04 * u, 0.12 * u, 0.13 * u]), add(ch, [0.12 * u, -0.05 * u, 0.11 * u]), 0.006 * u, 0.006 * u, 'scar', { op: 'paint' });
    });
    s.tor('hips', add(hp, [0, 0.04 * u, 0]), 0.15 * u, 0.025 * u, 'leather', { k: 0.01 * u });
    s.box('hips', add(hp, [0, 0.04 * u, 0.16 * u]), [0.05 * u, 0.04 * u, 0.012 * u], 0.006 * u, 'gold', { k: 0.004 * u });
    s.piece('coattails', 0.008 * u, () => { panel(s, sk, 'coatL', 4, 0.1 * u, 0.12 * u, 0.012 * u, 'coat'); panel(s, sk, 'coatR', 4, 0.1 * u, 0.12 * u, 0.012 * u, 'coat'); });
    // dorsal fin
    s.cap('chest', add(ch, [0, 0.1 * u, -0.14 * u]), add(ch, [0, 0.38 * u, -0.32 * u]), 0.05 * u, 0.006 * u, 'hide', { k: 0.05 * u });
    // coral on the right shoulder (rigid)
    s.rigid('coral', 'armR', () => {
      const A = sk.p('armR');
      const br: [number, number, number, number][] = [[0, 0.1, 0, 0.12], [-0.05, 0.08, 0.05, 0.1], [-0.06, 0.06, -0.05, 0.11], [0.02, 0.09, -0.06, 0.08], [-0.09, 0.02, 0.0, 0.09]];
      s.ell('armR', add(A, [-0.02 * u, 0.04 * u, 0]), [0.09 * u, 0.06 * u, 0.09 * u], 'coral', { k: 0.02 * u });
      for (const [x, y, z, l] of br) {
        const a = add(A, [x * u, y * u, z * u]), m = add(a, [x * 0.5 * u, l * 0.6 * u, z * 0.6 * u]);
        s.cap('armR', a, m, 0.022 * u, 0.015 * u, 'coral', { k: 0.012 * u });
        s.cap('armR', m, add(m, [x * 0.8 * u - 0.02 * u, l * 0.4 * u, z * 0.3 * u + 0.02 * u]), 0.015 * u, 0.008 * u, 'coral', { k: 0.008 * u });
      }
    }, { cell: 0.006 * u, budget: 5000 });
    // hammerhead
    s.piece('head', 0.0055 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.cap('head', at(0, 0.2, -0.15), at(0, 0.55, 0.05), 0.3 * hl, 0.26 * hl, 'hide', { k: 0.08 * hl });
      s.ell('head', at(0, 0.62, 0.22), [0.74 * hl, 0.12 * hl, 0.22 * hl], 'hide', { k: 0.1 * hl });
      s.ell('head', at(0, 0.5, 0.24), [0.22 * hl, 0.2 * hl, 0.24 * hl], 'hide', { k: 0.1 * hl });
      s.ell('head', at(0, 0.3, 0.3), [0.24 * hl, 0.12 * hl, 0.18 * hl], 'belly', { op: 'paint' });
      // wide jaw with rows of teeth
      s.box('jaw', at(0, 0.27, 0.36), [0.17 * hl, 0.03 * hl, 0.1 * hl], 0.02 * hl, 'mouth', { op: 'sub', k: 0.02 * hl });
      for (let i = -3; i <= 3; i++) s.cap('head', at(i * 0.045, 0.31, 0.4 - Math.abs(i) * 0.02), at(i * 0.045, 0.25, 0.41 - Math.abs(i) * 0.02), 0.014 * hl, 0.002 * hl, 'teeth', { k: 0.004 * hl });
      // gills
      s.sym(() => { for (let i = 0; i < 3; i++) s.cap('head', at(0.27, 0.15 + i * 0.07, 0.0), at(0.28, 0.2 + i * 0.07, -0.12), 0.012 * hl, 0.012 * hl, 'mouth', { op: 'sub', k: 0.006 * hl }); });
      // eyepatch on the right lobe, strap across the head
      s.cyl('head', at(-0.72, 0.62, 0.22), 0.07 * hl, 0.03 * hl, 0.01 * hl, 'leather', { k: 0.01 * hl, rot: [0, 0, 90] });
      s.tor('head', at(-0.2, 0.64, 0.12), 0.42 * hl, 0.014 * hl, 'leather', { k: 0.006 * hl, rot: [90, 0, 15] });
      s.cap('head', at(0.1, 0.72, 0.38), at(0.3, 0.45, 0.32), 0.006 * hl, 0.006 * hl, 'scar', { op: 'paint' });
    });
    // anchor (weapon space) with chain links down the haft
    s.rigid('anchor', 'weapon', () => {
      s.tor('weapon', [0, 0.2 * u, 0], 0.3 * u, 0.035 * u, 'iron', { k: 0.015 * u, rot: [90, 0, 0] });
      s.box('weapon', [0, -0.05 * u, 0], [0.4 * u, 0.25 * u, 0.1 * u], 0.01 * u, 'iron', { op: 'int', k: 0.01 * u });
      s.cyl('weapon', [0, 0.45 * u, 0], 0.03 * u, 0.55 * u, 0.01 * u, 'iron', { k: 0.006 * u });
      s.tor('weapon', [0, 1.05 * u, 0], 0.07 * u, 0.02 * u, 'iron', { k: 0.006 * u, rot: [90, 0, 0] });
      s.cap('weapon', [-0.16 * u, 0.92 * u, 0], [0.16 * u, 0.92 * u, 0], 0.03 * u, 0.03 * u, 'iron', { k: 0.01 * u });
      for (const sd of [1, -1]) s.cap('weapon', [sd * 0.29 * u, 0.14 * u, 0], [sd * 0.42 * u, 0.3 * u, 0], 0.05 * u, 0.006 * u, 'iron', { k: 0.02 * u });
      s.sph('weapon', [0, -0.1 * u, 0], 0.05 * u, 'iron', { k: 0.03 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0065 * u, budget: 6000 });
  },
  eyes: { hf: [0.72, 0.62, 0.24], iris: 0xc9a24a, style: 'beast', irisSize: 0.8, rf: 0.08, single: true, glow: 0.6, lid: 0x5d7b96, gaze: [0, 60, 0] },
  springs: [{ bones: ['coatL1', 'coatL2', 'coatL3', 'coatL4'], stiffness: 40, damping: 6, gravity: 0.6 }, { bones: ['coatR1', 'coatR2', 'coatR3', 'coatR4'], stiffness: 40, damping: 6, gravity: 0.6 }],
  style: { stance: 1.3, weight: 0.9, hunch: 0.3, guard: 'heavy', twoHanded: true },
};
