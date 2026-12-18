// LUMINA — La Serafín de la Polilla. Tall, vertical silhouette: four moth wings with glowing
// eyespots, plumed antennae, a fur ruff, long priestess robes and a staff with a hanging lantern.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rigCurve, type Build } from '../anatomy.ts';

export const luminaArt: ArtDef = {
  id: 'lumina', v: 1,
  prop: { height: 1.8, head: 0.165, shoulder: 0.1, hip: 0.05, leg: 0.5, arm: 0.43 },
  zones: {
    robe: { color: 0xf0e6cf, color2: 0xc8b89a, pattern: 'cloth', rough: 0.8, sss: 0.15 },
    violet: { color: 0x3b2a5c, color2: 0x1c1530, pattern: 'cloth', rough: 0.7 },
    gold: { color: 0xd9b24a, pattern: 'metal', rough: 0.28, metal: 1, wear: 0.6 },
    skin: { color: 0xd8c8d8, color2: 0xa890b0, pattern: 'skin', rough: 0.5, sss: 0.5 },
    fur: { color: 0xf3ead8, color2: 0xc8b090, pattern: 'fur', scale: 1.8, rough: 0.9 },
    wing: { color: 0x8a6bd6, color2: 0x3b2a5c, pattern: 'feather', scale: 0.7, rough: 0.6, sss: 0.4 },
    ocelli: { color: 0xffe9a3, emissive: 0xffd98a, glow: 2.4, flow: 0.6 },
    hair: { color: 0xe8e0f0, color2: 0x8a6bd6, pattern: 'fur', scale: 1.5, rough: 0.5 },
    lip: { color: 0x8a5a7a, pattern: 'skin', rough: 0.4, sss: 0.4 },
    light: { color: 0xffe9a3, color2: 0xffffff, pattern: 'energy', emissive: 0xffd98a, glow: 3.5, flow: 0.5 },
    wood: { color: 0x3a2a3a, color2: 0x5a4050, pattern: 'wood', rough: 0.6 },
  },
  rig: (sk) => {
    const ch = sk.p('chest'), u = sk.H / 1.8;
    for (const sd of [1, -1]) {
      const S = sd > 0 ? 'L' : 'R';
      rigCurve(sk, 'wingU' + S, 'chest', add(ch, [0.05 * sd * u, 0.12 * u, -0.12 * u]), add(ch, [0.3 * sd * u, 0.38 * u, -0.2 * u]), add(ch, [0.6 * sd * u, 0.55 * u, -0.22 * u]), 3);
      rigCurve(sk, 'wingD' + S, 'chest', add(ch, [0.05 * sd * u, 0.0, -0.12 * u]), add(ch, [0.25 * sd * u, -0.2 * u, -0.18 * u]), add(ch, [0.42 * sd * u, -0.45 * u, -0.2 * u]), 3);
    }
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'violet', fem: 1, muscle: 0.78, chest: 0.9, waist: 0.85, hand: 'open', handZone: 'skin', foot: 'boot', footZone: 'violet', defn: 0.1 };
    body(s, sk, b);
    const ch = sk.p('chest'), hp = sk.p('hips'), nk = sk.p('neck');
    // long robe: tunic + skirt flaring to the ankles, gold hems
    s.ell('chest', add(ch, [0, 0.03 * u, 0.0]), [0.15 * u, 0.2 * u, 0.12 * u], 'robe', { k: 0.03 * u });
    s.cap('hips', add(hp, [0, 0.06 * u, 0]), [0, 0.1 * u, 0.01 * u], 0.15 * u, 0.27 * u, 'robe', { k: 0.05 * u });
    s.tor('hips', [0, 0.06 * u, 0.01 * u], 0.27 * u, 0.012 * u, 'gold', { k: 0.008 * u });
    s.cap('hips', add(hp, [0, 0.04 * u, 0.155 * u]), [0, 0.08 * u, 0.29 * u], 0.07 * u, 0.1 * u, 'violet', { k: 0.02 * u });
    s.tor('spine', add(sk.p('spine'), [0, -0.07 * u, 0]), 0.125 * u, 0.02 * u, 'gold', { k: 0.008 * u });
    // long sleeves
    s.sym(() => {
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.1), lerp(E, W, 0.95), 0.05 * u, 0.085 * u, 'robe', { k: 0.02 * u });
      s.tor('foreL', lerp(E, W, 0.93), 0.08 * u, 0.008 * u, 'gold', { k: 0.006 * u, rot: [0, 0, -35] });
    });
    // fur ruff collar
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.cap('chest', add(nk, [Math.sin(a) * 0.05 * u, -0.03 * u, Math.cos(a) * 0.04 * u]), add(nk, [Math.sin(a) * 0.15 * u, -0.07 * u, Math.cos(a) * 0.12 * u]), 0.045 * u, 0.012 * u, 'fur', { k: 0.03 * u });
    }
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.85, brow: 0.6, nose: 0.7, cheek: 1.15, ears: 'none' }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // hair: smooth cap with long side curtains
      s.ell('head', at(0, 0.72, -0.12), [0.34 * hl, 0.32 * hl, 0.38 * hl], 'hair', { k: 0.03 * hl });
      s.sym(() => {
        s.cap('head', at(0.2, 0.85, 0.14), at(0.32, 0.0, 0.0), 0.1 * hl, 0.04 * hl, 'hair', { k: 0.04 * hl });
        s.cap('head', at(0.04, 1.0, 0.14), at(0.14, 0.74, 0.32), 0.07 * hl, 0.02 * hl, 'hair', { k: 0.03 * hl });
        // plumed antennae
        const base = at(0.09, 0.95, 0.18), mid = at(0.3, 1.45, 0.2), tip = at(0.55, 1.7, 0.0);
        s.cap('head', base, mid, 0.018 * hl, 0.014 * hl, 'gold', { k: 0.01 * hl });
        s.cap('head', mid, tip, 0.014 * hl, 0.006 * hl, 'gold', { k: 0.008 * hl });
        for (let i = 0; i < 7; i++) {
          const t = 0.15 + i * 0.12, p = i < 4 ? lerp(base, mid, t * 1.6) : lerp(mid, tip, (t - 0.6) * 2.2);
          s.cap('head', p, add(p, [0.05 * hl, -0.03 * hl, 0.08 * hl]), 0.012 * hl, 0.003 * hl, 'fur', { k: 0.006 * hl });
          s.cap('head', p, add(p, [0.06 * hl, 0.04 * hl, -0.07 * hl]), 0.012 * hl, 0.003 * hl, 'fur', { k: 0.006 * hl });
        }
      });
      // circlet with a moon gem
      s.tor('head', at(0, 0.82, -0.04), 0.33 * hl, 0.014 * hl, 'gold', { k: 0.006 * hl, rot: [-14, 0, 0] });
      s.sph('head', at(0, 0.84, 0.3), 0.035 * hl, 'light', { k: 0.008 * hl });
    });
    // four moth wings (skinned to wing chains, animated with springs)
    s.piece('wings', 0.006 * u, () => s.sym(() => {
      const U1 = sk.p('wingUL1'), U3 = sk.p('wingUL3'), D1 = sk.p('wingDL1'), D3 = sk.p('wingDL3');
      s.ell('wingUL2', lerp(U1, U3, 0.55), [0.31 * u, 0.2 * u, 0.012 * u], 'wing', { k: 0.01 * u, rot: [0, -8, 32] });
      s.ell('wingUL2', lerp(U1, U3, 0.8), [0.09 * u, 0.08 * u, 0.02 * u], 'ocelli', { op: 'paint' });
      s.ell('wingUL2', lerp(U1, U3, 0.8), [0.05 * u, 0.045 * u, 0.03 * u], 'violet', { op: 'paint' });
      s.ell('wingDL2', lerp(D1, D3, 0.55), [0.17 * u, 0.24 * u, 0.012 * u], 'wing', { k: 0.01 * u, rot: [0, -8, -28] });
      s.ell('wingDL2', lerp(D1, D3, 0.7), [0.06 * u, 0.06 * u, 0.02 * u], 'ocelli', { op: 'paint' });
      s.cap('wingUL1', U1, U3, 0.012 * u, 0.006 * u, 'gold', { k: 0.008 * u });
    }), { });
    // staff with a hanging lantern
    s.rigid('staff', 'weapon', () => {
      s.cyl('weapon', [0, 0.25 * u, 0], 0.016 * u, 0.95 * u, 0.006 * u, 'wood', { k: 0.004 * u });
      s.tor('weapon', [0, 1.28 * u, 0.06 * u], 0.12 * u, 0.014 * u, 'gold', { k: 0.004 * u, rot: [90, 0, 0] });
      s.cap('weapon', [0, 1.2 * u, 0], [0, 1.4 * u, 0.12 * u], 0.012 * u, 0.006 * u, 'gold', { k: 0.004 * u });
      s.cap('weapon', [0, 1.36 * u, 0.12 * u], [0, 1.18 * u, 0.15 * u], 0.004 * u, 0.004 * u, 'gold', { k: 0.002 * u });
      s.ell('weapon', [0, 1.12 * u, 0.15 * u], [0.04 * u, 0.06 * u, 0.04 * u], 'light', { k: 0.004 * u });
      s.cyl('weapon', [0, 1.18 * u, 0.15 * u], 0.03 * u, 0.006 * u, 0.003 * u, 'gold', { k: 0.004 * u });
      s.cyl('weapon', [0, 1.06 * u, 0.15 * u], 0.025 * u, 0.006 * u, 0.003 * u, 'gold', { k: 0.004 * u });
      s.sph('weapon', [0, -0.7 * u, 0], 0.025 * u, 'gold', { k: 0.006 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.004 * u, budget: 5000 });
  },
  eyes: { iris: 0xffd98a, style: 'human', irisSize: 0.66, glow: 0.9 },
  springs: [
    { bones: ['wingUL1', 'wingUL2', 'wingUL3'], stiffness: 30, damping: 5 }, { bones: ['wingUR1', 'wingUR2', 'wingUR3'], stiffness: 30, damping: 5 },
    { bones: ['wingDL1', 'wingDL2', 'wingDL3'], stiffness: 30, damping: 5 }, { bones: ['wingDR1', 'wingDR2', 'wingDR3'], stiffness: 30, damping: 5 },
  ],
  style: { stance: 0.8, weight: 0.2, guard: 'caster' },
};
