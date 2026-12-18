// PRISMA — El Ilusionista de Mil Caras. Lithe chameleon showman: black tailcoat with long tails,
// crimson waistcoat, top hat, turret eyes, a spiral-curled tail and a crystal sword-cane.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, panel, rigCurve, tube, type Build } from '../anatomy.ts';

export const prismaArt: ArtDef = {
  id: 'prisma', v: 1,
  prop: { height: 1.9, head: 0.155, shoulder: 0.1, hip: 0.05, leg: 0.5, arm: 0.45, hunch: 0.03 },
  zones: {
    scales: { color: 0x2fbfa0, color2: 0x1a6a5a, pattern: 'scales', scale: 1.8, rough: 0.4, sss: 0.3 },
    belly: { color: 0xc8e8a0, color2: 0x8ac070, pattern: 'scales', scale: 1.2, rough: 0.45 },
    coat: { color: 0x1c1a2b, color2: 0x30284a, pattern: 'cloth', rough: 0.6, wear: 0.3 },
    vest: { color: 0xc8203f, color2: 0x6a1020, pattern: 'cloth', scale: 2, rough: 0.55 },
    shirt: { color: 0xf2f0f8, color2: 0xc8c4d8, pattern: 'cloth', rough: 0.7 },
    gold: { color: 0xffcf4a, pattern: 'metal', rough: 0.25, metal: 1, wear: 0.4 },
    crystal: { color: 0x8a3cff, color2: 0xd8c0ff, pattern: 'crystal', emissive: 0x8a3cff, glow: 0.9, rough: 0.05, sss: 0.6 },
    glove: { color: 0xf2f0f8, color2: 0xb8b4c8, pattern: 'leather', rough: 0.5 },
    boot: { color: 0x14121c, color2: 0x3a3450, pattern: 'leather', rough: 0.3, wear: 0.3 },
    mouth: { color: 0x3a1020, rough: 0.6 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    for (const sd of [1, -1]) rigCurve(sk, 'tails' + (sd > 0 ? 'L' : 'R'), 'hips', add(hp, [sd * 0.06 * u, 0.05 * u, -0.11 * u]), add(hp, [sd * 0.08 * u, -0.3 * u, -0.15 * u]), add(hp, [sd * 0.08 * u, -0.62 * u, -0.17 * u]), 4);
    // curled tail: spiral built from three curve pieces
    const pts: [number, number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const t = i / 8, a = t * Math.PI * 2.2, r = 0.32 * (1 - t * 0.75);
      pts.push([0, -0.05 - (1 - Math.cos(a)) * r * 0.6, -0.12 - Math.sin(a) * r - t * 0.1]);
    }
    sk.chain('tail', 'hips', pts.map(([x, y, z]) => add(hp, [x * u, y * u, z * u])));
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'scales', torsoZone: 'coat', armZone: 'coat', legZone: 'coat', muscle: 0.85, chest: 0.95, waist: 0.82, hand: 'open', handZone: 'glove', foot: 'boot', footZone: 'boot', defn: 0 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips'), nk = sk.p('neck');
    // waistcoat + shirt front + cravat
    s.ell('chest', add(ch, [0, -0.02 * u, 0.08 * u]), [0.1 * u, 0.22 * u, 0.07 * u], 'vest', { op: 'paint' });
    s.ell('spine', add(sp, [0, 0.02 * u, 0.07 * u]), [0.09 * u, 0.14 * u, 0.06 * u], 'vest', { op: 'paint' });
    s.ell('chest', add(ch, [0, 0.12 * u, 0.1 * u]), [0.04 * u, 0.1 * u, 0.06 * u], 'shirt', { op: 'paint' });
    for (let i = 0; i < 3; i++) s.sph('spine', add(sp, [0, (0.08 - i * 0.06) * u, 0.1 * u]), 0.011 * u, 'gold', { k: 0.003 * u });
    s.cap('chest', add(nk, [-0.03 * u, -0.02 * u, 0.07 * u]), add(nk, [0.03 * u, -0.02 * u, 0.07 * u]), 0.022 * u, 0.022 * u, 'vest', { k: 0.01 * u });
    // coat lapels and cuffs
    s.sym(() => {
      s.cap('chest', add(ch, [0.06 * u, 0.2 * u, 0.08 * u]), add(sp, [0.08 * u, 0.06 * u, 0.08 * u]), 0.02 * u, 0.012 * u, 'coat', { k: 0.008 * u });
      const E = sk.p('foreL'), W = sk.p('handL');
      s.tor('foreL', lerp(E, W, 0.9), 0.05 * u, 0.014 * u, 'shirt', { k: 0.006 * u, rot: [0, 0, -35] });
    });
    s.piece('coattails', 0.007 * u, () => { panel(s, sk, 'tailsL', 4, 0.08 * u, 0.06 * u, 0.01 * u, 'coat'); panel(s, sk, 'tailsR', 4, 0.08 * u, 0.06 * u, 0.01 * u, 'coat'); });
    s.piece('tail', 0.007 * u, () => tube(s, sk, 'tail', 9, 0.06 * u, 0.018 * u, 'scales', { k: 0.03 * u }));
    // chameleon head: casque crest, long jaw, turret eyes
    s.piece('head', 0.0048 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.5, 0.0), [0.3 * hl, 0.32 * hl, 0.4 * hl], 'scales', { k: 0.06 * hl });
      s.cap('head', at(0, 0.45, 0.1), at(0, 0.36, 0.5), 0.22 * hl, 0.1 * hl, 'scales', { k: 0.08 * hl });
      s.cap('jaw', at(0, 0.28, 0.0), at(0, 0.24, 0.46), 0.18 * hl, 0.07 * hl, 'belly', { k: 0.06 * hl });
      s.box('jaw', at(0, 0.32, 0.36), [0.12 * hl, 0.012 * hl, 0.16 * hl], 0.006 * hl, 'mouth', { op: 'sub', k: 0.01 * hl });
      // casque ridge sweeping back
      s.cap('head', at(0, 0.8, 0.2), at(0, 0.95, -0.35), 0.04 * hl, 0.12 * hl, 'scales', { k: 0.05 * hl });
      s.sym(() => {
        // turret eye cones
        s.cap('browL', at(0.18, 0.56, 0.1), at(0.31, 0.6, 0.18), 0.13 * hl, 0.08 * hl, 'scales', { k: 0.03 * hl });
        // throat stripe
        s.cap('jaw', at(0.12, 0.2, 0.2), at(0.08, 0.05, -0.1), 0.03 * hl, 0.02 * hl, 'belly', { op: 'paint' });
      });
    });
    // top hat with a crimson band and a crystal pin
    s.rigid('tophat', 'head', () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.cyl('head', at(0, 0.95, -0.08), 0.5 * hl, 0.02 * hl, 0.015 * hl, 'coat', { k: 0.01 * hl, rot: [-10, 0, 0] });
      s.cap('head', at(0, 0.95, -0.08), at(0, 1.55, -0.18), 0.3 * hl, 0.33 * hl, 'coat', { k: 0.02 * hl });
      s.cyl('head', at(0, 1.07, -0.1), 0.315 * hl, 0.06 * hl, 0.01 * hl, 'vest', { k: 0.01 * hl, rot: [-10, 0, 0] });
      s.sph('head', at(0.2, 1.08, 0.18), 0.05 * hl, 'crystal', { k: 0.01 * hl });
    }, { cell: 0.0045 * u, budget: 4000 });
    // crystal sword-cane: gold knob, thin faceted blade
    s.rigid('rapier', 'weapon', () => {
      s.sph('weapon', [0, -0.08 * u, 0], 0.035 * u, 'gold', { k: 0.01 * u });
      s.cap('weapon', [0, -0.06 * u, 0], [0, 0.1 * u, 0], 0.016 * u, 0.016 * u, 'coat', { k: 0.005 * u });
      s.tor('weapon', [0, 0.12 * u, 0], 0.045 * u, 0.008 * u, 'gold', { k: 0.004 * u });
      s.wedge('weapon', [0, 0.55 * u, 0], [0.018 * u, 0.42 * u, 0.008 * u], 0.15, 'crystal', { k: 0.004 * u, rot: [0, 0, 0] });
      s.cap('weapon', [0, 0.95 * u, 0], [0, 1.02 * u, 0], 0.012 * u, 0.001 * u, 'crystal', { k: 0.004 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0035 * u, budget: 3000 });
  },
  eyes: { hf: [0.33, 0.6, 0.2], iris: 0xffcf4a, style: 'beast', irisSize: 0.55, rf: 0.075, glow: 0.6, lid: 0x2fbfa0, pupil: 'round' },
  springs: [
    { bones: ['tailsL1', 'tailsL2', 'tailsL3', 'tailsL4'], stiffness: 35, damping: 6, gravity: 0.5 },
    { bones: ['tailsR1', 'tailsR2', 'tailsR3', 'tailsR4'], stiffness: 35, damping: 6, gravity: 0.5 },
  ],
  style: { stance: 0.95, weight: 0.2, guard: 'blade' },
};
