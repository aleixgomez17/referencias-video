// TRUENA — La Dragona de la Tormenta. Slate-scaled dragon warrior with a mane of storm clouds,
// lightning horns, membranous wings, a long spear-tipped tail and crackling claws.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rigCurve, tube, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

export const truenaArt: ArtDef = {
  id: 'truena', v: 1,
  prop: { height: 2.1, head: 0.155, shoulder: 0.11, hip: 0.052, leg: 0.5, arm: 0.45, digitigrade: true },
  zones: {
    scales: { color: 0x4a5a7a, color2: 0x2a3048, pattern: 'scales', scale: 1.0, rough: 0.35, wear: 0.5 },
    belly: { color: 0x8fa0c8, color2: 0x6a7aa0, pattern: 'scales', scale: 0.6, rough: 0.4 },
    cloud: { color: 0xeef2fa, color2: 0xa8b8d8, pattern: 'fur', scale: 0.8, rough: 0.9, sss: 0.4 },
    bolt: { color: 0xffe94a, color2: 0xffffff, pattern: 'energy', emissive: 0xffe94a, glow: 3.5, flow: 5 },
    wing: { color: 0x2a3048, color2: 0x7cf3ff, pattern: 'skin', scale: 0.5, rough: 0.5, sss: 0.6 },
    claw: { color: 0x1a1e2a, color2: 0x7cf3ff, pattern: 'plain', rough: 0.25, emissive: 0x7cf3ff, glow: 0.5 },
    armor: { color: 0x8fa0c8, color2: 0x4a5a7a, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.7 },
    cloth: { color: 0x2a3048, color2: 0x7cf3ff, pattern: 'cloth', rough: 0.75 },
    lip: { color: 0x3a4a68, rough: 0.4 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), ch = sk.p('chest'), u = sk.H / 1.8;
    rigCurve(sk, 'tail', 'hips', add(hp, [0, -0.02 * u, -0.12 * u]), add(hp, [0, -0.3 * u, -0.5 * u]), add(hp, [0, -0.25 * u, -1.1 * u]), 7);
    for (const sd of [1, -1]) rigCurve(sk, 'wing' + (sd > 0 ? 'L' : 'R'), 'chest', add(ch, [sd * 0.08 * u, 0.12 * u, -0.12 * u]), add(ch, [sd * 0.35 * u, 0.45 * u, -0.28 * u]), add(ch, [sd * 0.75 * u, 0.6 * u, -0.35 * u]), 4);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'scales', fem: 1, bust: 0.75, muscle: 1.0, chest: 1.0, waist: 0.85, hand: 'claw', handZone: 'scales', nailZone: 'claw', foot: 'talon', footZone: 'scales', defn: 0.5, handS: 1.3 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    s.ell('spine', add(sp, [0, 0.04 * u, 0.07 * u]), [0.09 * u, 0.2 * u, 0.05 * u], 'belly', { op: 'paint' });
    // storm-forged breastplate and loin guard
    s.ell('chest', add(ch, [0, 0.06 * u, 0.015 * u]), [0.14 * u, 0.12 * u, 0.115 * u], 'armor', { k: 0.008 * u });
    s.box('chest', add(ch, [0, 0.06 * u, 0.12 * u]), [0.012 * u, 0.07 * u, 0.01 * u], 0.005 * u, 'bolt', { k: 0.004 * u, rot: [0, 0, 18] });
    s.tor('hips', add(hp, [0, 0.04 * u, 0]), 0.12 * u, 0.015 * u, 'armor', { k: 0.006 * u });
    s.box('hips', add(hp, [0, -0.12 * u, 0.12 * u]), [0.07 * u, 0.13 * u, 0.01 * u], 0.01 * u, 'cloth', { k: 0.01 * u, rot: [-8, 0, 0] });
    s.sym(() => {
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL');
      s.ell('armL', add(A, [0.03 * u, 0.04 * u, 0]), [0.07 * u, 0.035 * u, 0.075 * u], 'armor', { k: 0.006 * u, rot: [0, 0, -30] });
      // crackling lines on forearms
      s.cap('foreL', add(lerp(E, W, 0.2), [0, 0.03 * u, 0.02 * u]), add(lerp(E, W, 0.9), [0, 0.025 * u, 0.01 * u]), 0.004 * u, 0.004 * u, 'bolt', { op: 'paint' });
      for (let i = 0; i < 4; i++) s.cap('foreL', add(lerp(E, W, 0.2 + i * 0.2), [0, 0.035 * u, -0.02 * u]), add(lerp(E, W, 0.25 + i * 0.2), [0, 0.06 * u, -0.04 * u]), 0.012 * u, 0.002 * u, 'scales', { k: 0.006 * u });
    });
    // wings (skinned to wing chains)
    s.piece('wings', 0.007 * u, () => s.sym(() => {
      const p1 = sk.p('wingL1'), p2 = sk.p('wingL2'), p3 = sk.p('wingL3'), p4 = sk.p('wingL4');
      s.cap('wingL1', p1, p2, 0.03 * u, 0.025 * u, 'scales', { k: 0.01 * u });
      s.cap('wingL2', p2, p3, 0.025 * u, 0.02 * u, 'scales', { k: 0.01 * u });
      s.cap('wingL3', p3, p4, 0.02 * u, 0.006 * u, 'scales', { k: 0.008 * u });
      // membrane: fingers fanning down from the wrist (p3)
      const fingers: V3[] = [[0.1, -0.5, 0.0], [0.0, -0.7, 0.05], [-0.18, -0.75, 0.08]];
      for (const f of fingers) {
        const tip = add(p3, [f[0] * u, f[1] * u, f[2] * u]);
        s.cap('wingL3', p3, tip, 0.012 * u, 0.004 * u, 'scales', { k: 0.006 * u });
      }
      s.ell('wingL2', lerp(lerp(p2, p3, 0.6), add(p3, [-0.05 * u, -0.5 * u, 0.04 * u]), 0.45), [0.3 * u, 0.32 * u, 0.018 * u], 'wing', { k: 0.03 * u, rot: [0, -20, 30] });
      s.ell('wingL3', add(p3, [0.06 * u, -0.25 * u, 0.02 * u]), [0.16 * u, 0.3 * u, 0.018 * u], 'wing', { k: 0.03 * u, rot: [0, -20, -8] });
    }));
    // spear-tipped tail
    s.piece('tail', 0.007 * u, () => tube(s, sk, 'tail', 7, 0.08 * u, 0.025 * u, 'scales', { k: 0.03 * u, extra: (i, a, bb, r) => {
      s.cap('tail' + i, add(lerp(a, bb, 0.5), [0, r * 0.8, 0]), add(lerp(a, bb, 0.5), [0, r * 1.6, -r * 0.6]), r * 0.35, 0.002 * u, 'claw', { k: r * 0.2 });
      if (i === 6) { s.wedge('tail7', add(bb, [0, 0, -0.08 * u]), [0.06 * u, 0.012 * u, 0.1 * u], 0.1, 'bolt', { k: 0.01 * u, rot: [0, 90, 0] }); }
    } }));
    face(s, sk, { zone: 'scales', lip: 'lip', fem: 1, jaw: 0.95, brow: 1.0, nose: 0.8, cheek: 1.2, muzzle: 0.35, ears: 'pointed' }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // lightning horns: zig-zag segments sweeping back
      s.sym(() => {
        const pts: V3[] = [at(0.18, 0.82, 0.05), at(0.3, 1.02, -0.1), at(0.26, 1.14, -0.28), at(0.4, 1.32, -0.45), at(0.36, 1.45, -0.68)];
        for (let i = 0; i < pts.length - 1; i++) s.cap('head', pts[i], pts[i + 1], (0.06 - i * 0.012) * hl, (0.048 - i * 0.012) * hl, 'bolt', { k: 0.02 * hl });
        // cheek scales
        s.cap('head', at(0.24, 0.45, 0.12), at(0.36, 0.36, -0.1), 0.05 * hl, 0.01 * hl, 'scales', { k: 0.03 * hl });
      });
      // storm-cloud mane
      const puffs: [number, number, number, number][] = [[0, 0.95, -0.1, 0.22], [0.2, 0.85, -0.2, 0.2], [-0.2, 0.85, -0.2, 0.2], [0, 0.75, -0.42, 0.24], [0.25, 0.6, -0.38, 0.2], [-0.25, 0.6, -0.38, 0.2], [0, 0.45, -0.55, 0.22], [0.18, 0.25, -0.5, 0.18], [-0.18, 0.25, -0.5, 0.18], [0, 0.05, -0.55, 0.2]];
      for (const [x, y, z, r] of puffs) s.sph('head', at(x, y, z), r * hl, 'cloud', { k: 0.08 * hl });
    });
  },
  eyes: { iris: 0x7cf3ff, style: 'beast', irisSize: 0.72, pupil: 'slit', glow: 1.6, lid: 0x4a5a7a },
  springs: [
    { bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'], stiffness: 28, damping: 5, gravity: 0.25 },
    { bones: ['wingL1', 'wingL2', 'wingL3', 'wingL4'], stiffness: 50, damping: 7 }, { bones: ['wingR1', 'wingR2', 'wingR3', 'wingR4'], stiffness: 50, damping: 7 },
  ],
  style: { stance: 1.1, weight: 0.3, guard: 'beast' },
};
