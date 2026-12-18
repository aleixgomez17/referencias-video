// CADENCIA — La Bardo de Guerra. Athletic warrior-bard: braided mane, studded leather armour with
// bronze studs, war drums at the hip and a double-bitted axe strung like an instrument.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rigCurve, tube, type Build } from '../anatomy.ts';

export const cadenciaArt: ArtDef = {
  id: 'cadencia', v: 1,
  prop: { height: 1.85, head: 0.165, shoulder: 0.11, hip: 0.052, leg: 0.49, arm: 0.44 },
  zones: {
    skin: { color: 0x8a5a3e, color2: 0x6a3e2a, pattern: 'skin', rough: 0.5, sss: 0.4 },
    leather: { color: 0x3a1f2e, color2: 0x24121c, pattern: 'leather', rough: 0.55, wear: 0.8 },
    bronze: { color: 0xb8862e, pattern: 'hammered', scale: 2, rough: 0.3, metal: 1, wear: 0.7 },
    hair: { color: 0x2a1a22, color2: 0xff4f6a, pattern: 'fur', scale: 1.4, rough: 0.5 },
    red: { color: 0xa82a3e, color2: 0x5a1420, pattern: 'cloth', rough: 0.75 },
    drum: { color: 0xf0d9b0, color2: 0xc8a070, pattern: 'leather', scale: 0.4, rough: 0.6 },
    wood: { color: 0x4a2a1a, color2: 0x7a4a2a, pattern: 'wood', rough: 0.6 },
    steel: { color: 0xa8aab8, color2: 0x6a6c7a, pattern: 'metal', rough: 0.25, metal: 1, wear: 0.8 },
    string: { color: 0x4ad0ff, emissive: 0x4ad0ff, glow: 2.4, flow: 4 },
    paint: { color: 0xff4f6a, rough: 0.6 },
    lip: { color: 0x6a2a2a, pattern: 'skin', rough: 0.4, sss: 0.4 },
  },
  rig: (sk) => {
    const H = headPts(sk);
    for (const sd of [1, -1]) {
      const S = sd > 0 ? 'L' : 'R';
      rigCurve(sk, 'braid' + S, 'head', H.at(sd * 0.2, 0.75, -0.35), H.at(sd * 0.32, 0.2, -0.55), H.at(sd * 0.3, -1.2, -0.5), 5);
    }
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', fem: 1, bust: 0.85, muscle: 1.0, chest: 1.0, waist: 0.88, hand: 'grip', handZone: 'leather', foot: 'boot', footZone: 'leather', legZone: 'leather', defn: 0.6, handS: 1.25 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // studded leather cuirass (leaves the shoulders and abs bare)
    s.ell('chest', add(ch, [0, 0.06 * u, 0.008 * u]), [0.15 * u, 0.12 * u, 0.12 * u], 'leather', { k: 0.008 * u });
    for (let i = -2; i <= 2; i++) s.sph('chest', add(ch, [i * 0.045 * u, 0.0, 0.112 * u - Math.abs(i) * 0.012 * u]), 0.011 * u, 'bronze', { k: 0.003 * u });
    // war skirt of leather straps and a red sash
    s.tor('hips', add(hp, [0, 0.05 * u, 0]), 0.125 * u, 0.02 * u, 'red', { k: 0.01 * u });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      s.box('hips', add(hp, [Math.sin(a) * 0.13 * u, -0.1 * u, Math.cos(a) * 0.12 * u]), [0.035 * u, 0.12 * u, 0.008 * u], 0.006 * u, 'leather', { k: 0.006 * u, rot: [Math.cos(a) * -10, a * 57.3, Math.sin(a) * 10] });
    }
    // drums at the hip
    s.rigid('drum', 'hips', () => {
      const c = add(hp, [0.17 * u, -0.06 * u, -0.06 * u]);
      s.cyl('hips', c, 0.07 * u, 0.05 * u, 0.01 * u, 'wood', { k: 0.004 * u, rot: [0, 0, 80] });
      s.cyl('hips', add(c, [0.054 * u, 0.008 * u, 0]), 0.066 * u, 0.004 * u, 0.003 * u, 'drum', { k: 0.003 * u, rot: [0, 0, 80] });
      s.tor('hips', c, 0.07 * u, 0.006 * u, 'bronze', { k: 0.003 * u, rot: [0, 0, 80] });
    }, { cell: 0.004 * u, budget: 3000 });
    s.sym(() => {
      // bronze pauldron, bracers, war paint
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL'), K = sk.p('shinL'), F = sk.p('footL');
      s.ell('armL', add(A, [0.03 * u, 0.04 * u, 0]), [0.07 * u, 0.04 * u, 0.075 * u], 'bronze', { k: 0.006 * u, rot: [0, 0, -30] });
      s.cap('foreL', lerp(E, W, 0.4), lerp(E, W, 0.95), 0.042 * u, 0.036 * u, 'leather', { k: 0.006 * u });
      for (let i = 0; i < 3; i++) s.sph('foreL', add(lerp(E, W, 0.5 + i * 0.15), [0, 0.035 * u, 0.0]), 0.009 * u, 'bronze', { k: 0.003 * u });
      s.cap('shinL', lerp(K, F, 0.1), lerp(K, F, 0.85), 0.05 * u, 0.04 * u, 'leather', { k: 0.006 * u });
      s.cap('armL', add(A, [0.02 * u, -0.02 * u, 0.05 * u]), add(lerp(A, E, 0.7), [0, 0, 0.045 * u]), 0.008 * u, 0.006 * u, 'paint', { op: 'paint' });
    });
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.95, brow: 0.8, nose: 0.85, cheek: 1.15 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.74, -0.12), [0.34 * hl, 0.32 * hl, 0.38 * hl], 'hair', { k: 0.03 * hl });
      // shaved side with a red crest of braids on top
      for (let i = 0; i < 5; i++) s.cap('head', at(0, 1.0 - i * 0.02, 0.2 - i * 0.16), at(0, 1.1 - i * 0.05, 0.05 - i * 0.18), 0.09 * hl, 0.04 * hl, 'hair', { k: 0.04 * hl });
      s.sym(() => s.cap('head', at(0.16, 0.66, 0.31), at(0.2, 0.44, 0.31), 0.012 * hl, 0.006 * hl, 'paint', { op: 'paint' }));
    });
    s.piece('braids', 0.0055 * u, () => {
      for (const S of ['L', 'R']) tube(s, sk, 'braid' + S, 5, 0.06 * sk.headLen, 0.035 * sk.headLen, 'hair', { tip: 0.04 * u, k: 0.01 * u, extra: (i, a, bb, r) => {
        for (let j = 0; j < 3; j++) s.sph('braid' + S + i, lerp(a, bb, (j + 0.5) / 3), r * 1.2, 'hair', { k: r * 0.4 });
        s.tor('braid' + S + i, bb, r * 1.1, r * 0.35, 'bronze', { k: r * 0.2 });
      } });
    });
    // double-bitted axe strung like a lute (weapon space)
    s.rigid('axe', 'weapon', () => {
      s.cyl('weapon', [0, 0.3 * u, 0], 0.018 * u, 0.55 * u, 0.006 * u, 'wood', { k: 0.004 * u });
      for (let i = 0; i < 4; i++) s.cap('weapon', [(-0.009 + i * 0.006) * u, -0.1 * u, 0.019 * u], [(-0.009 + i * 0.006) * u, 0.72 * u, 0.019 * u], 0.0018 * u, 0.0018 * u, 'string', { k: 0.001 * u });
      const hc: [number, number, number] = [0, 0.8 * u, 0];
      s.cyl('weapon', hc, 0.035 * u, 0.06 * u, 0.008 * u, 'bronze', { k: 0.004 * u });
      for (const sd of [1, -1]) {
        s.wedge('weapon', [sd * 0.13 * u, 0.8 * u, 0], [0.11 * u, 0.06 * u, 0.012 * u], 0.12, 'steel', { k: 0.03 * u, rot: [0, sd > 0 ? 0 : 180, 0] });
        s.ell('weapon', [sd * 0.22 * u, 0.8 * u, 0], [0.04 * u, 0.13 * u, 0.012 * u], 'steel', { k: 0.03 * u });
      }
      s.cap('weapon', [0, 0.86 * u, 0], [0, 0.98 * u, 0], 0.016 * u, 0.002 * u, 'steel', { k: 0.004 * u });
      s.sph('weapon', [0, -0.26 * u, 0], 0.03 * u, 'bronze', { k: 0.006 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0045 * u, budget: 6000 });
  },
  eyes: { iris: 0x8a5a2a, style: 'human', irisSize: 0.6, glow: 0.3 },
  springs: [{ bones: ['braidL1', 'braidL2', 'braidL3', 'braidL4', 'braidL5'], stiffness: 30, damping: 5, gravity: 0.5 }, { bones: ['braidR1', 'braidR2', 'braidR3', 'braidR4', 'braidR5'], stiffness: 30, damping: 5, gravity: 0.5 }],
  style: { stance: 1.1, weight: 0.45, guard: 'heavy', twoHanded: true },
};
