// ABISAL — La Sirena del Abismo. Ethereal floating figure: a translucent jellyfish bell worn as a
// veil-hood, slender pale-blue body with glowing organs and a cascade of tentacles instead of legs.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, rigCurve, tube, type Build } from '../anatomy.ts';

const N = 8;
export const abisalArt: ArtDef = {
  id: 'abisal', v: 1,
  prop: { height: 1.9, head: 0.16, shoulder: 0.095, hip: 0.046, leg: 0.48, arm: 0.44 },
  zones: {
    skin: { color: 0xbfe8ff, color2: 0x6a9ad8, pattern: 'gel', scale: 1.2, rough: 0.25, sss: 0.9 },
    deep: { color: 0x3a2a6a, color2: 0x101830, pattern: 'gel', rough: 0.3, sss: 0.6 },
    bell: { color: 0xbfe8ff, color2: 0xff8fd8, pattern: 'gel', rough: 0.1, sss: 1, alpha: 0.55, emissive: 0x5ad6ff, glow: 0.25 },
    organ: { color: 0xff8fd8, color2: 0xffffff, pattern: 'energy', emissive: 0xff8fd8, glow: 2.2, flow: 0.6 },
    tent: { color: 0x9ad0ff, color2: 0xff8fd8, pattern: 'gel', scale: 0.8, rough: 0.2, sss: 0.9, emissive: 0x5ad6ff, glow: 0.2 },
    pearl: { color: 0xf8f4f0, pattern: 'metal', rough: 0.15, metal: 0.4 },
    lip: { color: 0x7a5aa8, rough: 0.3, sss: 0.6 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      rigCurve(sk, 'tn' + i, 'hips', add(hp, [x * 0.08 * u, -0.02 * u, z * 0.07 * u]), add(hp, [x * 0.2 * u, -0.4 * u, z * 0.17 * u]), add(hp, [x * 0.16 * u, -0.86 * u, z * 0.14 * u]), 5);
    }
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', legZone: 'skin', legT: 0.8, fem: 1, bust: 0.6, muscle: 0.72, chest: 0.85, waist: 0.75, hand: 'open', handZone: 'skin', foot: 'none', defn: 0 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // bioluminescent organs and a deep-water bodice
    s.ell('chest', add(ch, [0, 0.0, 0.06 * u]), [0.13 * u, 0.12 * u, 0.09 * u], 'deep', { op: 'paint' });
    s.sph('chest', add(ch, [0, 0.02 * u, 0.1 * u]), 0.03 * u, 'organ', { k: 0.02 * u });
    for (let i = 0; i < 4; i++) s.sym(() => s.sph('spine', add(sp, [0.04 * u, (0.08 - i * 0.05) * u, 0.085 * u]), 0.012 * u, 'organ', { k: 0.008 * u }));
    // pearl strands across the hips and the collarbone
    for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.4; s.sph('hips', add(hp, [Math.sin(a) * 0.12 * u, 0.02 * u - Math.cos(a * 1.2) * 0.03 * u, Math.cos(a) * 0.1 * u]), 0.014 * u, 'pearl', { k: 0.004 * u }); }
    // frilled oral-arm skirt at the hips
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.ell('hips', add(hp, [Math.sin(a) * 0.12 * u, -0.06 * u, Math.cos(a) * 0.1 * u]), [0.05 * u, 0.1 * u, 0.02 * u], 'tent', { k: 0.03 * u, rot: [Math.cos(a) * 18, a * 57.3, 0] });
    }
    // tentacles
    s.piece('tentacles', 0.007 * u, () => {
      for (let i = 0; i < N; i++) tube(s, sk, 'tn' + i, 5, 0.045 * u, 0.008 * u, 'tent', { k: 0.02 * u, tip: 0.08 * u, extra: (j, a, bb, r) => { if (j % 2 === 1) s.sph('tn' + i + j, a, r * 0.45, 'organ', { op: 'paint' }); } });
    });
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.85, brow: 0.6, nose: 0.65, cheek: 1.15, ears: 'none' }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // fin-like ears and a smooth skull cap of deep colour
      s.ell('head', at(0, 0.72, -0.1), [0.33 * hl, 0.3 * hl, 0.36 * hl], 'deep', { k: 0.03 * hl });
      s.sym(() => {
        s.ell('head', at(0.32, 0.55, -0.04), [0.04 * hl, 0.18 * hl, 0.12 * hl], 'tent', { k: 0.04 * hl, rot: [-25, 0, -18] });
        for (let i = 0; i < 3; i++) s.sph('head', at(0.12 + i * 0.07, 0.85 - i * 0.03, 0.24 - i * 0.06), 0.016 * hl, 'organ', { k: 0.006 * hl });
      });
    });
    // the translucent bell / veil-hood (rigid, transparent)
    s.rigid('bell', 'head', () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.78, -0.12), [0.62 * hl, 0.6 * hl, 0.62 * hl], 'bell', { k: 0.05 * hl });
      s.ell('head', at(0, 0.66, -0.1), [0.56 * hl, 0.56 * hl, 0.56 * hl], 'bell', { op: 'sub', k: 0.03 * hl });
      s.box('head', at(0, 0.0, 0.3), [0.8 * hl, 0.62 * hl, 0.5 * hl], 0.1 * hl, 'bell', { op: 'sub', k: 0.12 * hl });
      // scalloped rim lobes trailing behind
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 3.6;
        s.ell('head', at(Math.sin(a) * 0.6, 0.38 - Math.abs(Math.cos(a)) * 0.05, -0.12 + Math.cos(a) * -0.58 * (Math.abs(a) > 1.3 ? -0.4 : 1)), [0.12 * hl, 0.16 * hl, 0.04 * hl], 'bell', { k: 0.06 * hl, rot: [0, a * 57.3, 0] });
      }
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; s.cap('head', at(Math.sin(a) * 0.2, 1.2, -0.12 + Math.cos(a) * 0.2), at(Math.sin(a) * 0.5, 0.8, -0.12 + Math.cos(a) * 0.5), 0.02 * hl, 0.012 * hl, 'organ', { k: 0.03 * hl }); }
    }, { cell: 0.005 * u, budget: 7000, transparent: true });
  },
  eyes: { iris: 0xff8fd8, style: 'glow', irisSize: 0.7, glow: 2.2, lid: 0xbfe8ff },
  springs: Array.from({ length: N }, (_, i) => ({ bones: [1, 2, 3, 4, 5].map((j) => 'tn' + i + j), stiffness: 18, damping: 3.5, gravity: 0.3 })),
  style: { stance: 0.8, weight: 0.1, guard: 'float' },
};
