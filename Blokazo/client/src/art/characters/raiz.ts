// RAÍZ — El Maestro del Bonsái Eterno. Ancient turtle master, deeply hunched under a massive shell
// with a cherry tree in bloom growing from it; long white brows and beard, worn gi, red sash, gnarled staff.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

export const raizArt: ArtDef = {
  id: 'raiz', v: 1,
  prop: { height: 2.0, head: 0.16, shoulder: 0.12, hip: 0.056, leg: 0.42, arm: 0.45, hunch: 0.13, neck: 0.03, armAngle: 60 },
  zones: {
    skin: { color: 0x7a9a5a, color2: 0x56703e, pattern: 'skin', scale: 1.6, rough: 0.6, sss: 0.25, wear: 0.4 },
    shell: { color: 0x5b3f2a, color2: 0x8a6440, pattern: 'rock', scale: 0.8, rough: 0.55, wear: 0.8 },
    shellRim: { color: 0xc8b088, color2: 0x8a7050, pattern: 'wood', rough: 0.6 },
    gi: { color: 0xb8a888, color2: 0x7a6a50, pattern: 'cloth', rough: 0.85, wear: 0.6 },
    sash: { color: 0xa82e2e, color2: 0x6a1818, pattern: 'cloth', rough: 0.8 },
    bark: { color: 0x4a3222, color2: 0x7a5a3a, pattern: 'wood', scale: 2, rough: 0.8 },
    blossom: { color: 0xffa8c8, color2: 0xffe0ec, pattern: 'plain', rough: 0.7, sss: 0.7, emissive: 0x401020, glow: 0.3 },
    beard: { color: 0xf2efe8, color2: 0xc8c4b8, pattern: 'fur', scale: 1.6, rough: 0.8 },
    beak: { color: 0x3a3a2a, color2: 0x6a6a4a, pattern: 'plain', rough: 0.4 },
    jade: { color: 0x3fbf8a, emissive: 0x1a6a4a, glow: 0.8, rough: 0.2 },
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', torsoZone: 'gi', armZone: 'gi', legZone: 'gi', muscle: 1.05, chest: 1.05, waist: 1.1, belly: 0.5, hand: 'open', handZone: 'skin', foot: 'paw', footZone: 'skin', defn: 0, handS: 1.3 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // gi wrap: crossed lapels, rolled sleeves showing forearms, red sash
    s.sym(() => {
      s.box('chest', add(ch, [0.04 * u, 0.04 * u, 0.12 * u]), [0.02 * u, 0.16 * u, 0.01 * u], 0.006 * u, 'gi', { k: 0.006 * u, rot: [-8, 0, -30] });
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.25), W, 0.045 * u, 0.035 * u, 'skin', { k: 0.02 * u });
      s.tor('foreL', lerp(E, W, 0.22), 0.058 * u, 0.018 * u, 'gi', { k: 0.008 * u, rot: [0, 0, -33] });
      const K = sk.p('shinL'), A = sk.p('footL');
      s.cap('shinL', lerp(K, A, 0.55), A, 0.04 * u, 0.034 * u, 'skin', { k: 0.02 * u });
      s.tor('shinL', lerp(K, A, 0.55), 0.06 * u, 0.016 * u, 'gi', { k: 0.008 * u });
      s.cap('thighL', sk.p('thighL'), K, 0.1 * u, 0.075 * u, 'gi', { k: 0.03 * u });
    });
    s.tor('hips', add(hp, [0, 0.07 * u, 0.0]), 0.15 * u, 0.03 * u, 'sash', { k: 0.012 * u });
    s.box('hips', add(hp, [0.05 * u, -0.04 * u, 0.15 * u]), [0.025 * u, 0.1 * u, 0.012 * u], 0.008 * u, 'sash', { k: 0.008 * u, rot: [-8, 0, 12] });
    // the great shell, with a raised rim and plates
    s.ell('chest', add(sp, [0, 0.12 * u, -0.2 * u]), [0.28 * u, 0.33 * u, 0.2 * u], 'shell', { k: 0.03 * u, rot: [-14, 0, 0] });
    s.tor('chest', add(sp, [0, 0.11 * u, -0.17 * u]), 0.27 * u, 0.035 * u, 'shellRim', { k: 0.02 * u, rot: [76, 0, 0] });
    for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) s.box('chest', add(sp, [j * 0.13 * u, (0.3 - i * 0.17) * u, -0.36 * u + Math.abs(j) * 0.05 * u + Math.abs(i - 1) * 0.04 * u]), [0.055 * u, 0.065 * u, 0.02 * u], 0.03 * u, 'shell', { k: 0.02 * u, rot: [-14 - (i - 1) * 20, j * 30, 0] });
    // the cherry tree growing from the shell
    s.rigid('tree', 'chest', () => {
      const base = add(sp, [0.06 * u, 0.36 * u, -0.38 * u]);
      const br: [V3, V3, number][] = [
        [base, add(base, [0.05 * u, 0.3 * u, -0.08 * u]), 0.05],
        [add(base, [0.05 * u, 0.3 * u, -0.08 * u]), add(base, [-0.12 * u, 0.5 * u, -0.05 * u]), 0.035],
        [add(base, [0.05 * u, 0.3 * u, -0.08 * u]), add(base, [0.22 * u, 0.45 * u, -0.12 * u]), 0.03],
        [add(base, [-0.12 * u, 0.5 * u, -0.05 * u]), add(base, [-0.3 * u, 0.55 * u, -0.1 * u]), 0.02],
      ];
      for (const [a, c, r] of br) s.cap('chest', a, c, r * u, r * 0.7 * u, 'bark', { k: 0.02 * u });
      const blooms: [number, number, number, number][] = [[-0.12, 0.58, -0.05, 0.12], [0.22, 0.52, -0.12, 0.11], [-0.3, 0.6, -0.1, 0.09], [0.05, 0.62, -0.1, 0.1], [0.12, 0.42, -0.2, 0.08], [-0.22, 0.48, 0.02, 0.08]];
      for (const [x, y, z, r] of blooms) {
        s.sph('chest', add(base, [x * u, y * u, z * u]), r * u, 'blossom', { k: 0.05 * u });
        for (let i = 0; i < 4; i++) s.sph('chest', add(base, [(x + Math.cos(i * 1.7) * r * 0.8) * u, (y + Math.sin(i * 2.3) * r * 0.5) * u, (z + Math.sin(i * 1.3) * r * 0.7) * u]), r * 0.55 * u, 'blossom', { k: 0.04 * u });
      }
    }, { cell: 0.007 * u, budget: 7000 });
    face(s, sk, { zone: 'skin', lip: 'beak', jaw: 1.0, brow: 1.3, nose: 0.6, cheek: 1.2, muzzle: 0.45, ears: 'none', skull: 1.0 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // beak-like mouth ridge
      s.cap('head', at(-0.12, 0.28, 0.4), at(0.12, 0.28, 0.4), 0.025 * hl, 0.025 * hl, 'beak', { k: 0.03 * hl });
      // long white brows sweeping down and a long beard
      s.sym(() => {
        s.cap('browL', at(0.08, 0.66, 0.34), at(0.36, 0.5, 0.26), 0.05 * hl, 0.01 * hl, 'beard', { k: 0.03 * hl });
        s.cap('browL', at(0.36, 0.5, 0.26), at(0.48, 0.2, 0.18), 0.02 * hl, 0.004 * hl, 'beard', { k: 0.02 * hl });
        s.cap('jaw', at(0.12, 0.15, 0.3), at(0.18, -0.6, 0.38), 0.09 * hl, 0.02 * hl, 'beard', { k: 0.05 * hl });
      });
      s.cap('jaw', at(0, 0.1, 0.34), at(0, -0.9, 0.42), 0.12 * hl, 0.02 * hl, 'beard', { k: 0.06 * hl });
      s.cap('head', at(-0.1, 0.3, 0.44), at(-0.32, 0.22, 0.48), 0.03 * hl, 0.005 * hl, 'beard', { k: 0.02 * hl });
      s.cap('head', at(0.1, 0.3, 0.44), at(0.32, 0.22, 0.48), 0.03 * hl, 0.005 * hl, 'beard', { k: 0.02 * hl });
      // wrinkles on the brow
      for (let i = 0; i < 3; i++) s.cap('head', at(-0.16, 0.76 + i * 0.05, 0.3 - i * 0.02), at(0.16, 0.76 + i * 0.05, 0.3 - i * 0.02), 0.008 * hl, 0.008 * hl, 'skin', { op: 'sub', k: 0.01 * hl });
    });
    // gnarled staff with a jade knot
    s.rigid('staff', 'weapon', () => {
      const pts: V3[] = [[0, -0.55 * u, 0], [0.02 * u, -0.1 * u, 0.01 * u], [-0.015 * u, 0.4 * u, 0], [0.025 * u, 0.85 * u, -0.01 * u], [0, 1.05 * u, 0.02 * u]];
      for (let i = 0; i < pts.length - 1; i++) s.cap('weapon', pts[i], pts[i + 1], (0.024 - i * 0.002) * u, (0.022 - i * 0.002) * u, 'bark', { k: 0.012 * u });
      s.sph('weapon', [0.0, 1.08 * u, 0.02 * u], 0.045 * u, 'bark', { k: 0.03 * u });
      s.sph('weapon', [0.0, 1.1 * u, 0.06 * u], 0.025 * u, 'jade', { k: 0.006 * u });
      s.tor('weapon', [0, 0.85 * u, 0], 0.03 * u, 0.008 * u, 'sash', { k: 0.004 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.005 * u, budget: 4000 });
  },
  eyes: { iris: 0x3a2a1a, style: 'human', irisSize: 0.66, glow: 0.2, lid: 0x7a9a5a },
  style: { stance: 1.1, weight: 0.5, hunch: 1, guard: 'caster' },
};
