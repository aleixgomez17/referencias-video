// ESCARCHA — La Ronin del Invierno Eterno. Slender swordswoman in white-and-indigo lacquered
// armour, an asymmetric ice pauldron, a long white ponytail and a translucent ice katana.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rigCurve, tube, type Build } from '../anatomy.ts';

export const escarchaArt: ArtDef = {
  id: 'escarcha', v: 1,
  prop: { height: 1.85, head: 0.165, shoulder: 0.105, hip: 0.05, leg: 0.5, arm: 0.43 },
  zones: {
    skin: { color: 0xe6cfc0, color2: 0xc99a8a, pattern: 'skin', rough: 0.5, sss: 0.45 },
    lacquer: { color: 0xe8eef6, color2: 0xb8c6d8, pattern: 'plain', rough: 0.22, wear: 0.4 },
    indigo: { color: 0x1f3a66, color2: 0x13233f, pattern: 'cloth', rough: 0.75 },
    trim: { color: 0xc9d6e6, pattern: 'metal', rough: 0.25, metal: 1, wear: 0.5 },
    hair: { color: 0xeef2f8, color2: 0xa8bcd4, pattern: 'fur', scale: 1.6, rough: 0.45, sss: 0.2 },
    ice: { color: 0x9fe6ff, color2: 0xe8faff, pattern: 'crystal', rough: 0.08, emissive: 0x4ab8ff, glow: 0.9, alpha: 0.6 },
    leather: { color: 0x1a1e2a, color2: 0x2a3248, pattern: 'leather', rough: 0.65 },
    lip: { color: 0xb8857e, pattern: 'skin', rough: 0.4, sss: 0.4 },
    cord: { color: 0x6fb7ff, pattern: 'cloth', rough: 0.7, emissive: 0x6fb7ff, glow: 0.15 },
  },
  rig: (sk) => {
    const H = headPts(sk);
    rigCurve(sk, 'pony', 'head', H.at(0, 0.82, -0.42), H.at(0, 0.3, -0.8), H.at(0, -1.4, -0.75), 6);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'indigo', fem: 1, bust: 0.7, handS: 1.25, muscle: 0.85, chest: 0.95, waist: 0.9, hand: 'fist', handZone: 'leather', foot: 'boot', footZone: 'lacquer', legZone: 'indigo', armZone: 'indigo', defn: 0.2 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // lacquered cuirass
    s.ell('chest', add(ch, [0, 0.05 * u, 0.012 * u]), [0.15 * u, 0.17 * u, 0.125 * u], 'lacquer', { k: 0.01 * u });
    s.box('spine', add(sp, [0, 0.01 * u, 0.02 * u]), [0.115 * u, 0.11 * u, 0.1 * u], 0.06 * u, 'lacquer', { k: 0.01 * u });
    s.tor('spine', add(sp, [0, -0.1 * u, 0.0]), 0.12 * u, 0.018 * u, 'cord', { k: 0.006 * u });
    s.box('chest', add(ch, [0, 0.12 * u, 0.12 * u]), [0.05 * u, 0.01 * u, 0.01 * u], 0.005 * u, 'trim', { k: 0.004 * u });
    // collar
    s.cap('neck', add(sk.p('neck'), [0, -0.02 * u, 0]), add(sk.p('neck'), [0, 0.04 * u, 0]), 0.07 * u, 0.06 * u, 'indigo', { k: 0.01 * u });
    s.sym(() => {
      // kusazuri plates on the thighs (move with the legs)
      const T = sk.p('thighL'), K = sk.p('shinL');
      s.box('thighL', add(lerp(T, K, 0.25), [0.035 * u, 0, 0.03 * u]), [0.075 * u, 0.12 * u, 0.012 * u], 0.01 * u, 'lacquer', { k: 0.004 * u, rot: [-8, 20, 10] });
      s.box('thighL', add(lerp(T, K, 0.28), [0.06 * u, 0, -0.04 * u]), [0.012 * u, 0.12 * u, 0.06 * u], 0.01 * u, 'lacquer', { k: 0.004 * u, rot: [8, 0, 10] });
      // greaves
      const A = sk.p('footL');
      s.cap('shinL', lerp(K, A, 0.1), lerp(K, A, 0.9), 0.05 * u, 0.04 * u, 'lacquer', { k: 0.008 * u });
      s.sph('shinL', add(K, [0, 0, 0.03 * u]), 0.042 * u, 'trim', { k: 0.006 * u });
      // vambraces
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.2), lerp(E, W, 0.92), 0.042 * u, 0.034 * u, 'lacquer', { k: 0.006 * u });
    });
    // right shoulder: layered lacquer sode
    s.flip(() => {
      const A = sk.p('armL');
      for (let i = 0; i < 3; i++) s.box('armL', add(A, [0.03 * u + i * 0.012 * u, 0.02 * u - i * 0.05 * u, 0]), [0.06 * u, 0.025 * u, 0.085 * u], 0.012 * u, i === 2 ? 'trim' : 'lacquer', { k: 0.005 * u, rot: [0, 0, -40] });
    });
    // left shoulder: jagged ice pauldron (translucent rigid)
    s.rigid('icepad', 'armL', () => {
      const A = sk.p('armL');
      const shards: [number, number, number, number][] = [[0.02, 0.07, 0, 0.11], [0.07, 0.04, 0.05, 0.09], [0.06, 0.05, -0.05, 0.1], [0.1, -0.01, 0.0, 0.08], [0.0, 0.09, -0.03, 0.07]];
      s.ell('armL', add(A, [0.03 * u, 0.03 * u, 0]), [0.08 * u, 0.06 * u, 0.09 * u], 'ice', { k: 0.01 * u, rot: [0, 0, -30] });
      for (const [x, y, z, l] of shards) s.cap('armL', add(A, [x * u, y * u, z * u]), add(A, [(x + l * 0.8) * u, (y + l * 0.9) * u, (z * 1.4) * u]), 0.028 * u, 0.002 * u, 'ice', { k: 0.008 * u });
    }, { transparent: true, cell: 0.004 * u, budget: 4000 });
    // head: fine features, white hair with a high ponytail
    face(s, sk, { zone: 'skin', lip: 'lip', fem: 1, jaw: 0.9, brow: 0.8, nose: 0.75, cheek: 1.1 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.7, -0.12), [0.335 * hl, 0.33 * hl, 0.38 * hl], 'hair', { k: 0.03 * hl });
      // swept, layered bangs and short side locks with sharp tips
      const bangs: [number, number, number, number, number, number, number][] = [
        [0.02, 1.0, 0.16, 0.2, 0.7, 0.33, 0.06], [-0.06, 1.0, 0.14, -0.08, 0.72, 0.33, 0.055], [0.12, 0.98, 0.14, 0.27, 0.66, 0.3, 0.055],
        [-0.16, 0.96, 0.12, -0.26, 0.7, 0.29, 0.05], [0.07, 1.02, 0.1, 0.12, 0.8, 0.34, 0.05],
      ];
      for (const [x0, y0, z0, x1, y1, z1, r] of bangs) s.cap('head', at(x0, y0, z0), at(x1, y1, z1), r * hl, 0.006 * hl, 'hair', { k: 0.025 * hl });
      s.sym(() => {
        s.cap('head', at(0.27, 0.82, 0.1), at(0.31, 0.36, 0.17), 0.065 * hl, 0.008 * hl, 'hair', { k: 0.03 * hl });
        s.cap('head', at(0.3, 0.9, -0.15), at(0.36, 0.55, -0.12), 0.08 * hl, 0.01 * hl, 'hair', { k: 0.03 * hl });
      });
      // hair tie and ice kanzashi
      s.tor('head', at(0, 0.82, -0.42), 0.07 * hl, 0.025 * hl, 'cord', { k: 0.01 * hl, rot: [70, 0, 0] });
      s.cap('head', at(0.06, 0.92, -0.38), at(0.32, 1.12, -0.48), 0.02 * hl, 0.005 * hl, 'trim', { k: 0.006 * hl });
    });
    s.piece('hair', 0.006 * u, () => {
      tube(s, sk, 'pony', 6, 0.1 * sk.headLen, 0.02 * sk.headLen, 'hair', { tip: 0.06 * u });
    });
    // ice katana (weapon space: grip at origin, blade along +Y)
    s.rigid('katana', 'weapon', () => {
      s.cyl('weapon', [0, 0.05 * u, 0], 0.016 * u, 0.13 * u, 0.006 * u, 'leather', { k: 0.003 * u });
      for (let i = 0; i < 6; i++) s.tor('weapon', [0, -0.06 * u + i * 0.04 * u, 0], 0.017 * u, 0.0035 * u, 'cord', { k: 0.002 * u, rot: [0, 45 * i, 18] });
      s.cyl('weapon', [0, 0.19 * u, 0], 0.045 * u, 0.006 * u, 0.003 * u, 'trim', { k: 0.002 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0035 * u, budget: 3000 });
    s.rigid('blade', 'weapon', () => {
      for (let i = 0; i < 5; i++) {
        const y0 = 0.2 + i * 0.15, cz = (i * i) * 0.004;
        s.wedge('weapon', [-cz * u, (y0 + 0.075) * u, 0], [0.017 * u, 0.08 * u, 0.0055 * u], 0.12, 'ice', { k: 0.004 * u, rot: [0, 0, -i * 1.2] });
      }
      s.wedge('weapon', [-0.068 * u, 1.0 * u, 0], [0.014 * u, 0.04 * u, 0.005 * u], 0.1, 'ice', { k: 0.006 * u, rot: [0, 0, 25] });
    }, { local: true, attachRot: [90, 0, 0], transparent: true, cell: 0.004 * u, budget: 3000 });
  },
  eyes: { iris: 0x6fb7ff, style: 'human', irisSize: 0.6, glow: 0.4 },
  springs: [{ bones: ['pony1', 'pony2', 'pony3', 'pony4', 'pony5', 'pony6'], stiffness: 40, damping: 6, gravity: 0.6 }],
  style: { stance: 1.1, weight: 0.3, guard: 'blade' },
};
