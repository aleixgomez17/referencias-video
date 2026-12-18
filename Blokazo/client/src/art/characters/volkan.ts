// VOLKAN — El Titán de la Forja. Obsidian colossus, magma-veined, furnace chest, riveted iron
// pauldrons and a two-handed anvil hammer. Hunched, sunken head between colossal shoulders.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, rivets, type Build } from '../anatomy.ts';
import type { V3 } from '../../sdf/sculpt.ts';

export const volkanArt: ArtDef = {
  id: 'volkan', v: 1,
  prop: { height: 2.6, head: 0.16, shoulder: 0.15, hip: 0.058, leg: 0.43, arm: 0.47, hunch: 0.09, neck: 0.012, armAngle: 58 },
  zones: {
    rock: { color: 0x2a2630, color2: 0x5a5058, pattern: 'magma', scale: 1.4, rough: 0.6, wear: 0.8, emissive: 0xff4a0c, glow: 3.2, flow: 0.6 },
    plates: { color: 0x2a262e, color2: 0x4a424c, pattern: 'rock', scale: 1.1, rough: 0.48, wear: 0.6 },
    iron: { color: 0x666a72, color2: 0x8a5a2a, pattern: 'hammered', scale: 1.0, rough: 0.55, metal: 1, wear: 1 },
    bronze: { color: 0xa8722e, pattern: 'metal', rough: 0.3, metal: 1, wear: 0.7 },
    leather: { color: 0x34241c, color2: 0x5a3e2c, pattern: 'leather', rough: 0.72, wear: 0.5 },
    core: { color: 0xff7a1a, color2: 0xffd27a, pattern: 'energy', emissive: 0xff8a20, glow: 4.5, flow: 0.8 },
    horn: { color: 0x2b2630, color2: 0x6a5c62, pattern: 'rock', scale: 2.2, rough: 0.35 },
    mouth: { color: 0x200800, emissive: 0xff5a10, glow: 3.5 },
    chain: { color: 0x6a6d74, pattern: 'metal', rough: 0.4, metal: 1, wear: 0.8 },
  },
  rig: (sk) => {
    const hp = sk.p('hips'), u = sk.H / 1.8;
    sk.chain('tabF', 'hips', [add(hp, [0, -0.08 * u, 0.13 * u]), add(hp, [0, -0.26 * u, 0.15 * u])]);
    sk.chain('tabB', 'hips', [add(hp, [0, -0.08 * u, -0.14 * u]), add(hp, [0, -0.26 * u, -0.16 * u])]);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'rock', muscle: 1.4, chest: 1.22, waist: 1.08, traps: 1.7, armT: 1.12, legT: 1.12, neckT: 1.4, hand: 'fist', handS: 1.45, foot: 'boot', defn: 0.5, belly: 0.1 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // --- obsidian armour plates fused into the body (chest slabs, abdomen)
    s.sym(() => {
      s.box('chest', add(ch, [0.085 * u, 0.1 * u, 0.1 * u]), [0.075 * u, 0.065 * u, 0.03 * u], 0.02 * u, 'plates', { k: 0.012 * u, rot: [10, -18, -8] });
      s.box('spine', add(sp, [0.06 * u, -0.02 * u, 0.085 * u]), [0.05 * u, 0.06 * u, 0.025 * u], 0.02 * u, 'plates', { k: 0.015 * u, rot: [-4, -12, 0] });
      // knee and shin plates
      const K = sk.p('shinL'), A = sk.p('footL');
      s.box('shinL', add(lerp(K, A, 0.4), [0, 0, 0.045 * u]), [0.045 * u, 0.12 * u, 0.025 * u], 0.02 * u, 'plates', { k: 0.012 * u, rot: [-4, 0, 0] });
      s.sph('shinL', add(K, [0, 0.01 * u, 0.05 * u]), 0.045 * u, 'plates', { k: 0.01 * u });
      // forearm bracers (fused iron cuffs)
      const E = sk.p('foreL'), W = sk.p('handL');
      s.cap('foreL', lerp(E, W, 0.35), lerp(E, W, 0.95), 0.056 * u, 0.045 * u, 'iron', { k: 0.006 * u });
      s.tor('foreL', lerp(E, W, 0.4), 0.052 * u, 0.008 * u, 'bronze', { k: 0.003 * u, rot: [0, 0, -32] });
      s.tor('foreL', lerp(E, W, 0.92), 0.044 * u, 0.008 * u, 'bronze', { k: 0.003 * u, rot: [0, 0, -32] });
    });
    // --- furnace in the chest: recess + glowing core
    const fc = add(ch, [0, 0.02 * u, 0.118 * u]);
    s.ell('chest', fc, [0.07 * u, 0.06 * u, 0.06 * u], 'core', { op: 'sub', k: 0.015 * u });
    s.sph('chest', add(fc, [0, 0, -0.035 * u]), 0.05 * u, 'core', { k: 0.01 * u });
    // furnace grille (rigid iron bars over the opening)
    s.rigid('grille', 'chest', () => {
      s.tor('chest', add(fc, [0, 0, 0.012 * u]), 0.068 * u, 0.012 * u, 'iron', { k: 0.004 * u, rot: [90, 0, 0] });
      for (let i = -2; i <= 2; i++) s.cap('chest', add(fc, [-0.06 * u, i * 0.024 * u, 0.008 * u]), add(fc, [0.06 * u, i * 0.024 * u, 0.008 * u]), 0.0075 * u, 0.0075 * u, 'iron', { k: 0.004 * u });
      s.cap('chest', add(fc, [0, -0.065 * u, 0.01 * u]), add(fc, [0, 0.065 * u, 0.01 * u]), 0.009 * u, 0.009 * u, 'bronze', { k: 0.004 * u });
      rivets(s, 'chest', [0, 1, 2, 3, 4, 5, 6, 7].map((i) => add(fc, [Math.cos(i * Math.PI / 4) * 0.068 * u, Math.sin(i * Math.PI / 4) * 0.068 * u, 0.024 * u])), 0.008 * u, 'bronze');
    }, { cell: 0.004 * u, budget: 5000 });
    // --- war belt, buckle and leather tabards
    s.tor('hips', add(hp, [0, 0.03 * u, 0]), 0.14 * u, 0.022 * u, 'leather', { k: 0.01 * u, rot: [0, 0, 0] });
    s.box('hips', add(hp, [0, 0.03 * u, 0.155 * u]), [0.05 * u, 0.04 * u, 0.015 * u], 0.008 * u, 'bronze', { k: 0.004 * u });
    s.box('tabF1', add(hp, [0, -0.15 * u, 0.13 * u]), [0.075 * u, 0.15 * u, 0.012 * u], 0.01 * u, 'leather', { k: 0.008 * u, rot: [-6, 0, 0] });
    s.box('tabB1', add(hp, [0, -0.15 * u, -0.135 * u]), [0.09 * u, 0.15 * u, 0.012 * u], 0.01 * u, 'leather', { k: 0.008 * u, rot: [8, 0, 0] });
    s.sym(() => s.box('hips', add(hp, [0.11 * u, -0.08 * u, 0.04 * u]), [0.035 * u, 0.09 * u, 0.06 * u], 0.012 * u, 'iron', { k: 0.006 * u, rot: [0, 0, 14] }));
    // --- magma veins: painted cracks across chest and arms are in the pattern; add hot seams
    s.sym(() => {
      s.cap('chest', add(ch, [0.02 * u, -0.06 * u, 0.12 * u]), add(ch, [0.13 * u, 0.05 * u, 0.06 * u]), 0.006 * u, 0.004 * u, 'core', { op: 'paint' });
    });

    // --- head: sunken, brutal, horned
    face(s, sk, { zone: 'rock', lip: 'rock', browZone: 'plates', jaw: 1.35, chin: 1.2, brow: 1.7, cheek: 1.25, nose: 0.85, ears: 'none', skull: 0.98 }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // basalt horns sweeping forward and up from the temples
      s.sym(() => {
        const pts: V3[] = [at(0.22, 0.74, 0.02), at(0.46, 0.86, 0.04), at(0.6, 1.08, 0.16), at(0.56, 1.32, 0.36), at(0.46, 1.44, 0.5)];
        const rr = [0.14, 0.11, 0.075, 0.045, 0.02, 0.004];
        for (let i = 0; i < pts.length - 1; i++) s.cap('head', pts[i], pts[i + 1], rr[i] * hl, rr[i + 1] * hl, 'horn', { k: 0.02 * hl });
        s.tor('head', at(0.33, 0.8, 0.01), 0.075 * hl, 0.018 * hl, 'bronze', { k: 0.004 * hl, rot: [0, 0, 58] });
        // cracked cheek plates
        s.box('head', at(0.17, 0.4, 0.2), [0.07 * hl, 0.08 * hl, 0.04 * hl], 0.02 * hl, 'plates', { k: 0.02 * hl, rot: [0, 25, 10] });
      });
      // glowing maw with tusks
      s.box('jaw', at(0, 0.24, 0.36), [0.085 * hl, 0.022 * hl, 0.08 * hl], 0.01 * hl, 'mouth', { op: 'sub', k: 0.012 * hl });
      s.sym(() => s.cap('jaw', at(0.075, 0.2, 0.33), at(0.1, 0.36, 0.36), 0.026 * hl, 0.004 * hl, 'horn', { k: 0.01 * hl }));
      // heavy forehead slab
      s.box('head', at(0, 0.72, 0.24), [0.2 * hl, 0.09 * hl, 0.08 * hl], 0.03 * hl, 'plates', { k: 0.03 * hl, rot: [-20, 0, 0] });
      // basalt crest
      for (let i = 0; i < 4; i++) s.cap('head', at(0, 0.9 - i * 0.06, 0.12 - i * 0.18), at(0, 1.02 - i * 0.07, 0.02 - i * 0.2), 0.06 * hl, 0.02 * hl, 'horn', { k: 0.03 * hl });
    });

    // --- riveted iron pauldrons (rigid, layered)
    s.sym(() => {
      s.rigid('pauldronL', 'armL', () => {
        const A = sk.p('armL');
        const c = add(A, [0.02 * u, 0.06 * u, 0]);
        for (let i = 0; i < 3; i++) {
          const cc = add(c, [0.035 * u * i, -0.05 * u * i, 0]);
          const r = (0.135 - i * 0.012) * u;
          s.ell('armL', cc, [r, r * 0.8, r * 1.05], 'iron', { k: 0.004 * u, rot: [0, 0, -28 - i * 10] });
          s.ell('armL', add(cc, [-0.01 * u, -0.035 * u, 0]), [r * 0.94, r * 0.78, r * 0.98], 'iron', { op: 'sub', k: 0.004 * u, rot: [0, 0, -28 - i * 10] });
        }
        // spikes of basalt on the top lame
        for (let i = -1; i <= 1; i++) s.cap('armL', add(c, [0.0, 0.085 * u, i * 0.07 * u]), add(c, [0.04 * u, 0.2 * u, i * 0.085 * u]), 0.028 * u, 0.003 * u, 'horn', { k: 0.006 * u });
        rivets(s, 'armL', [-1, -0.5, 0, 0.5, 1].map((t) => add(c, [0.1 * u, 0.04 * u, t * 0.1 * u])), 0.011 * u, 'bronze');
        // trim
        s.tor('armL', add(c, [0.06 * u, -0.105 * u, 0]), 0.11 * u, 0.012 * u, 'bronze', { k: 0.003 * u, rot: [0, 0, -50] });
      }, { cell: 0.0068 * u });
    });

    // --- the anvil hammer (weapon space: grip at origin, haft along +Y)
    s.rigid('hammer', 'weapon', () => {
      const L = 0.98 * u;
      s.cyl('weapon', [0, L * 0.45, 0], 0.024 * u, L * 0.62, 0.01 * u, 'leather', { k: 0.004 * u });
      for (let i = 0; i < 7; i++) s.tor('weapon', [0, -0.1 * u + i * 0.07 * u, 0], 0.026 * u, 0.006 * u, 'chain', { k: 0.004 * u });
      s.sph('weapon', [0, -L * 0.2, 0], 0.045 * u, 'bronze', { k: 0.01 * u });
      s.cyl('weapon', [0, L * 0.6, 0], 0.034 * u, 0.12 * u, 0.008 * u, 'iron', { k: 0.004 * u });
      // anvil head
      const hc: V3 = [0, L * 1.0, 0];
      s.box('weapon', hc, [0.16 * u, 0.1 * u, 0.12 * u], 0.012 * u, 'iron', { k: 0.006 * u });
      s.box('weapon', add(hc, [0, 0.12 * u, 0]), [0.24 * u, 0.04 * u, 0.13 * u], 0.012 * u, 'iron', { k: 0.03 * u });
      // horn of the anvil
      s.cap('weapon', add(hc, [0.2 * u, 0.12 * u, 0]), add(hc, [0.4 * u, 0.13 * u, 0]), 0.07 * u, 0.012 * u, 'iron', { k: 0.03 * u });
      s.box('weapon', add(hc, [-0.25 * u, 0.06 * u, 0]), [0.06 * u, 0.1 * u, 0.12 * u], 0.012 * u, 'iron', { k: 0.03 * u });
      // magma core in the head
      s.box('weapon', add(hc, [0, 0, 0.12 * u]), [0.09 * u, 0.05 * u, 0.02 * u], 0.01 * u, 'core', { op: 'sub', k: 0.006 * u });
      s.box('weapon', add(hc, [0, 0, -0.12 * u]), [0.09 * u, 0.05 * u, 0.02 * u], 0.01 * u, 'core', { op: 'sub', k: 0.006 * u });
      s.box('weapon', hc, [0.085 * u, 0.045 * u, 0.115 * u], 0.01 * u, 'core', { k: 0.004 * u });
      s.box('weapon', add(hc, [0, -0.1 * u, 0]), [0.17 * u, 0.012 * u, 0.13 * u], 0.004 * u, 'bronze', { k: 0.004 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0075 * u, budget: 9000 });
  },
  eyes: { r: 0.02, iris: 0xffb02e, style: 'glow', glow: 6 },
  springs: [{ bones: ['tabF1', 'tabF2'], stiffness: 60, damping: 8 }, { bones: ['tabB1', 'tabB2'], stiffness: 60, damping: 8 }],
  style: { stance: 1.3, weight: 1, hunch: 0.6, guard: 'heavy', twoHanded: true },
};
