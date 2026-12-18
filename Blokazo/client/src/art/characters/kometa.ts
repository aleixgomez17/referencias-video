// KOMETA — La Corredora Estelar. Athletic sprinter in a white flight suit with aerodynamic navy
// plates, a helmet with long fin-antennae, star visor raised on the brow, thruster boots and a light scarf.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rigCurve, panel, type Build } from '../anatomy.ts';

export const kometaArt: ArtDef = {
  id: 'kometa', v: 1,
  prop: { height: 1.75, head: 0.17, shoulder: 0.1, hip: 0.05, leg: 0.52, arm: 0.42 },
  zones: {
    suit: { color: 0xeef0fa, color2: 0xc0c6dc, pattern: 'cloth', scale: 0.6, rough: 0.38 },
    plate: { color: 0x2a2f5a, color2: 0x4a5090, pattern: 'plain', rough: 0.25, metal: 0.3, wear: 0.5 },
    line: { color: 0x5ad0ff, emissive: 0x5ad0ff, glow: 2.6, flow: 2 },
    skin: { color: 0xc8906a, color2: 0xa0684a, pattern: 'skin', rough: 0.5, sss: 0.45 },
    hair: { color: 0xff4f8b, color2: 0x9a2a5a, pattern: 'fur', scale: 1.6, rough: 0.45 },
    gold: { color: 0xffe066, pattern: 'metal', rough: 0.25, metal: 1 },
    star: { color: 0xffe066, emissive: 0xffe066, glow: 3.5 },
    lip: { color: 0x9a4a4a, pattern: 'skin', rough: 0.4, sss: 0.4 },
    scarf: { color: 0x5ad0ff, color2: 0x9a8fff, pattern: 'energy', emissive: 0x5ad0ff, glow: 1.4, flow: 2.5 },
    sole: { color: 0x15172a, pattern: 'rock', rough: 0.6 },
  },
  rig: (sk) => {
    const nk = sk.p('neck'), u = sk.H / 1.8;
    rigCurve(sk, 'scarf', 'neck', add(nk, [0.03 * u, 0.0, -0.06 * u]), add(nk, [0.08 * u, -0.15 * u, -0.2 * u]), add(nk, [0.16 * u, -0.6 * u, -0.32 * u]), 6);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'suit', fem: 1, bust: 0.8, muscle: 0.82, chest: 0.92, waist: 0.86, legT: 1.05, hand: 'fist', handZone: 'plate', foot: 'none', defn: 0.3 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // aerodynamic chest plate with a star emblem and light lines
    s.box('chest', add(ch, [0, 0.07 * u, 0.06 * u]), [0.13 * u, 0.09 * u, 0.07 * u], 0.05 * u, 'plate', { k: 0.012 * u, rot: [12, 0, 0] });
    s.sph('chest', add(ch, [0, 0.07 * u, 0.135 * u]), 0.02 * u, 'star', { k: 0.006 * u });
    s.sym(() => {
      s.cap('spine', add(sp, [0.07 * u, 0.12 * u, 0.09 * u]), add(hp, [0.05 * u, -0.02 * u, 0.1 * u]), 0.006 * u, 0.006 * u, 'line', { op: 'paint' });
      s.cap('thighL', add(sk.p('thighL'), [0.06 * u, 0, 0.04 * u]), add(sk.p('shinL'), [0.04 * u, 0, 0.04 * u]), 0.006 * u, 0.006 * u, 'line', { op: 'paint' });
      // shoulder fins and knee guards
      const A = sk.p('armL');
      s.box('armL', add(A, [0.03 * u, 0.03 * u, -0.01 * u]), [0.055 * u, 0.02 * u, 0.06 * u], 0.015 * u, 'plate', { k: 0.006 * u, rot: [0, 0, -35] });
      s.box('shinL', add(sk.p('shinL'), [0, 0, 0.04 * u]), [0.04 * u, 0.05 * u, 0.02 * u], 0.012 * u, 'plate', { k: 0.006 * u });
      // gauntlet cuffs
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.55), lerp(E, W, 0.95), 0.04 * u, 0.035 * u, 'plate', { k: 0.006 * u });
      // thruster boots (rigid)
      s.rigid('bootL', 'footL', () => {
        const A2 = sk.p('footL'), T = sk.p('toeEndL'), K = sk.p('shinL');
        s.cap('footL', lerp(K, A2, 0.55), add(A2, [0, 0.02 * u, 0]), 0.05 * u, 0.048 * u, 'plate', { k: 0.01 * u });
        s.box('footL', lerp(add(A2, [0, -0.03 * u, -0.03 * u]), [T[0], 0.04 * u, T[2]], 0.5), [0.045 * u, 0.04 * u, 0.1 * u], 0.03 * u, 'suit', { k: 0.01 * u, rot: [-4, 0, 0] });
        s.box('footL', [A2[0], 0.015 * u, (A2[2] + T[2]) / 2], [0.05 * u, 0.016 * u, 0.12 * u], 0.012 * u, 'sole', { k: 0.006 * u });
        s.cyl('footL', add(A2, [0, -0.02 * u, -0.07 * u]), 0.03 * u, 0.02 * u, 0.008 * u, 'gold', { k: 0.004 * u, rot: [90, 0, 0] });
        s.cyl('footL', add(A2, [0, -0.02 * u, -0.09 * u]), 0.02 * u, 0.012 * u, 0.004 * u, 'star', { k: 0.004 * u, rot: [90, 0, 0] });
        s.box('footL', add(A2, [0.05 * u, 0.06 * u, -0.03 * u]), [0.006 * u, 0.06 * u, 0.04 * u], 0.004 * u, 'line', { k: 0.004 * u, rot: [30, 0, 0] });
      }, { cell: 0.005 * u, budget: 5000 });
    });
    // head: open helmet with fin antennae, visor raised
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.88, brow: 0.7, nose: 0.75, cheek: 1.05 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.7, -0.15), [0.345 * hl, 0.35 * hl, 0.38 * hl], 'plate', { k: 0.02 * hl });
      s.tor('head', at(0, 0.66, -0.12), 0.34 * hl, 0.022 * hl, 'line', { k: 0.01 * hl, rot: [-22, 0, 0] });
      s.box('head', at(0, 0.92, 0.24), [0.25 * hl, 0.05 * hl, 0.06 * hl], 0.04 * hl, 'line', { k: 0.02 * hl, rot: [-30, 0, 0] });
      s.sph('head', at(0, 0.99, 0.28), 0.05 * hl, 'star', { k: 0.01 * hl });
      s.sym(() => {
        s.cap('head', at(0.3, 0.68, -0.12), at(0.42, 1.05, -0.85), 0.08 * hl, 0.012 * hl, 'plate', { k: 0.03 * hl });
        s.cap('head', at(0.31, 0.62, -0.1), at(0.38, 0.88, -0.7), 0.035 * hl, 0.01 * hl, 'line', { k: 0.02 * hl });
        s.cyl('head', at(0.33, 0.5, -0.04), 0.09 * hl, 0.03 * hl, 0.01 * hl, 'gold', { k: 0.01 * hl, rot: [0, 0, 90] });
        // hair spilling from under the helmet
        s.cap('head', at(0.2, 0.55, -0.3), at(0.32, 0.15, -0.38), 0.08 * hl, 0.02 * hl, 'hair', { k: 0.03 * hl });
        s.cap('head', at(0.08, 0.8, 0.27), at(0.2, 0.62, 0.33), 0.05 * hl, 0.012 * hl, 'hair', { k: 0.02 * hl });
      });
      s.cap('head', at(0, 0.5, -0.42), at(0, 0.05, -0.5), 0.12 * hl, 0.03 * hl, 'hair', { k: 0.04 * hl });
    });
    s.piece('scarf', 0.006 * u, () => panel(s, sk, 'scarf', 6, 0.06 * u, 0.025 * u, 0.008 * u, 'scarf'));
  },
  eyes: { iris: 0x5ad0ff, style: 'human', irisSize: 0.62, glow: 0.5 },
  springs: [{ bones: ['scarf1', 'scarf2', 'scarf3', 'scarf4', 'scarf5', 'scarf6'], stiffness: 18, damping: 4, gravity: 0.2 }],
  style: { stance: 1.0, weight: 0.15, guard: 'brawler' },
};
