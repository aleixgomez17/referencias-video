// SCARABEO — El Guardián del Sol Eterno. Towering four-armed beetle warrior: iridescent green-gold
// carapace, rhinoceros horn, linen kilt, a long spear, a sun shield on a lower arm and a solar disc
// floating behind the head.
import type { ArtDef } from '../types.ts';
import { add, body, headPts, lerp, rigCurve, tube, type Build } from '../anatomy.ts';

export const scarabeoArt: ArtDef = {
  id: 'scarabeo', v: 1,
  prop: { height: 2.3, head: 0.15, shoulder: 0.125, hip: 0.055, leg: 0.48, arm: 0.45, neck: 0.02 },
  zones: {
    shell: { color: 0x1f6b4a, color2: 0x1f8f8a, pattern: 'chitin', scale: 0.8, rough: 0.2, metal: 0.5, wear: 0.3 },
    under: { color: 0x1a2a22, color2: 0x2a4a3a, pattern: 'chitin', scale: 1.6, rough: 0.45 },
    gold: { color: 0xd9a520, color2: 0x8a6010, pattern: 'metal', rough: 0.25, metal: 1, wear: 0.5 },
    lapis: { color: 0x2346a8, color2: 0x10204a, pattern: 'rock', scale: 3, rough: 0.3 },
    linen: { color: 0xf3e7c8, color2: 0xc8b890, pattern: 'cloth', scale: 2, rough: 0.85, wear: 0.4 },
    sun: { color: 0xffa31a, color2: 0xfff0b0, pattern: 'energy', emissive: 0xffa31a, glow: 2.6, flow: 0.3 },
    horn: { color: 0x14201a, color2: 0x1f8f8a, pattern: 'chitin', rough: 0.15, metal: 0.4 },
  },
  rig: (sk) => {
    const ch = sk.p('chest'), u = sk.H / 1.8;
    for (const sd of [1, -1]) rigCurve(sk, 'arm2' + (sd > 0 ? 'L' : 'R'), 'chest', add(ch, [sd * 0.15 * u, -0.06 * u, 0.0]), add(ch, [sd * 0.3 * u, -0.2 * u, 0.12 * u]), add(ch, [sd * 0.3 * u, -0.28 * u, 0.32 * u]), 4);
  },
  sculpt: (s, sk) => {
    const u = sk.H / 1.8;
    const b: Build = { skin: 'under', torsoZone: 'shell', armZone: 'shell', legZone: 'shell', muscle: 1.15, chest: 1.2, waist: 0.85, traps: 1.1, hand: 'claw', handZone: 'under', nailZone: 'gold', foot: 'talon', footZone: 'under', defn: 0.6 };
    body(s, sk, b);
    const ch = sk.p('chest'), sp = sk.p('spine'), hp = sk.p('hips'), nk = sk.p('neck');
    // carapace: domed back with a split line, gold-trimmed thorax plates
    s.ell('chest', add(ch, [0, 0.06 * u, -0.08 * u]), [0.22 * u, 0.24 * u, 0.15 * u], 'shell', { k: 0.03 * u, rot: [-10, 0, 0] });
    s.box('chest', add(ch, [0, 0.06 * u, -0.22 * u]), [0.004 * u, 0.22 * u, 0.02 * u], 0.002 * u, 'gold', { op: 'paint' });
    for (let i = 0; i < 3; i++) s.cap('spine', add(sp, [-0.1 * u, (0.1 - i * 0.07) * u, 0.08 * u]), add(sp, [0.1 * u, (0.1 - i * 0.07) * u, 0.08 * u]), 0.022 * u, 0.022 * u, 'under', { k: 0.02 * u });
    // broad gold-and-lapis collar
    for (let r = 0; r < 3; r++) s.tor('chest', add(nk, [0, -0.04 * u - r * 0.035 * u, 0.02 * u]), 0.1 * u + r * 0.03 * u, 0.016 * u, r === 1 ? 'lapis' : 'gold', { k: 0.008 * u, rot: [20, 0, 0] });
    // linen kilt with a gold belt and an apron flap
    s.cap('hips', add(hp, [0, 0.04 * u, 0]), add(hp, [0, -0.22 * u, 0.01 * u]), 0.14 * u, 0.18 * u, 'linen', { k: 0.03 * u });
    s.tor('hips', add(hp, [0, 0.04 * u, 0]), 0.145 * u, 0.02 * u, 'gold', { k: 0.008 * u });
    s.box('hips', add(hp, [0, -0.12 * u, 0.17 * u]), [0.06 * u, 0.13 * u, 0.012 * u], 0.008 * u, 'lapis', { k: 0.01 * u, rot: [-6, 0, 0] });
    s.sym(() => {
      const A = sk.p('armL'), E = sk.p('foreL'), W = sk.p('handL');
      s.ell('armL', add(A, [0.03 * u, 0.05 * u, 0]), [0.1 * u, 0.06 * u, 0.1 * u], 'shell', { k: 0.01 * u, rot: [0, 0, -28] });
      s.tor('foreL', lerp(E, W, 0.75), 0.05 * u, 0.014 * u, 'gold', { k: 0.006 * u, rot: [0, 0, -35] });
      s.cap('foreL', lerp(E, W, 0.3), add(lerp(E, W, 0.35), [0.02 * u, 0.06 * u, -0.04 * u]), 0.02 * u, 0.002 * u, 'shell', { k: 0.01 * u });
    });
    // second pair of arms (chains), plain clawed hands
    s.piece('arms2', 0.0065 * u, () => {
      for (const S of ['L', 'R']) {
        tube(s, sk, 'arm2' + S, 4, 0.05 * u, 0.035 * u, 'shell', { k: 0.02 * u });
        const e = sk.p('arm2' + S + '4');
        s.sph('arm2' + S + '4', e, 0.045 * u, 'under', { k: 0.02 * u });
        for (let f = 0; f < 3; f++) s.cap('arm2' + S + '4', e, add(e, [(f - 1) * 0.025 * u, -0.02 * u, 0.06 * u]), 0.014 * u, 0.006 * u, 'under', { k: 0.008 * u });
        s.tor('arm2' + S + '3', sk.p('arm2' + S + '3'), 0.042 * u, 0.012 * u, 'gold', { k: 0.006 * u });
      }
    });
    // sun shield on the lower left arm
    s.rigid('shield', 'arm2L3', () => {
      const p = add(sk.p('arm2L3'), [0.08 * u, 0, 0.04 * u]);
      s.cyl('arm2L3', p, 0.2 * u, 0.018 * u, 0.012 * u, 'gold', { k: 0.006 * u, rot: [0, 0, 90] });
      s.cyl('arm2L3', add(p, [0.025 * u, 0, 0]), 0.12 * u, 0.012 * u, 0.008 * u, 'lapis', { k: 0.006 * u, rot: [0, 0, 90] });
      s.sph('arm2L3', add(p, [0.04 * u, 0, 0]), 0.055 * u, 'sun', { k: 0.01 * u });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s.cap('arm2L3', add(p, [0.02 * u, Math.cos(a) * 0.2 * u, Math.sin(a) * 0.2 * u]), add(p, [0.01 * u, Math.cos(a) * 0.27 * u, Math.sin(a) * 0.27 * u]), 0.018 * u, 0.003 * u, 'gold', { k: 0.004 * u }); }
    }, { cell: 0.0055 * u, budget: 5000 });
    // beetle head: smooth helm-like carapace, mandibles, great rhino horn
    s.piece('head', 0.005 * u, () => {
      const H = headPts(sk), at = H.at, hl = H.hl;
      s.ell('head', at(0, 0.55, 0.0), [0.36 * hl, 0.36 * hl, 0.4 * hl], 'shell', { k: 0.06 * hl });
      s.ell('head', at(0, 0.35, 0.22), [0.24 * hl, 0.2 * hl, 0.24 * hl], 'under', { k: 0.06 * hl });
      s.cap('head', at(0, 0.6, 0.35), at(0, 0.95, 0.62), 0.13 * hl, 0.08 * hl, 'horn', { k: 0.05 * hl });
      s.cap('head', at(0, 0.95, 0.62), at(0, 1.45, 0.5), 0.08 * hl, 0.015 * hl, 'horn', { k: 0.04 * hl });
      s.cap('head', at(0, 0.88, -0.05), at(0, 1.12, 0.12), 0.1 * hl, 0.03 * hl, 'horn', { k: 0.04 * hl });
      s.sym(() => {
        s.cap('jaw', at(0.12, 0.24, 0.3), at(0.05, 0.2, 0.48), 0.04 * hl, 0.012 * hl, 'horn', { k: 0.02 * hl });
        s.cap('browL', at(0.06, 0.64, 0.36), at(0.3, 0.62, 0.26), 0.035 * hl, 0.02 * hl, 'shell', { k: 0.03 * hl });
        s.cap('head', at(0.3, 0.72, -0.05), at(0.4, 0.9, -0.25), 0.03 * hl, 0.008 * hl, 'gold', { k: 0.02 * hl });
      });
      s.tor('head', at(0, 0.72, 0.0), 0.36 * hl, 0.02 * hl, 'gold', { k: 0.008 * hl, rot: [-12, 0, 0] });
    });
    // floating solar disc behind the head
    s.rigid('disc', 'head', () => {
      const H = headPts(sk), c = H.at(0, 0.6, -0.9);
      s.tor('head', c, 0.33 * u, 0.016 * u, 'gold', { k: 0.004 * u, rot: [90, 0, 0] });
      s.cyl('head', c, 0.24 * u, 0.008 * u, 0.006 * u, 'sun', { k: 0.004 * u, rot: [90, 0, 0] });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; s.cap('head', add(c, [Math.cos(a) * 0.35 * u, Math.sin(a) * 0.35 * u, 0]), add(c, [Math.cos(a) * 0.44 * u, Math.sin(a) * 0.44 * u, 0]), 0.012 * u, 0.002 * u, 'gold', { k: 0.003 * u }); }
    }, { cell: 0.006 * u, budget: 5000 });
    // spear: lapis-banded haft, broad gold leaf blade
    s.rigid('spear', 'weapon', () => {
      s.cyl('weapon', [0, 0.35 * u, 0], 0.018 * u, 0.85 * u, 0.006 * u, 'horn', { k: 0.004 * u });
      for (const y of [-0.3, 0.2, 0.9]) s.cyl('weapon', [0, y * u, 0], 0.024 * u, 0.025 * u, 0.006 * u, 'gold', { k: 0.004 * u });
      s.wedge('weapon', [0, 1.38 * u, 0], [0.055 * u, 0.18 * u, 0.012 * u], 0.12, 'gold', { k: 0.006 * u });
      s.cap('weapon', [0, 1.5 * u, 0], [0, 1.62 * u, 0], 0.03 * u, 0.002 * u, 'gold', { k: 0.01 * u });
    }, { local: true, attachRot: [90, 0, 0], cell: 0.005 * u, budget: 4000 });
  },
  eyes: { hf: [0.2, 0.56, 0.24], iris: 0xffa31a, style: 'insect', irisSize: 1, rf: 0.08, glow: 1.2, lid: 0x1f6b4a },
  style: { stance: 1.15, weight: 0.7, guard: 'blade', twoHanded: false },
};
