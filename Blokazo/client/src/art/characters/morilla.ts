// MORILLA — La Bruja de las Esporas. Gaunt, pale-spotted witch under an enormous drooping mushroom
// hat, a ragged lichen cape, gills under the brim and a twisted staff crowned with a glowing fungus.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, panel, rigCurve, type Build } from '../anatomy.ts';

export const morillaArt: ArtDef = {
  id: 'morilla', v: 1,
  prop: { height: 1.8, head: 0.16, shoulder: 0.095, hip: 0.048, leg: 0.5, arm: 0.44, hunch: 0.04 },
  zones: {
    skin: { color: 0xe0d6c4, color2: 0xa89a88, pattern: 'skin', scale: 1.4, rough: 0.55, sss: 0.45, wear: 0.3 },
    cap: { color: 0x5a2a6a, color2: 0x2e1638, pattern: 'skin', scale: 0.6, rough: 0.45, sss: 0.3, wear: 0.4 },
    spots: { color: 0xe8dcc8, color2: 0xc8b8a0, pattern: 'plain', rough: 0.6 },
    gills: { color: 0xc8a898, color2: 0x7a5a5a, pattern: 'cloth', scale: 3, rough: 0.8 },
    lichen: { color: 0x4a5a3a, color2: 0x9ad65a, pattern: 'fur', scale: 1.2, rough: 0.95, wear: 0.7 },
    dress: { color: 0x2a1f2a, color2: 0x4a3040, pattern: 'cloth', rough: 0.85, wear: 0.6 },
    leather: { color: 0x3a2420, color2: 0x6a4a3a, pattern: 'leather', rough: 0.6 },
    wood: { color: 0x3a2a22, color2: 0x6a5040, pattern: 'wood', scale: 2, rough: 0.8 },
    glow: { color: 0x6af0c8, color2: 0xffffff, pattern: 'energy', emissive: 0x6af0c8, glow: 2.6, flow: 0.4 },
    hair: { color: 0x9ad65a, color2: 0x3a5a2a, pattern: 'fur', scale: 1.4, rough: 0.6 },
    lip: { color: 0x5a3a5a, pattern: 'skin', rough: 0.4 },
    vial: { color: 0xc8603a, emissive: 0xc8603a, glow: 1.2, rough: 0.1 },
  },
  rig: (sk) => {
    const ch = sk.p('chest'), u = sk.H / 1.8;
    for (const sd of [1, 0, -1]) rigCurve(sk, 'cape' + (sd > 0 ? 'L' : sd < 0 ? 'R' : 'C'), 'chest', add(ch, [sd * 0.1 * u, 0.15 * u, -0.1 * u]), add(ch, [sd * 0.16 * u, -0.3 * u, -0.2 * u]), add(ch, [sd * 0.2 * u, -0.9 * u, -0.18 * u]), 5);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', torsoZone: 'dress', legZone: 'dress', fem: 1, bust: 0.6, muscle: 0.75, chest: 0.85, waist: 0.8, hand: 'claw', handZone: 'skin', nailZone: 'dress', foot: 'boot', footZone: 'leather', defn: 0 };
    body(s, sk, b);
    const ch = sk.p('chest'), hp = sk.p('hips'), sp = sk.p('spine'), nk = sk.p('neck');
    // tattered skirt: overlapping strips
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = 0.13 * u;
      const top = add(hp, [Math.sin(a) * r, 0.02 * u, Math.cos(a) * r * 0.85]);
      s.cap('hips', top, add(top, [Math.sin(a) * 0.08 * u, -(0.34 + (i % 3) * 0.06) * u, Math.cos(a) * 0.06 * u]), 0.06 * u, 0.025 * u, 'dress', { k: 0.03 * u });
    }
    s.tor('spine', add(sp, [0, -0.06 * u, 0]), 0.11 * u, 0.018 * u, 'leather', { k: 0.008 * u });
    // vials on the belt
    for (const [x, z] of [[0.09, 0.07], [0.11, 0.0], [-0.1, 0.06]]) {
      s.cap('spine', add(sp, [x * u, -0.1 * u, z * u]), add(sp, [x * u, -0.03 * u, z * u]), 0.022 * u, 0.012 * u, 'vial', { k: 0.008 * u });
    }
    // lichen shawl over the shoulders
    s.sym(() => {
      s.ell('chest', add(ch, [0.07 * u, 0.15 * u, -0.01 * u]), [0.12 * u, 0.06 * u, 0.12 * u], 'lichen', { k: 0.04 * u, rot: [0, 0, -18] });
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', E, lerp(E, W, 0.9), 0.045 * u, 0.07 * u, 'dress', { k: 0.02 * u });
      // fungal shelves growing on the shoulder
      for (let i = 0; i < 3; i++) s.ell('armL', add(sk.p('armL'), [0.04 * u, (0.06 - i * 0.04) * u, (-0.05 + i * 0.02) * u]), [0.045 * u, 0.012 * u, 0.035 * u], 'cap', { k: 0.008 * u, rot: [0, 0, -15] });
    });
    s.piece('cape', 0.008 * u, () => { for (const S of ['L', 'C', 'R']) panel(s, sk, 'cape' + S, 5, 0.1 * u, 0.07 * u, 0.012 * u, 'lichen'); });
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.85, brow: 0.7, nose: 0.95, cheek: 0.85, ears: 'pointed' }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // stringy green hair under the hat
      s.ell('head', at(0, 0.72, -0.12), [0.33 * hl, 0.3 * hl, 0.36 * hl], 'hair', { k: 0.03 * hl });
      s.sym(() => {
        s.cap('head', at(0.24, 0.75, 0.08), at(0.32, -0.15, -0.05), 0.07 * hl, 0.02 * hl, 'hair', { k: 0.03 * hl });
        s.cap('head', at(0.12, 0.7, -0.3), at(0.2, -0.4, -0.3), 0.09 * hl, 0.03 * hl, 'hair', { k: 0.04 * hl });
        // pale spots on the cheek
        for (let i = 0; i < 3; i++) s.sph('head', at(0.22 + i * 0.03, 0.42 + i * 0.05, 0.22 - i * 0.04), 0.018 * hl, 'cap', { op: 'paint' });
      });
    });
    // the great mushroom hat (rigid on head): drooping cap, gills, stem collar, spots
    s.rigid('hat', 'head', () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 1.08, -0.065), [1.23 * hl, 0.504 * hl, 1.17 * hl], 'cap', { k: 0.05 * hl, rot: [-8, 0, 0] });
      s.ell('head', at(0, 0.724, -0.026), [1.2 * hl, 0.36 * hl, 1.12 * hl], 'gills', { op: 'sub', k: 0.06 * hl, rot: [-8, 0, 0] });
      s.ell('head', at(0, 0.868, -0.065), [1.09 * hl, 0.144 * hl, 1.04 * hl], 'gills', { k: 0.02 * hl, rot: [-8, 0, 0] });
      s.ell('head', at(0, 1.04, -0.065), [0.468 * hl, 0.264 * hl, 0.468 * hl], 'cap', { k: 0.05 * hl });
      // drooping lobes of the brim
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        s.ell('head', at(Math.sin(a) * 1.07, 0.92 - (i % 2) * 0.1, -0.065 + Math.cos(a) * 1.01), [0.26 * hl, 0.168 * hl, 0.26 * hl], 'cap', { k: 0.08 * hl });
      }
      const spots: [number, number, number, number][] = [[0, 1.38, 0.1, 0.1], [0.4, 1.26, 0.35, 0.08], [-0.45, 1.25, 0.25, 0.09], [0.55, 1.18, -0.3, 0.07], [-0.3, 1.32, -0.4, 0.08], [0.15, 1.3, -0.55, 0.06], [-0.65, 1.1, -0.1, 0.06], [0.7, 1.1, 0.1, 0.06]];
      for (const [x, y, z, r] of spots) s.sph('head', at(x * 1.3, 0.7 + (y - 0.7) * 1.2, z * 1.3), r * 1.3 * hl, 'spots', { k: 0.02 * hl });
    }, { cell: 0.0045 * u, budget: 9000 });
    // twisted staff with a glowing fungus crown
    s.rigid('staff', 'weapon', () => {
      const pts: [number, number, number][] = [[0, -0.6, 0], [0.02, -0.2, 0.01], [-0.02, 0.3, -0.01], [0.03, 0.75, 0.02], [-0.04, 1.0, 0]];
      for (let i = 0; i < pts.length - 1; i++) s.cap('weapon', [pts[i][0] * u, pts[i][1] * u, pts[i][2] * u], [pts[i + 1][0] * u, pts[i + 1][1] * u, pts[i + 1][2] * u], (0.022 - i * 0.002) * u, (0.02 - i * 0.002) * u, 'wood', { k: 0.01 * u });
      s.ell('weapon', [-0.04 * u, 1.06 * u, 0], [0.1 * u, 0.045 * u, 0.1 * u], 'glow', { k: 0.02 * u });
      s.ell('weapon', [0.04 * u, 0.92 * u, 0.03 * u], [0.055 * u, 0.025 * u, 0.055 * u], 'glow', { k: 0.02 * u });
      s.cap('weapon', [-0.04 * u, 1.0 * u, 0], [-0.04 * u, 1.06 * u, 0], 0.02 * u, 0.02 * u, 'spots', { k: 0.01 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.005 * u, budget: 4000 });
  },
  eyes: { iris: 0x9ad65a, style: 'human', irisSize: 0.62, glow: 0.9, lid: 0xe0d6c4 },
  springs: [
    { bones: ['capeL1', 'capeL2', 'capeL3', 'capeL4', 'capeL5'], stiffness: 30, damping: 5, gravity: 0.6 },
    { bones: ['capeC1', 'capeC2', 'capeC3', 'capeC4', 'capeC5'], stiffness: 30, damping: 5, gravity: 0.6 },
    { bones: ['capeR1', 'capeR2', 'capeR3', 'capeR4', 'capeR5'], stiffness: 30, damping: 5, gravity: 0.6 },
  ],
  style: { stance: 0.9, weight: 0.25, hunch: 0.4, guard: 'caster' },
};
