// GLITCH — El Fantasma de la Red. Wiry cyber-ninja in a black fibre suit with neon circuitry, a
// helmet with feline ears and a V-shaped neon visor, a data scarf that dissolves into light and twin energy blades.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, panel, rigCurve, type Build } from '../anatomy.ts';

export const glitchArt: ArtDef = {
  id: 'glitch', v: 1,
  prop: { height: 1.8, head: 0.165, shoulder: 0.105, hip: 0.05, leg: 0.5, arm: 0.44 },
  zones: {
    fiber: { color: 0x111118, color2: 0x2a2a36, pattern: 'cloth', scale: 1.4, rough: 0.55 },
    armor: { color: 0x2a2a36, color2: 0x8890a6, pattern: 'plain', rough: 0.25, metal: 0.6, wear: 0.7 },
    neon: { color: 0x22f0ff, emissive: 0x22f0ff, glow: 3.2, flow: 3 },
    neon2: { color: 0xff2bd6, emissive: 0xff2bd6, glow: 3.0, flow: 3 },
    visor: { color: 0x061018, color2: 0x22f0ff, pattern: 'energy', emissive: 0x22f0ff, glow: 2.2, flow: 4 },
    scarf: { color: 0xff2bd6, color2: 0x22f0ff, pattern: 'energy', emissive: 0xff2bd6, glow: 1.5, flow: 4 },
    blade: { color: 0x22f0ff, color2: 0xffffff, pattern: 'energy', emissive: 0x22f0ff, glow: 4, flow: 6, alpha: 0.7 },
    steel: { color: 0x8890a6, pattern: 'metal', rough: 0.25, metal: 1, wear: 0.5 },
  },
  rig: (sk) => {
    const nk = sk.p('neck'), u = sk.H / 1.8;
    rigCurve(sk, 'scarf', 'neck', add(nk, [-0.04 * u, 0.0, -0.06 * u]), add(nk, [-0.1 * u, -0.15 * u, -0.2 * u]), add(nk, [-0.2 * u, -0.7 * u, -0.35 * u]), 7);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'fiber', muscle: 0.9, chest: 1.0, waist: 0.84, armT: 0.92, legT: 0.95, hand: 'grip', handZone: 'armor', foot: 'boot', footZone: 'armor', defn: 0.7 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // segmented chest armour and spine plates
    s.box('chest', add(ch, [0, 0.07 * u, 0.06 * u]), [0.12 * u, 0.08 * u, 0.06 * u], 0.045 * u, 'armor', { k: 0.006 * u, rot: [12, 0, 0] });
    for (let i = 0; i < 4; i++) s.box('spine', add(sp, [0, 0.1 * u - i * 0.055 * u, 0.09 * u]), [0.075 * u - i * 0.005 * u, 0.02 * u, 0.02 * u], 0.012 * u, 'armor', { k: 0.004 * u });
    for (let i = 0; i < 5; i++) s.box('chest', add(ch, [0, 0.15 * u - i * 0.07 * u, -0.105 * u]), [0.03 * u, 0.025 * u, 0.02 * u], 0.01 * u, 'armor', { k: 0.004 * u });
    // neon circuitry painted along limbs and torso
    s.sym(() => {
      s.cap('chest', add(ch, [0.13 * u, 0.12 * u, 0.06 * u]), add(sp, [0.08 * u, -0.06 * u, 0.08 * u]), 0.0045 * u, 0.0045 * u, 'neon', { op: 'paint' });
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL'), T = sk.p('thighL'), K = sk.p('shinL'), F = sk.p('footL');
      s.cap('armL', add(A, [0, 0.03 * u, 0.04 * u]), add(E, [0, 0.02 * u, 0.04 * u]), 0.004 * u, 0.004 * u, 'neon', { op: 'paint' });
      s.cap('thighL', add(T, [0.08 * u, 0, 0]), add(K, [0.05 * u, 0, 0]), 0.004 * u, 0.004 * u, 'neon2', { op: 'paint' });
      s.box('armL', add(A, [0.03 * u, 0.02 * u, 0]), [0.05 * u, 0.02 * u, 0.06 * u], 0.012 * u, 'armor', { k: 0.004 * u, rot: [0, 0, -35] });
      s.cap('foreL', lerp(E, W, 0.35), lerp(E, W, 0.95), 0.04 * u, 0.034 * u, 'armor', { k: 0.004 * u });
      s.tor('foreL', lerp(E, W, 0.6), 0.04 * u, 0.004 * u, 'neon', { k: 0.002 * u, rot: [0, 0, -36] });
      s.cap('shinL', lerp(K, F, 0.15), lerp(K, F, 0.85), 0.045 * u, 0.036 * u, 'armor', { k: 0.005 * u });
      s.box('thighL', add(lerp(T, K, 0.45), [0.06 * u, 0, 0]), [0.01 * u, 0.06 * u, 0.035 * u], 0.006 * u, 'steel', { k: 0.004 * u });
    });
    s.tor('hips', add(hp, [0, 0.03 * u, 0]), 0.125 * u, 0.012 * u, 'armor', { k: 0.004 * u });
    s.sph('hips', add(hp, [0, 0.03 * u, 0.135 * u]), 0.02 * u, 'neon', { k: 0.004 * u });
    // helmet: feline ears and V visor (no visible face)
    s.piece('head', 0.0042 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.58, -0.06), [0.32 * hl, 0.42 * hl, 0.4 * hl], 'armor', { k: 0.04 * hl });
      s.ell('head', at(0, 0.32, 0.12), [0.24 * hl, 0.24 * hl, 0.26 * hl], 'armor', { k: 0.08 * hl });
      s.cap('head', at(0, 0.18, -0.12), at(0, 0.45, -0.14), 0.17 * hl, 0.17 * hl, 'fiber', { k: 0.05 * hl });
      // V visor carved in and filled with light
      s.sym(() => {
        s.box('head', at(0.13, 0.58, 0.33), [0.16 * hl, 0.035 * hl, 0.09 * hl], 0.02 * hl, 'visor', { op: 'sub', k: 0.01 * hl, rot: [0, -25, -22] });
        s.box('head', at(0.13, 0.58, 0.3), [0.15 * hl, 0.03 * hl, 0.05 * hl], 0.02 * hl, 'visor', { k: 0.005 * hl, rot: [0, -25, -22] });
        // ears
        s.cap('head', at(0.18, 0.88, -0.08), at(0.3, 1.25, -0.12), 0.08 * hl, 0.01 * hl, 'armor', { k: 0.03 * hl });
        s.cap('head', at(0.2, 0.92, -0.04), at(0.29, 1.18, -0.08), 0.025 * hl, 0.006 * hl, 'neon2', { k: 0.01 * hl });
        // jaw vents
        for (let i = 0; i < 3; i++) s.box('head', at(0.17, 0.25 + i * 0.05, 0.25), [0.05 * hl, 0.01 * hl, 0.04 * hl], 0.005 * hl, 'neon', { op: 'sub', k: 0.004 * hl, rot: [0, -40, 0] });
      });
      s.box('head', at(0, 0.82, 0.3), [0.02 * hl, 0.12 * hl, 0.04 * hl], 0.01 * hl, 'neon', { k: 0.01 * hl, rot: [-30, 0, 0] });
    });
    s.piece('scarf', 0.006 * u, () => panel(s, sk, 'scarf', 7, 0.07 * u, 0.03 * u, 0.007 * u, 'scarf'));
    // twin energy blades (emitter hilts + translucent blades)
    const hilt = (bone: string) => () => {
      s.cyl(bone, [0, 0.0, 0], 0.017 * u, 0.07 * u, 0.006 * u, 'armor', { k: 0.003 * u });
      s.tor(bone, [0, 0.07 * u, 0], 0.02 * u, 0.006 * u, 'neon', { k: 0.003 * u });
      s.box(bone, [0, 0.085 * u, 0], [0.03 * u, 0.012 * u, 0.02 * u], 0.006 * u, 'steel', { k: 0.003 * u });
    };
    const bladeE = (bone: string) => () => {
      s.wedge(bone, [0, 0.36 * u, 0], [0.022 * u, 0.27 * u, 0.006 * u], 0.15, 'blade', { k: 0.006 * u });
      s.cap(bone, [-0.012 * u, 0.6 * u, 0], [0.01 * u, 0.7 * u, 0], 0.01 * u, 0.001 * u, 'blade', { k: 0.008 * u });
    };
    s.rigid('hiltR', 'weapon', hilt('weapon'), { local: true, attachRot: [90, 0, 0], cell: 0.0035 * u, budget: 2000 });
    s.rigid('hiltL', 'fingL', hilt('fingL'), { local: true, attachRot: [90, 0, 0], cell: 0.0035 * u, budget: 2000 });
    s.rigid('bladeR', 'weapon', bladeE('weapon'), { local: true, attachRot: [90, 0, 0], cell: 0.004 * u, transparent: true, budget: 1500 });
    s.rigid('bladeL', 'fingL', bladeE('fingL'), { local: true, attachRot: [90, 0, 0], cell: 0.004 * u, transparent: true, budget: 1500 });
  },
  eyes: { iris: 0x22f0ff, style: 'none' },
  springs: [{ bones: ['scarf1', 'scarf2', 'scarf3', 'scarf4', 'scarf5', 'scarf6', 'scarf7'], stiffness: 16, damping: 4, gravity: 0.15 }],
  style: { stance: 1.15, weight: 0.2, guard: 'blade' },
};
