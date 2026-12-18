// UMBRA — El Aullido de la Luna Nueva. Hunched blue-black werewolf with a smoke mane, amethyst
// crystals along shoulders and spine, long claws and an enormous smoke tail.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, rigCurve, tube, type Build } from '../anatomy.ts';

export const umbraArt: ArtDef = {
  id: 'umbra', v: 1,
  prop: { height: 2.1, head: 0.16, shoulder: 0.13, hip: 0.052, leg: 0.46, arm: 0.5, hunch: 0.12, digitigrade: true, armAngle: 60 },
  zones: {
    fur: { color: 0x1e1a30, color2: 0x3a3060, pattern: 'fur', scale: 1.2, rough: 0.8 },
    furLight: { color: 0x3a2f66, color2: 0x6a5a9a, pattern: 'fur', scale: 1.4, rough: 0.8 },
    smoke: { color: 0x241a40, color2: 0xb35cff, pattern: 'energy', emissive: 0x7a3acc, glow: 0.9, flow: 0.4 },
    crystal: { color: 0xb35cff, color2: 0xe0a8ff, pattern: 'crystal', rough: 0.1, emissive: 0xb35cff, glow: 2.2, alpha: 0.75 },
    claw: { color: 0x1a1620, color2: 0x5a4a6a, pattern: 'plain', rough: 0.3 },
    skin: { color: 0x2a2234, color2: 0x4a3a50, pattern: 'leather', rough: 0.55 },
    nose: { color: 0x0c0a10, pattern: 'leather', rough: 0.25 },
    wrap: { color: 0x4a3a5a, color2: 0x2a2234, pattern: 'cloth', rough: 0.85, wear: 0.5 },
    silver: { color: 0xb8b8c8, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.6 },
    mouth: { color: 0x2a0a1a, emissive: 0x6a1a8a, glow: 0.5 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    rigCurve(sk, 'tail', 'hips', add(hp, [0, 0.02 * u, -0.12 * u]), add(hp, [0, -0.2 * u, -0.5 * u]), add(hp, [0, -0.5 * u, -0.9 * u]), 6);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'fur', muscle: 1.25, chest: 1.15, waist: 0.82, traps: 1.5, armT: 1.0, legT: 1.05, neckT: 1.4, hand: 'claw', handZone: 'skin', nailZone: 'claw', foot: 'talon', footZone: 'skin', defn: 0.6, handS: 1.35 };
    body(s, sk, b);
    const ch = sk.p('chest'), nk = sk.p('neck');
    // chest fur (lighter) and ragged belly
    s.ell('chest', add(ch, [0, 0.02 * u, 0.09 * u]), [0.12 * u, 0.14 * u, 0.05 * u], 'furLight', { op: 'paint' });
    // smoke mane: a crown of swept locks around neck and shoulders
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.6;
      const root = add(nk, [Math.sin(a) * 0.12 * u, 0.05 * u, -Math.cos(a) * 0.08 * u]);
      const tip = add(root, [Math.sin(a) * 0.22 * u, 0.06 * u - Math.abs(a) * 0.05 * u, -0.22 * u - Math.cos(a) * 0.05 * u]);
      s.cap('chest', root, tip, 0.08 * u, 0.012 * u, i % 2 ? 'smoke' : 'fur', { k: 0.05 * u });
    }
    // tattered wraps on forearms + silver shackles
    s.sym(() => {
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.5), lerp(E, W, 0.95), 0.052 * u, 0.042 * u, 'wrap', { k: 0.01 * u });
      s.tor('foreL', lerp(E, W, 0.88), 0.045 * u, 0.012 * u, 'silver', { k: 0.004 * u, rot: [0, 0, -30] });
      // fur tufts on elbows and calves
      s.cap('foreL', add(E, [0, -0.01 * u, -0.03 * u]), add(E, [0.02 * u, -0.06 * u, -0.12 * u]), 0.04 * u, 0.006 * u, 'fur', { k: 0.03 * u });
      const K = sk.p('shinL');
      s.cap('shinL', add(K, [0, -0.04 * u, -0.04 * u]), add(K, [0, -0.1 * u, -0.14 * u]), 0.04 * u, 0.006 * u, 'fur', { k: 0.03 * u });
    });
    // loincloth
    const hp = sk.p('hips');
    s.box('hips', add(hp, [0, -0.12 * u, 0.12 * u]), [0.08 * u, 0.13 * u, 0.012 * u], 0.01 * u, 'wrap', { k: 0.01 * u, rot: [-8, 0, 0] });
    s.tor('hips', add(hp, [0, 0.02 * u, 0]), 0.13 * u, 0.015 * u, 'wrap', { k: 0.01 * u });
    // wolf head
    s.piece('head', 0.0048 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.62, -0.1), [0.3 * hl, 0.32 * hl, 0.36 * hl], 'fur', { k: 0.06 * hl });
      s.cap('head', at(0, 0.52, 0.12), at(0, 0.42, 0.66), 0.19 * hl, 0.1 * hl, 'fur', { k: 0.08 * hl });
      s.cap('head', at(0, 0.58, 0.2), at(0, 0.5, 0.62), 0.1 * hl, 0.06 * hl, 'furLight', { k: 0.06 * hl });
      s.ell('head', at(0, 0.47, 0.72), [0.075 * hl, 0.055 * hl, 0.06 * hl], 'nose', { k: 0.03 * hl });
      s.cap('jaw', at(0, 0.3, 0.05), at(0, 0.27, 0.55), 0.13 * hl, 0.07 * hl, 'fur', { k: 0.07 * hl });
      // snarl: mouth slit and fangs
      s.box('head', at(0, 0.34, 0.45), [0.11 * hl, 0.02 * hl, 0.22 * hl], 0.01 * hl, 'mouth', { op: 'sub', k: 0.02 * hl, rot: [8, 0, 0] });
      s.sym(() => {
        s.cap('head', at(0.07, 0.4, 0.55), at(0.075, 0.26, 0.56), 0.022 * hl, 0.003 * hl, 'claw', { k: 0.006 * hl });
        s.cap('jaw', at(0.06, 0.26, 0.48), at(0.06, 0.36, 0.5), 0.018 * hl, 0.003 * hl, 'claw', { k: 0.006 * hl });
        // heavy brow, cheek ruff, tall ears
        s.cap('browL', at(0.04, 0.68, 0.24), at(0.2, 0.7, 0.16), 0.06 * hl, 0.05 * hl, 'fur', { k: 0.05 * hl });
        s.cap('head', at(0.22, 0.42, 0.05), at(0.42, 0.22, -0.12), 0.1 * hl, 0.015 * hl, 'fur', { k: 0.06 * hl });
        s.cap('head', at(0.24, 0.32, 0.0), at(0.36, 0.05, -0.1), 0.08 * hl, 0.012 * hl, 'furLight', { k: 0.05 * hl });
        s.cap('head', at(0.18, 0.86, -0.14), at(0.34, 1.42, -0.26), 0.11 * hl, 0.012 * hl, 'fur', { k: 0.05 * hl });
        s.sph('head', at(0.2, 0.92, -0.08), 0.06 * hl, 'skin', { op: 'sub', k: 0.04 * hl });
        s.sph('head', at(0.15, 0.6, 0.26), 0.08 * hl, 'fur', { op: 'sub', k: 0.06 * hl });
      });
      // smoke crest
      for (let i = 0; i < 4; i++) s.cap('head', at(0, 0.95 - i * 0.05, -0.05 - i * 0.18), at(0, 1.1 - i * 0.08, -0.3 - i * 0.2), 0.08 * hl, 0.01 * hl, 'smoke', { k: 0.05 * hl });
    });
    // tail of smoke
    s.piece('tail', 0.0075 * u, () => {
      tube(s, sk, 'tail', 6, 0.1 * u, 0.05 * u, 'fur', { tip: 0.2 * u, k: 0.06 * u, extra: (i, a, bb, r) => { if (i > 2) s.sph('tail' + i, lerp(a, bb, 0.5), r * 1.15, 'smoke', { k: r * 0.8 }); } });
    });
    // amethyst crystals: shoulders and spine (translucent)
    s.sym(() => s.rigid('crystL', 'armL', () => {
      const A = sk.p('armL');
      const list: [number, number, number, number, number][] = [[0.0, 0.08, 0.0, 0.2, 0.05], [0.05, 0.06, 0.05, 0.14, 0.035], [0.04, 0.07, -0.05, 0.16, 0.04], [-0.04, 0.07, -0.02, 0.12, 0.03]];
      for (const [x, y, z, l, r] of list) s.cap('armL', add(A, [x * u, y * u, z * u]), add(A, [(x + l * 0.3) * u, (y + l) * u, (z - l * 0.3) * u]), r * u, 0.003 * u, 'crystal', { k: 0.01 * u });
    }, { transparent: true, cell: 0.004 * u, budget: 3000 }));
    s.rigid('crystSpine', 'chest', () => {
      for (let i = 0; i < 4; i++) {
        const p = add(ch, [0, 0.12 * u - i * 0.09 * u, -0.12 * u - i * 0.01 * u]);
        s.cap('chest', p, add(p, [0, 0.08 * u, -(0.16 - i * 0.025) * u]), (0.035 - i * 0.004) * u, 0.003 * u, 'crystal', { k: 0.008 * u });
      }
    }, { transparent: true, cell: 0.004 * u, budget: 3000 });
  },
  eyes: { hf: [0.155, 0.6, 0.2], iris: 0xfff2b0, style: 'beast', irisSize: 0.75, pupil: 'slit', glow: 1.6, lid: 0x1e1a30 },
  springs: [{ bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], stiffness: 25, damping: 5, gravity: 0.3 }],
  style: { stance: 1.2, weight: 0.55, hunch: 0.8, guard: 'beast' },
};
