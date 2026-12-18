// BALUARTE — La Fortaleza Rodante. Hunched pangolin siege warrior covered in overlapping scale
// plates, enormous claws, a long armoured snout, spiked pauldrons and a thick plated tail.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, rigCurve, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

export const baluarteArt: ArtDef = {
  id: 'baluarte', v: 1,
  prop: { height: 2.2, head: 0.165, shoulder: 0.14, hip: 0.06, leg: 0.42, arm: 0.46, hunch: 0.14, neck: 0.02, armAngle: 62 },
  zones: {
    scale: { color: 0x8a6a4a, color2: 0x4a3a2a, pattern: 'scales', scale: 0.5, rough: 0.4, wear: 0.9 },
    skin: { color: 0xb08a68, color2: 0x7a5a40, pattern: 'skin', rough: 0.6, sss: 0.2 },
    claw: { color: 0x2a2a30, color2: 0x6a6a70, pattern: 'plain', rough: 0.35, wear: 0.6 },
    iron: { color: 0x6a6a72, color2: 0x3a3a40, pattern: 'hammered', rough: 0.5, metal: 1, wear: 0.9 },
    red: { color: 0xc23a2e, color2: 0x6a1a14, pattern: 'cloth', rough: 0.8, wear: 0.5 },
    gold: { color: 0xd9c08a, pattern: 'metal', rough: 0.35, metal: 1 },
    nose: { color: 0x2a1a14, rough: 0.3 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    rigCurve(sk, 'tail', 'hips', add(hp, [0, -0.02 * u, -0.15 * u]), add(hp, [0, -0.35 * u, -0.45 * u]), add(hp, [0, -0.6 * u, -0.85 * u]), 6);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', torsoZone: 'scale', armZone: 'scale', legZone: 'scale', muscle: 1.3, chest: 1.25, waist: 1.15, traps: 1.1, armT: 1.2, legT: 1.2, neckT: 1.2, hand: 'claw', handZone: 'skin', nailZone: 'claw', foot: 'paw', footZone: 'skin', defn: 0.1, belly: 0.4, handS: 1.6 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    s.ell('chest', add(ch, [0, -0.02 * u, 0.09 * u]), [0.12 * u, 0.2 * u, 0.08 * u], 'skin', { op: 'paint' });
    s.ell('spine', add(sp, [0, 0, 0.08 * u]), [0.1 * u, 0.16 * u, 0.07 * u], 'skin', { op: 'paint' });
    // overlapping scale plates: rows across back, shoulders, arms, thighs
    const plateRow = (bone: string, c: V3, n: number, spread: number, r: number, tilt: number, back = true) => {
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * spread;
        const p = add(c, [Math.sin(a) * r, 0, (back ? -1 : 1) * Math.cos(a) * r]);
        s.ell(bone, p, [0.055 * u, 0.045 * u, 0.018 * u], 'scale', { k: 0.006 * u, rot: [back ? tilt : -tilt, (back ? 180 : 0) + a * 57.3, 0] });
      }
    };
    for (let r = 0; r < 6; r++) plateRow(r < 3 ? 'chest' : 'spine', add(r < 3 ? ch : sp, [0, (r < 3 ? 0.24 - r * 0.09 : 0.1 - (r - 3) * 0.07) * u, -0.015 * u]), 7 - (r % 2), 2.4, (0.16 + (r < 3 ? 0.02 : 0)) * u, -35);
    s.sym(() => {
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL'), T = sk.p('thighL'), K = sk.p('shinL');
      for (let i = 0; i < 3; i++) { const p = lerp(A, E, 0.2 + i * 0.3); s.ell('armL', add(p, [0.02 * u, 0.04 * u, -0.02 * u]), [0.06 * u, 0.045 * u, 0.05 * u], 'scale', { k: 0.006 * u, rot: [0, 0, -40] }); }
      for (let i = 0; i < 3; i++) { const p = lerp(E, W, 0.15 + i * 0.3); s.ell('foreL', add(p, [0.01 * u, 0.04 * u, -0.01 * u]), [0.052 * u, 0.04 * u, 0.045 * u], 'scale', { k: 0.006 * u, rot: [0, 0, -40] }); }
      for (let i = 0; i < 3; i++) { const p = lerp(T, K, 0.15 + i * 0.3); s.ell('thighL', add(p, [0.04 * u, 0, -0.03 * u]), [0.06 * u, 0.05 * u, 0.05 * u], 'scale', { k: 0.006 * u, rot: [-30, 30, 0] }); }
      // spiked iron pauldron
      s.rigid('padL', 'armL', () => {
        s.ell('armL', add(A, [0.03 * u, 0.06 * u, 0]), [0.12 * u, 0.08 * u, 0.12 * u], 'iron', { k: 0.006 * u, rot: [0, 0, -25] });
        s.ell('armL', add(A, [0.02 * u, 0.03 * u, 0]), [0.11 * u, 0.07 * u, 0.11 * u], 'iron', { op: 'sub', k: 0.006 * u, rot: [0, 0, -25] });
        for (let i = 0; i < 3; i++) s.cap('armL', add(A, [0.06 * u, 0.12 * u, (i - 1) * 0.06 * u]), add(A, [0.14 * u, 0.25 * u, (i - 1) * 0.08 * u]), 0.025 * u, 0.002 * u, 'iron', { k: 0.006 * u });
      }, { cell: 0.006 * u, budget: 4000 });
    });
    // war banner sash and belt
    s.tor('hips', add(hp, [0, 0.05 * u, 0]), 0.17 * u, 0.03 * u, 'red', { k: 0.012 * u });
    s.box('hips', add(hp, [0, -0.12 * u, 0.15 * u]), [0.09 * u, 0.14 * u, 0.012 * u], 0.01 * u, 'red', { k: 0.012 * u, rot: [-12, 0, 0] });
    s.sph('hips', add(hp, [0, 0.05 * u, 0.18 * u]), 0.035 * u, 'gold', { k: 0.006 * u });
    // plated tail
    s.piece('tail', 0.008 * u, () => {
      for (let i = 1; i < 6; i++) {
        const a = sk.p('tail' + i), c = sk.p('tail' + (i + 1)), r = (0.11 - i * 0.015) * u;
        s.cap('tail' + i, a, c, r, r * 0.85, 'skin', { k: 0.03 * u });
        for (let j = 0; j < 2; j++) s.ell('tail' + i, add(lerp(a, c, 0.25 + j * 0.5), [0, r * 0.75, 0]), [r * 1.1, r * 0.45, r * 0.7], 'scale', { k: 0.008 * u, rot: [-30, 0, 0] });
      }
    });
    // pangolin head: long armoured snout, small eyes, plated crown
    s.piece('head', 0.005 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.55, -0.1), [0.3 * hl, 0.32 * hl, 0.36 * hl], 'skin', { k: 0.06 * hl });
      s.cap('head', at(0, 0.45, 0.1), at(0, 0.32, 0.8), 0.22 * hl, 0.07 * hl, 'skin', { k: 0.08 * hl });
      s.sph('head', at(0, 0.32, 0.86), 0.06 * hl, 'nose', { k: 0.03 * hl });
      s.cap('jaw', at(0, 0.25, 0.05), at(0, 0.22, 0.62), 0.12 * hl, 0.04 * hl, 'skin', { k: 0.06 * hl });
      for (let i = 0; i < 5; i++) s.ell('head', at(0, 0.66 - i * 0.04, 0.55 - i * 0.18), [0.18 * hl + i * 0.03 * hl, 0.06 * hl, 0.12 * hl], 'scale', { k: 0.015 * hl, rot: [20, 0, 0] });
      for (let i = 0; i < 4; i++) s.ell('head', at(0, 0.9 - i * 0.05, -0.15 - i * 0.18), [0.3 * hl, 0.08 * hl, 0.16 * hl], 'scale', { k: 0.015 * hl, rot: [-30, 0, 0] });
      s.sym(() => {
        s.sph('head', at(0.18, 0.56, 0.22), 0.06 * hl, 'skin', { op: 'sub', k: 0.04 * hl });
        s.ell('head', at(0.27, 0.68, -0.08), [0.06 * hl, 0.08 * hl, 0.04 * hl], 'skin', { k: 0.03 * hl });
        s.cap('browL', at(0.08, 0.68, 0.28), at(0.24, 0.65, 0.2), 0.025 * hl, 0.015 * hl, 'scale', { k: 0.03 * hl });
      });
    });
  },
  eyes: { hf: [0.17, 0.56, 0.17], iris: 0x2a1a14, style: 'beast', irisSize: 0.85, rf: 0.055, glow: 0.2, lid: 0xc8a888 },
  springs: [{ bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], stiffness: 45, damping: 7, gravity: 0.4 }],
  style: { stance: 1.35, weight: 0.85, hunch: 1, guard: 'beast' },
};
