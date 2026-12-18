// NÉBULO — El Astrónomo de las Mil Órbitas. Tall upright owl scholar: night-blue astronomer's robe
// embroidered with constellations, a feather ruff, brass monocle, an astrolabe floating at his back
// and an open tome in hand.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, panel, rigCurve, type Build } from '../anatomy.ts';

export const nebuloArt: ArtDef = {
  id: 'nebulo', v: 1,
  prop: { height: 2.0, head: 0.17, shoulder: 0.1, hip: 0.055, leg: 0.46, arm: 0.44, neck: 0.015, digitigrade: true },
  zones: {
    feather: { color: 0x8a6a4a, color2: 0x4a3426, pattern: 'feather', scale: 1.1, rough: 0.8 },
    disc: { color: 0xd8c8aa, color2: 0xa89070, pattern: 'feather', scale: 2, rough: 0.85 },
    robe: { color: 0x1f2550, color2: 0x12163a, pattern: 'cloth', rough: 0.75, wear: 0.4 },
    stars: { color: 0xffd36a, emissive: 0xffd36a, glow: 1.6, rough: 0.3 },
    brass: { color: 0xc8a24a, color2: 0x6a5020, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.7 },
    beak: { color: 0x3a3028, color2: 0x8a7a60, pattern: 'plain', rough: 0.35 },
    talon: { color: 0xc8a050, color2: 0x2a2018, pattern: 'scales', scale: 2, rough: 0.5 },
    paper: { color: 0xe8dcbc, color2: 0xb8a880, pattern: 'cloth', scale: 3, rough: 0.9 },
    book: { color: 0x6a2a2a, color2: 0x3a1414, pattern: 'leather', rough: 0.6, wear: 0.6 },
    lens: { color: 0x9ab8ff, emissive: 0x9ab8ff, glow: 0.6, rough: 0.05 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    for (const [n, x, z] of [['robeF', 0, 1], ['robeB', 0, -1], ['robeL', 1, 0], ['robeR', -1, 0]] as const) {
      rigCurve(sk, n, 'hips', add(hp, [x * 0.12 * u, 0.0, z * 0.11 * u]), add(hp, [x * 0.17 * u, -0.35 * u, z * 0.15 * u]), add(hp, [x * 0.2 * u, -0.78 * u, z * 0.17 * u]), 4);
    }
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'feather', torsoZone: 'robe', armZone: 'robe', legZone: 'robe', muscle: 0.9, chest: 1.05, waist: 0.95, belly: 0.3, hand: 'claw', handZone: 'feather', nailZone: 'beak', foot: 'talon', footZone: 'talon', defn: 0 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips'), nk = sk.p('neck');
    // robe body, sash, wide sleeves; constellations as small emissive studs
    s.tor('spine', add(sp, [0, -0.06 * u, 0]), 0.125 * u, 0.02 * u, 'brass', { k: 0.008 * u });
    s.sym(() => {
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.05), lerp(E, W, 0.95), 0.055 * u, 0.1 * u, 'robe', { k: 0.02 * u });
      s.tor('foreL', lerp(E, W, 0.93), 0.095 * u, 0.01 * u, 'brass', { k: 0.006 * u, rot: [0, 0, -35] });
    });
    const stars: [string, number, number, number][] = [['chest', 0.06, 0.1, 0.12], ['chest', 0.1, 0.0, 0.11], ['chest', -0.04, 0.04, 0.13], ['spine', -0.07, 0.02, 0.1], ['spine', 0.05, -0.04, 0.11], ['chest', -0.1, 0.12, 0.09]];
    for (const [bn, x, y, z] of stars) s.sph(bn, add(sk.p(bn), [x * u, y * u, z * u]), 0.009 * u, 'stars', { k: 0.002 * u });
    // robe skirt panels (spring chains) — split so the legs can stride
    s.piece('robe', 0.008 * u, () => {
      panel(s, sk, 'robeF', 4, 0.1 * u, 0.14 * u, 0.008 * u, 'robe');
      panel(s, sk, 'robeB', 4, 0.14 * u, 0.2 * u, 0.008 * u, 'robe');
      panel(s, sk, 'robeL', 4, 0.07 * u, 0.1 * u, 0.008 * u, 'robe');
      panel(s, sk, 'robeR', 4, 0.07 * u, 0.1 * u, 0.008 * u, 'robe');
      s.sph('robeF3', lerp(sk.p('robeF3'), sk.p('robeF4'), 0.5), 0.012 * u, 'stars', { k: 0.002 * u });
      s.sph('robeB2', lerp(sk.p('robeB2'), sk.p('robeB3'), 0.4), 0.012 * u, 'stars', { k: 0.002 * u });
    });
    // feather ruff (gorget)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      s.cap('chest', add(nk, [Math.sin(a) * 0.04 * u, -0.02 * u, Math.cos(a) * 0.04 * u]), add(nk, [Math.sin(a) * 0.15 * u, -0.1 * u, Math.cos(a) * 0.13 * u]), 0.05 * u, 0.014 * u, 'disc', { k: 0.03 * u });
    }
    // owl head: big round cranium, facial disc, small hooked beak, ear tufts, monocle
    s.piece('head', 0.0048 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.52, 0.0), [0.46 * hl, 0.46 * hl, 0.42 * hl], 'feather', { k: 0.06 * hl });
      s.ell('head', at(0, 0.5, 0.18), [0.4 * hl, 0.36 * hl, 0.26 * hl], 'disc', { k: 0.06 * hl });
      s.sym(() => {
        s.sph('head', at(0.17, 0.55, 0.42), 0.15 * hl, 'disc', { op: 'sub', k: 0.06 * hl });
        s.cap('browL', at(0.05, 0.72, 0.38), at(0.34, 0.8, 0.26), 0.05 * hl, 0.025 * hl, 'feather', { k: 0.04 * hl });
        s.cap('head', at(0.3, 0.85, 0.05), at(0.42, 1.18, -0.08), 0.08 * hl, 0.012 * hl, 'feather', { k: 0.04 * hl });
      });
      s.cap('head', at(0, 0.56, 0.44), at(0, 0.36, 0.5), 0.05 * hl, 0.012 * hl, 'beak', { k: 0.03 * hl });
      s.cap('jaw', at(0, 0.36, 0.38), at(0, 0.32, 0.44), 0.03 * hl, 0.01 * hl, 'beak', { k: 0.02 * hl });
      s.tor('head', at(-0.17, 0.55, 0.38), 0.11 * hl, 0.014 * hl, 'brass', { k: 0.004 * hl });
      s.cap('head', at(-0.27, 0.5, 0.36), at(-0.36, 0.2, 0.3), 0.005 * hl, 0.005 * hl, 'brass', { k: 0.004 * hl });
    });
    // floating astrolabe behind the back (rigid on chest)
    s.rigid('astrolabe', 'chest', () => {
      const c = add(ch, [0, 0.2 * u, -0.3 * u]);
      s.tor('chest', c, 0.26 * u, 0.012 * u, 'brass', { k: 0.004 * u, rot: [90, 0, 0] });
      s.tor('chest', c, 0.21 * u, 0.008 * u, 'brass', { k: 0.004 * u, rot: [90, 0, 35] });
      s.tor('chest', c, 0.17 * u, 0.008 * u, 'brass', { k: 0.004 * u, rot: [30, 60, 0] });
      s.sph('chest', c, 0.05 * u, 'lens', { k: 0.01 * u });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.sph('chest', add(c, [Math.cos(a) * 0.26 * u, Math.sin(a) * 0.26 * u, 0]), 0.016 * u, 'stars', { k: 0.004 * u }); }
    }, { cell: 0.004 * u, budget: 5000 });
    // open tome held in the off hand
    s.rigid('tome', 'handL', () => {
      const W = sk.p('handL'), c = add(W, [0.05 * u, -0.06 * u, 0.1 * u]);
      s.box('handL', add(c, [0.075 * u, 0, 0]), [0.075 * u, 0.008 * u, 0.1 * u], 0.004 * u, 'book', { k: 0.002 * u, rot: [0, 0, 12] });
      s.box('handL', add(c, [-0.075 * u, 0, 0]), [0.075 * u, 0.008 * u, 0.1 * u], 0.004 * u, 'book', { k: 0.002 * u, rot: [0, 0, -12] });
      s.box('handL', add(c, [0.07 * u, 0.018 * u, 0]), [0.068 * u, 0.012 * u, 0.092 * u], 0.003 * u, 'paper', { k: 0.002 * u, rot: [0, 0, 10] });
      s.box('handL', add(c, [-0.07 * u, 0.018 * u, 0]), [0.068 * u, 0.012 * u, 0.092 * u], 0.003 * u, 'paper', { k: 0.002 * u, rot: [0, 0, -10] });
    }, { cell: 0.004 * u, budget: 2500 });
  },
  eyes: { hf: [0.17, 0.55, 0.3], iris: 0xffb020, style: 'beast', irisSize: 0.9, rf: 0.11, glow: 0.7, lid: 0x8a6a4a, pupil: 'round' },
  springs: ['robeF', 'robeB', 'robeL', 'robeR'].map((p) => ({ bones: [p + '1', p + '2', p + '3', p + '4'], stiffness: 45, damping: 7, gravity: 0.6 })),
  style: { stance: 0.85, weight: 0.45, guard: 'caster' },
};
