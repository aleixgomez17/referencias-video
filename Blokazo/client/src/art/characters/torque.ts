// TORQUE — El Ingeniero de Asedio. Broad dwarf-built warrior in a brass exosuit: twin boilers on the
// back, a mechanical right arm with pistons, welding goggles on the helmet, braided beard and an
// enormous wrench-hammer.
import type { ArtDef } from '../types.ts';
import { add, body, face, headPts, lerp, plate, rivets, type Build } from '../anatomy.ts';

export const torqueArt: ArtDef = {
  id: 'torque', v: 1,
  prop: { height: 2.0, head: 0.17, shoulder: 0.14, hip: 0.065, leg: 0.4, arm: 0.44, neck: 0.012, armAngle: 60 },
  zones: {
    brass: { color: 0xb8862e, color2: 0x6a4a1a, pattern: 'hammered', rough: 0.35, metal: 1, wear: 0.9 },
    steel: { color: 0x3a3a44, color2: 0x6a6a78, pattern: 'metal', rough: 0.4, metal: 1, wear: 0.8 },
    copper: { color: 0xb8603a, color2: 0x3a8a6a, pattern: 'hammered', rough: 0.4, metal: 1, wear: 1 },
    skin: { color: 0xc89070, color2: 0x8a5a40, pattern: 'skin', rough: 0.55, sss: 0.4, wear: 0.4 },
    beard: { color: 0xc8602a, color2: 0x6a2a10, pattern: 'fur', scale: 1.4, rough: 0.75 },
    leather: { color: 0x6a4a2a, color2: 0x3a2814, pattern: 'leather', rough: 0.6, wear: 0.7 },
    fire: { color: 0xff8a1e, color2: 0xffe0a0, pattern: 'magma', emissive: 0xff8a1e, glow: 2.4, flow: 1.2 },
    lens: { color: 0x3fff8a, emissive: 0x3fff8a, glow: 1.4, rough: 0.05 },
    lip: { color: 0x8a5040, rough: 0.5 },
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'skin', torsoZone: 'leather', armZone: 'skin', legZone: 'leather', muscle: 1.3, chest: 1.25, waist: 1.2, belly: 0.6, traps: 1.15, armT: 1.15, legT: 1.2, neckT: 1.2, hand: 'fist', handZone: 'leather', foot: 'boot', footZone: 'steel', defn: 0.2, handS: 1.35 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips');
    // brass chest frame and belly plate
    s.ell('chest', add(ch, [0, 0.05 * u, 0.025 * u]), [0.2 * u, 0.17 * u, 0.14 * u], 'brass', { k: 0.01 * u });
    plate(s, 'spine', add(sp, [0, 0.0, 0.11 * u]), [0.1 * u, 0.09 * u, 0.02 * u], 'brass', [6, 0, 0], 0.02 * u, 0.008 * u);
    rivets(s, 'chest', [[-0.12, 0.17], [0.12, 0.17], [-0.15, 0.0], [0.15, 0.0], [0, 0.2]].map(([x, y]) => add(ch, [x * u, y * u, 0.15 * u - Math.abs(x) * 0.25 * u])), 0.01 * u, 'steel');
    s.cyl('chest', add(ch, [0, 0.06 * u, 0.16 * u]), 0.04 * u, 0.012 * u, 0.006 * u, 'lens', { k: 0.004 * u, rot: [90, 0, 0] });
    s.tor('spine', add(sp, [0, -0.07 * u, 0]), 0.16 * u, 0.025 * u, 'leather', { k: 0.01 * u });
    s.box('spine', add(sp, [0, -0.07 * u, 0.16 * u]), [0.05 * u, 0.04 * u, 0.015 * u], 0.008 * u, 'brass', { k: 0.006 * u });
    // twin boilers + chimney + pipes on the back
    s.sym(() => {
      const c = add(ch, [0.1 * u, 0.04 * u, -0.22 * u]);
      s.cyl('chest', c, 0.085 * u, 0.17 * u, 0.03 * u, 'copper', { k: 0.01 * u });
      s.tor('chest', add(c, [0, 0.1 * u, 0]), 0.088 * u, 0.01 * u, 'brass', { k: 0.004 * u, rot: [90, 0, 0] });
      s.tor('chest', add(c, [0, -0.1 * u, 0]), 0.088 * u, 0.01 * u, 'brass', { k: 0.004 * u, rot: [90, 0, 0] });
      s.cap('chest', add(c, [0, 0.15 * u, 0]), add(c, [0.02 * u, 0.32 * u, -0.02 * u]), 0.03 * u, 0.035 * u, 'steel', { k: 0.008 * u });
      s.cyl('chest', add(c, [0.02 * u, 0.33 * u, -0.02 * u]), 0.022 * u, 0.008 * u, 0.004 * u, 'fire', { k: 0.004 * u });
      s.cap('chest', add(c, [0.03 * u, -0.17 * u, 0.04 * u]), add(sp, [0.12 * u, -0.05 * u, -0.02 * u]), 0.016 * u, 0.016 * u, 'brass', { k: 0.008 * u });
      s.ell('chest', add(c, [0, -0.02 * u, -0.08 * u]), [0.03 * u, 0.06 * u, 0.012 * u], 'fire', { k: 0.004 * u });
    });
    // left arm: rolled sleeve, leather bracer; brass pauldron
    const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL');
    s.cap('foreL', lerp(E, W, 0.4), lerp(E, W, 0.95), 0.07 * u, 0.065 * u, 'leather', { k: 0.01 * u });
    s.ell('armL', add(A, [0.03 * u, 0.06 * u, 0]), [0.12 * u, 0.08 * u, 0.11 * u], 'brass', { k: 0.008 * u, rot: [0, 0, -30] });
    // right arm: mechanical — steel frame, pistons, brass shoulder cylinder (overrides skin)
    const AR = sk.p('armR'), ER = sk.p('foreR'), WR = sk.p('handR');
    s.cap('armR', AR, ER, 0.1 * u, 0.085 * u, 'steel', { k: 0.01 * u });
    s.cap('foreR', ER, WR, 0.09 * u, 0.08 * u, 'brass', { k: 0.01 * u });
    s.sph('foreR', ER, 0.085 * u, 'steel', { k: 0.008 * u });
    s.ell('armR', add(AR, [-0.03 * u, 0.06 * u, 0]), [0.13 * u, 0.09 * u, 0.12 * u], 'brass', { k: 0.008 * u, rot: [0, 0, 30] });
    for (const dz of [0.06, -0.06]) {
      s.cap('armR', add(lerp(AR, ER, 0.2), [0, 0.0, dz * u]), add(lerp(AR, ER, 0.95), [0, 0.0, dz * u * 1.3]), 0.018 * u, 0.018 * u, 'steel', { k: 0.006 * u });
      s.cap('foreR', add(lerp(ER, WR, 0.1), [0, 0.05 * u, dz * u]), add(lerp(ER, WR, 0.9), [0, 0.05 * u, dz * u]), 0.015 * u, 0.012 * u, 'copper', { k: 0.006 * u });
    }
    s.tor('foreR', lerp(ER, WR, 0.6), 0.088 * u, 0.012 * u, 'steel', { k: 0.004 * u, rot: [0, 0, 32] });
    // knee guards
    s.sym(() => s.sph('shinL', add(sk.p('shinL'), [0, 0.01 * u, 0.04 * u]), 0.07 * u, 'brass', { k: 0.01 * u }));
    face(s, sk, { zone: 'skin', lip: 'lip', jaw: 1.25, brow: 1.4, nose: 1.35, cheek: 1.1, ears: 'human' }, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      // riveted cap helmet with welding goggles pushed up
      s.ell('head', at(0, 0.82, -0.06), [0.43 * hl, 0.28 * hl, 0.45 * hl], 'brass', { k: 0.02 * hl });
      s.tor('head', at(0, 0.74, -0.04), 0.42 * hl, 0.03 * hl, 'steel', { k: 0.01 * hl, rot: [-6, 0, 0] });
      s.sym(() => {
        s.cyl('head', at(0.14, 0.9, 0.32), 0.11 * hl, 0.05 * hl, 0.015 * hl, 'steel', { k: 0.01 * hl, rot: [70, 0, 0] });
        s.cyl('head', at(0.14, 0.93, 0.37), 0.085 * hl, 0.015 * hl, 0.006 * hl, 'lens', { k: 0.006 * hl, rot: [70, 0, 0] });
        // braided beard: two thick braids with copper rings, plus a big moustache
        for (let i = 0; i < 5; i++) s.sph('jaw', at(0.1, 0.12 - i * 0.16, 0.36 - i * 0.02), (0.09 - i * 0.008) * hl, 'beard', { k: 0.05 * hl });
        s.tor('jaw', at(0.1, -0.5, 0.29), 0.06 * hl, 0.022 * hl, 'copper', { k: 0.006 * hl, rot: [0, 0, 0] });
        s.cap('head', at(0.03, 0.31, 0.46), at(0.3, 0.2, 0.36), 0.06 * hl, 0.03 * hl, 'beard', { k: 0.04 * hl });
        s.cap('head', at(0.3, 0.6, 0.2), at(0.32, 0.25, 0.25), 0.08 * hl, 0.06 * hl, 'beard', { k: 0.05 * hl });
      });
      s.ell('jaw', at(0, 0.18, 0.32), [0.28 * hl, 0.2 * hl, 0.14 * hl], 'beard', { k: 0.06 * hl });
    });
    // wrench-hammer: thick haft, open jaw on one side, hammer block on the other, glowing gauge
    s.rigid('wrench', 'weapon', () => {
      s.cyl('weapon', [0, 0.35 * u, 0], 0.03 * u, 0.55 * u, 0.008 * u, 'steel', { k: 0.006 * u });
      s.cyl('weapon', [0, -0.1 * u, 0], 0.036 * u, 0.12 * u, 0.008 * u, 'leather', { k: 0.006 * u });
      s.box('weapon', [0, 0.95 * u, 0], [0.24 * u, 0.1 * u, 0.09 * u], 0.03 * u, 'brass', { k: 0.02 * u });
      s.box('weapon', [0.26 * u, 0.95 * u, 0], [0.06 * u, 0.06 * u, 0.12 * u], 0.03 * u, 'steel', { k: 0.01 * u });
      s.cyl('weapon', [-0.3 * u, 0.95 * u, 0], 0.1 * u, 0.07 * u, 0.02 * u, 'steel', { k: 0.01 * u, rot: [0, 0, 90] });
      s.box('weapon', [-0.34 * u, 0.95 * u, 0], [0.07 * u, 0.04 * u, 0.2 * u], 0.01 * u, 'steel', { op: 'sub', k: 0.01 * u });
      s.cyl('weapon', [0, 0.95 * u, 0.09 * u], 0.045 * u, 0.012 * u, 0.006 * u, 'fire', { k: 0.004 * u, rot: [90, 0, 0] });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.0065 * u, budget: 5000 });
  },
  eyes: { iris: 0x6a4a2a, style: 'human', irisSize: 0.6, glow: 0.2 },
  style: { stance: 1.3, weight: 0.85, guard: 'heavy', twoHanded: true },
};
