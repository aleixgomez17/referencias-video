// Stage art 1–5: Forja del Volcán, Picos de Escarcha, Templo del Sol, Catedral de Mercurio, Dojo del Bonsái.
import * as THREE from 'three';
import { procMat, fluidPlane, ridge, island, slab, NOISE_GLSL, rng } from './kit.ts';
import { blob, branches, canvasTex, column, crystals, glow, gothicArch, lathe, merge, place, shaft, tube, RoundedBoxGeometry } from './props.ts';
import type { StageArt, Builder } from './builder.ts';

const gold = () => new THREE.MeshPhysicalMaterial({ color: 0xf0b850, metalness: 1, roughness: 0.28, clearcoat: 0.4 });
const emissive = (c: number, k = 2.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** Vertical flowing lava/energy fall (shader). */
export function fallMat(c1: number, c2: number, speed = 0.6) {
  return new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uT: { value: 0 }, uS: { value: speed } }]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `${NOISE_GLSL}
#include <fog_pars_fragment>
uniform vec3 uC, uC2; uniform float uT, uS; varying vec2 vUv; varying vec3 vW;
void main(){ float n = fbm(vec3(vUv.x * 6.0, vUv.y * 3.0 + uT * uS, 0.0)); float n2 = fbm(vec3(vUv.x * 14.0, vUv.y * 8.0 + uT * uS * 1.7, 3.0));
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
  float a = edge * smoothstep(0.25, 0.55, n + 0.25) * smoothstep(0.0, 0.06, vUv.y);
  vec3 c = mix(uC, uC2, smoothstep(0.4, 0.8, n2)) * (1.2 + n2 * 2.0);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
}

// =====================================================================================================
export const forja: StageArt = {
  sky: { top: 0x080306, horizon: 0x5a160c, bottom: 0x1a0604, sun: { dir: [0.35, 0.06, -1], color: 0xff4a10, size: 0.0, glow: 0.6 }, clouds: { color: 0x1a0c0a, amount: 0.7, height: 0.12, speed: 0.012 } },
  fog: [0x2a0c08, 40, 230],
  env: { top: 0x2a1410, horizon: 0x8a3a1a, bottom: 0x3a1006, key: 0xffb070, warm: 0xff7a30, cool: 0x4a3a6a },
  envI: 0.6,
  light: { key: 0xffc08a, keyI: 2.9, keyPos: [7, 13, 9], fill: 0x6a58a0, fillI: 0.7, rim: 0xff6a20, rimI: 4.5, rim2: 0xffa040, rim2I: 2.2, sky: 0x5a3a3a, ground: 0x7a2a0a, hemiI: 0.5 },
  grade: { lift: [0.01, 0.0, 0], gain: [1.04, 0.98, 0.94], sat: 1.06, contrast: 0.14 },
  bloom: 1.0,
  ambient: [
    { rate: 22, kind: 1, color: [0xff8a30, 0xffb050, 0xff5a10], hdr: 3.2, size: [0.07, 0.15], life: [2.5, 4.5], box: { x: 24, y: [-12, 6], z: [-12, 6] }, vel: { x: [-0.3, 0.8], y: [0.8, 2.4] }, drag: 0.15 },
    { rate: 7, kind: 2, color: 0x2a1c18, size: [0.4, 1.0], life: [5, 8], box: { x: 24, y: [0, 14], z: [-14, 2] }, vel: { x: [0.2, 0.7], y: [-0.4, -0.1] }, alpha: 0.35, grow: 1.6 },
  ],
  build(b: Builder) {
    const rock = procMat({ c1: 0x18120f, c2: 0x2c211c, c3: 0x4a3028, rough: 0.55, scale: 0.55, bump: 1.4, crack: { color: 0xff4a0a, intensity: 4, scale: 0.9, width: 0.05, pulse: 0.4 }, wet: 0.25, strata: 2.2 });
    b.island(b.geo.solids[0], rock, { depth: 9, taper: 0.4, rough: 0.6, seed: 21 });
    // forged iron floor plates on the walkable top
    const iron = procMat({ c1: 0x2a2420, c2: 0x3a302a, c3: 0x5a4030, metal: 0.8, rough: 0.42, scale: 1.1, bump: 0.8, tiles: { size: 1.4, groove: 0.03, color: 0x0a0605, glow: 0xff4a10, glowI: 0.35 } });
    const s0 = b.geo.solids[0];
    b.plate(s0, iron, { h: 0.14, inset: 0.22 });
    // grate platforms hung by chains
    const grate = procMat({ c1: 0x2a2624, c2: 0x403630, metal: 0.85, rough: 0.38, scale: 1.4, bump: 0.6, tiles: { size: 0.32, groove: 0.13, color: 0x0a0504, glow: 0xff5a1a, glowI: 1.6 } });
    const link = new THREE.TorusGeometry(0.11, 0.035, 6, 12);
    const chainMat = new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.9, roughness: 0.45 });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(slab(w, 0.26, 2.4, 0.05), grate));
      const rim = new THREE.Mesh(new RoundedBoxGeometry(w + 0.15, 0.12, 0.16, 2, 0.04), chainMat); rim.position.set(0, -0.06, 1.25); g.add(rim);
      const rim2 = rim.clone(); rim2.position.z = -1.25; g.add(rim2);
      const links: THREE.BufferGeometry[] = [];
      for (const sx of [-w / 2 + 0.3, w / 2 - 0.3]) for (let k = 0; k < 40; k++) links.push(place(link, sx, 0.15 + k * 0.19, -1.0, 1, k % 2 ? Math.PI / 2 : 0));
      g.add(new THREE.Mesh(merge(links), chainMat));
      b.plat(i, g);
    });
    // lava sea far below
    b.add(fluidPlane({ kind: 'lava', y: -14, color: 0x1a0805, color2: 0xff5210, glow: 1.3, z: -50, size: 320 }));
    // background volcano with glowing crater
    const volc = procMat({ c1: 0x1a1210, c2: 0x2a1a14, rough: 0.8, scale: 0.08, bump: 1, crack: { color: 0xff3a08, intensity: 3, scale: 0.09, width: 0.03, pulse: 0.3 } });
    const prof: [number, number][] = []; for (let i = 0; i <= 16; i++) { const k = i / 16; prof.push([60 * (1 - k) ** 1.6 + 8, k * 46]); } prof.push([6, 44], [0, 40]);
    b.mesh(lathe(prof, 48), volc, [28, -30, -140]);
    const cr = glow(0xff6a20, 40, 2.2); cr.position.set(28, 17, -138); b.add(cr);
    const lf = new THREE.Mesh(new THREE.PlaneGeometry(4, 42, 1, 1), fallMat(0xff4a08, 0xffc040, 0.5)); lf.position.set(22, -2, -128); lf.rotation.z = 0.18; b.add(lf);
    // ridges (parallax)
    b.add(ridge({ z: -40, y0: -16, height: 14, width: 320, color: 0x1a0a08, seed: 3, spikes: 1.2, sharp: 1.6 }));
    b.add(ridge({ z: -75, y0: -16, height: 22, width: 380, color: 0x2a100a, seed: 7, spikes: 0.6 }));
    b.add(ridge({ z: -110, y0: -16, height: 30, width: 460, color: 0x3a160c, seed: 9 }));
    // lava falls in the midground
    for (const [x, z, h, w] of [[-20, -26, 30, 3], [16, -34, 34, 4], [-34, -48, 40, 5]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fallMat(0xff3a08, 0xffb040, 0.7)); m.position.set(x, -14 + h / 2 + 2, z); b.add(m);
      const gl = glow(0xff5a10, w * 5, 1.2, 0.7); gl.position.set(x, -13, z + 1); b.add(gl);
    }
    // floating basalt rocks (midground)
    const R = rng(4);
    for (let i = 0; i < 9; i++) {
      const x = (R() - 0.5) * 70, z = -24 - R() * 24, y = -10 + R() * 8;
      if (Math.abs(x) < 14 && z > -20) continue;
      b.mesh(blob(0.8 + R() * 1.8, 100 + i, { squash: [1.3, 0.8, 1], amp: 0.35 }), rock, [x, y, z]);
    }
    // forge pillars with glowing vents left and right
    const pil = procMat({ c1: 0x241e1a, c2: 0x342a24, metal: 0.6, rough: 0.5, scale: 0.6, tiles: { size: 0.9, groove: 0.04, color: 0x050302, glow: 0xff4a10, glowI: 0.5, axis: 'xy' } });
    for (const sx of [-1, 1]) {
      const p = b.mesh(new RoundedBoxGeometry(2.6, 26, 2.6, 3, 0.25), pil, [sx * 17, -4, -9], 'both');
      p.rotation.y = 0.3 * sx;
      const vent = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), emissive(0xff6a20, 3)); vent.position.set(sx * 17 - sx * 0.4, 5, -7.6); b.add(vent);
    }
    // anvil (signature prop) on the left of the floor, far back
    const anvil = new THREE.Group();
    const aMat = new THREE.MeshPhysicalMaterial({ color: 0x3a3634, metalness: 0.95, roughness: 0.3, clearcoat: 0.3 });
    const top = new THREE.Shape(); top.moveTo(-1.2, 0); top.lineTo(0.9, 0); top.quadraticCurveTo(1.6, 0.05, 1.9, 0.35); top.lineTo(0.9, 0.5); top.lineTo(-1.2, 0.5); top.closePath();
    const tg = new THREE.ExtrudeGeometry(top, { depth: 0.7, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 }); tg.translate(0, 0.9, -0.35);
    anvil.add(new THREE.Mesh(tg, aMat), new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.9, 16).translate(0, 0.45, 0), aMat));
    anvil.position.set(-6.8, 0, -2.6); anvil.rotation.y = 0.25; anvil.scale.setScalar(0.9);
    b.add(anvil, 'both');
  },
};

// =====================================================================================================
export const picos: StageArt = {
  sky: { top: 0x123672, horizon: 0x98b8e0, bottom: 0xd0dcec, sun: { dir: [-0.5, 0.42, -1], color: 0xfff2d8, size: 0.012, glow: 1.4 }, clouds: { color: 0xf4f8ff, amount: 0.55, height: 0.2, speed: 0.008 } },
  fog: [0xa4bede, 55, 300],
  env: { top: 0x6a90c8, horizon: 0xd8e6f4, bottom: 0xe8f0fa, key: 0xfff4e4, warm: 0xffe8c8, cool: 0x9ac0ff, intensity: 1.1 },
  envI: 0.85,
  light: { key: 0xfff2e2, keyI: 3.4, keyPos: [-6, 14, 9], fill: 0x8aa8e0, fillI: 1.1, rim: 0x9ad6ff, rimI: 3.0, rim2: 0xffffff, rim2I: 1.6, sky: 0xb0c8f0, ground: 0x6a7a9a, hemiI: 0.6 },
  grade: { lift: [0, 0.0, 0.01], gain: [0.97, 0.99, 1.03], sat: 1.08, contrast: 0.14 },
  bloom: 0.55,
  ambient: [
    { rate: 45, kind: 1, color: 0xffffff, hdr: 1.1, size: [0.06, 0.14], life: [5, 8], box: { x: 26, y: [-8, 16], z: [-16, 8] }, vel: { x: [0.6, 1.6], y: [-1.3, -0.6], z: [-0.2, 0.2] }, alpha: 0.9 },
    { rate: 6, kind: 4, color: 0xdff4ff, hdr: 2.2, size: [0.1, 0.22], life: [0.6, 1.2], box: { x: 12, y: [0, 6], z: [-3, 3] }, vel: { x: [-0.1, 0.1], y: [-0.1, 0.1] } },
  ],
  build(b) {
    const rock = procMat({ c1: 0x323c50, c2: 0x4e5a72, c3: 0x222836, rough: 0.72, scale: 0.45, bump: 1.6, strata: 3.2, cap: { color: 0xf4f8ff, amount: 0.42, rough: 0.55 } });
    const s0 = b.geo.solids[0];
    b.island(s0, rock, { depth: 10, taper: 0.45, rough: 0.7, seed: 31 });
    // glossy ice sheet on the walkable top (slippery stage)
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.78, emissive: 0x0a2a44, emissiveIntensity: 0.4 });
    b.plate(s0, ice, { h: 0.1, inset: 0.18 });
    b.rim(s0, 0x9ae4ff, { inset: 0.12, y: 0.01, hdr: 1.4, r: 0.02 });
    // icicles hanging under the ledges + crystal clusters
    const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xa8daff, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85, emissive: 0x1a4a7a, emissiveIntensity: 0.5 });
    for (const sx of [-1, 1]) {
      const c = b.mesh(crystals(40 + sx, 9, { r: [0.12, 0.3], h: [0.8, 2.6], spread: 1.0, tilt: 0.25 }), iceMat, [sx * (s0.x1 - 1.6), -0.3, 2.2]);
      c.rotation.x = Math.PI;
      b.mesh(crystals(50 + sx, 7, { r: [0.2, 0.5], h: [1.2, 3.2], spread: 1.2 }), iceMat, [sx * 11.5, -1.5, -3], 'cast');
    }
    // central frozen platform hanging from a giant icicle
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(slab(w, 0.34, 2.6, 0.06), iceMat));
      const under = new THREE.Mesh(crystals(60 + i, 12, { r: [0.1, 0.25], h: [0.4, 1.4], spread: w * 0.4, tilt: 0.2 }), iceMat); under.rotation.x = Math.PI; under.position.y = -0.3; g.add(under);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.9, 9, 7).translate(0, 4.5, 0), iceMat); spire.rotation.x = Math.PI; spire.position.set(0.3, 12.5, -1.4); g.add(spire);
      b.plat(i, g);
    });
    // snowy mountains (parallax) and a far glacier
    b.add(ridge({ z: -35, y0: -14, height: 12, width: 300, color: 0x6a7c98, seed: 13, sharp: 1.8, spikes: 0.5 }));
    b.add(ridge({ z: -70, y0: -14, height: 26, width: 380, color: 0x8ea2c0, seed: 17, sharp: 2.2 }));
    b.add(ridge({ z: -120, y0: -14, height: 44, width: 520, color: 0xb6c6dc, seed: 19, sharp: 2.4 }));
    // snow-capped peaks with real shading in the midground
    const peakMat = procMat({ c1: 0x4a5670, c2: 0x6a7690, rough: 0.8, scale: 0.12, bump: 1.4, strata: 0.8, cap: { color: 0xf8fbff, amount: 0.95, rough: 0.6 } });
    for (const [x, z, s, seed] of [[-30, -45, 1.0, 1], [26, -52, 1.3, 2], [-6, -80, 1.8, 3], [48, -70, 1.5, 4]] as const) {
      b.mesh(blob(10, 300 + seed, { squash: [1.1, 1.7, 0.8], amp: 0.45, freq: 2.2, detail: 5 }), peakMat, [x, -18, z]).scale.setScalar(s);
    }
    // pine trees on lower ledges
    const pine = merge([place(new THREE.ConeGeometry(0.9, 1.6, 9), 0, 1.6, 0), place(new THREE.ConeGeometry(0.7, 1.4, 9), 0, 2.4, 0), place(new THREE.ConeGeometry(0.45, 1.1, 9), 0, 3.1, 0), place(new THREE.CylinderGeometry(0.12, 0.16, 1, 6), 0, 0.5, 0)]);
    const pineMat = procMat({ c1: 0x1a3a32, c2: 0x24483e, rough: 0.85, scale: 2, bump: 0.6, cap: { color: 0xf0f6ff, amount: 0.65 } });
    const R = rng(77); const xf = [];
    for (let i = 0; i < 46; i++) { const x = (R() - 0.5) * 90, z = -14 - R() * 34; if (Math.abs(x) < 12 && z > -18) continue; xf.push({ p: [x, -9 + R() * 3 + (-z - 14) * 0.15, z] as [number, number, number], s: 0.8 + R() * 1.2, r: [0, R() * 6, 0] as [number, number, number] }); }
    b.scatter(pine, pineMat, xf);
    // drifting snowbanks under the stage
    b.add(fluidPlane({ kind: 'cloud', y: -10, color: 0xe8f0fa, color2: 0xffffff, z: -40, size: 320 }));
  },
};

// =====================================================================================================
export const templo: StageArt = {
  sky: { top: 0x0e4a9a, horizon: 0xd8a46e, bottom: 0xb07a48, sun: { dir: [0.35, 0.3, -1], color: 0xffd890, size: 0.014, glow: 1.0 }, clouds: { color: 0xfff0dc, amount: 0.25, height: 0.3, speed: 0.004 } },
  fog: [0xc89868, 90, 460],
  env: { top: 0x5a90d0, horizon: 0xf0c890, bottom: 0xc89860, key: 0xfff0d0, warm: 0xffc070, cool: 0x7aa0e0, intensity: 1.1 },
  envI: 0.8,
  light: { key: 0xffe4b8, keyI: 3.6, keyPos: [8, 12, 10], fill: 0x7a9ce0, fillI: 0.9, rim: 0xffb060, rimI: 3.4, rim2: 0xfff0c0, rim2I: 1.6, sky: 0xa8c8f0, ground: 0xc89060, hemiI: 0.55 },
  grade: { lift: [0.005, 0.0, 0], gain: [1.03, 0.99, 0.94], sat: 1.1, contrast: 0.14 },
  bloom: 0.65,
  ambient: [
    { rate: 14, kind: 1, color: [0xffe0a0, 0xfff0d0], hdr: 1.4, size: [0.03, 0.07], life: [4, 7], box: { x: 22, y: [-2, 10], z: [-6, 6] }, vel: { x: [0.1, 0.5], y: [-0.1, 0.2] } },
    { rate: 10, kind: 0, color: 0xe8c890, hdr: 0.9, size: [0.03, 0.05], life: [1, 2], box: { x: 26, y: [-4, 2], z: [-8, 4] }, vel: { x: [4, 7], y: [-0.2, 0.2] }, stretch: 0.25, alpha: 0.5 },
  ],
  build(b) {
    const sand = procMat({ c1: 0xc89a62, c2: 0xb07a48, c3: 0xe4bc84, rough: 0.82, scale: 0.6, bump: 1.0, strata: 5, tiles: { size: 1.1, groove: 0.035, color: 0x6a4626, axis: 'xy' } });
    const sandTop = procMat({ c1: 0xd4a86c, c2: 0xc09058, c3: 0xe8c890, rough: 0.78, scale: 0.6, bump: 0.8, tiles: { size: 1.6, groove: 0.03, color: 0x7a5232 } });
    const [s0, s1] = b.geo.solids;
    // stepped pyramid base: three tiers
    const tiers = [[0, 6.6, 0], [1.4, 7.6, -0.7], [2.8, 8.6, -1.4]] as const;
    b.mesh(new RoundedBoxGeometry(s0.x1 - s0.x0, 3, 7, 2, 0.08), [sand, sand, sandTop, sand, sand, sand], [0, -1.5, 0], 'both');
    tiers.forEach(([inset, d, dy], k) => b.mesh(new RoundedBoxGeometry(s0.x1 - s0.x0 + 2 + k * 3.2 - inset * 0, 2.4, d + k * 1.5, 2, 0.08), sand, [0, -4.2 + dy * 2.2 - k * 1.6, -0.3 * k], 'receive'));
    // raised central block (second walkable level)
    b.mesh(new RoundedBoxGeometry(s1.x1 - s1.x0, s1.top - s1.bottom + 0.4, 5.6, 2, 0.06), [sand, sand, sandTop, sand, sand, sand], [0, (s1.top + s1.bottom) / 2 - 0.2, -0.2], 'both');
    b.edge(s0.x0 + 0.1, s1.x0, 0, 3.52, 0xffd080, 1.8); b.edge(s1.x1, s0.x1 - 0.1, 0, 3.52, 0xffd080, 1.8);
    b.edge(s1.x0 + 0.1, s1.x1 - 0.1, s1.top, 2.62, 0xffd080, 1.8);
    // carved sun disc on the raised block
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 40), gold()); disc.position.set(0, 0.7, 2.62); b.add(disc);
    const rays: THREE.BufferGeometry[] = []; for (let i = 0; i < 12; i++) rays.push(place(new THREE.BoxGeometry(0.06, 0.3, 0.04), Math.cos(i / 12 * 6.283) * 0.75, 0.7 + Math.sin(i / 12 * 6.283) * 0.75, 2.62, 1, 0, 0, i / 12 * 6.283 - Math.PI / 2));
    b.mesh(merge(rays), gold());
    // floating golden-rimmed altar platform
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(slab(w, 0.4, 2.6, 0.05), sandTop));
      const trim = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, 0.1, 2.72, 2, 0.04), gold()); trim.position.y = -0.38; g.add(trim);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshPhysicalMaterial({ color: 0x40d0ff, emissive: 0x1a8acc, emissiveIntensity: 2, roughness: 0.1, clearcoat: 1 })); gem.position.set(0, -0.95, 0.4); gem.scale.y = 1.6; g.add(gem);
      b.tick((t) => { gem.rotation.y = t * 0.8; gem.position.y = -0.95 + Math.sin(t * 1.6) * 0.08; });
      b.plat(i, g);
    });
    // colonnade behind the stage
    const colG = column(0.45, 9, 16);
    const colMat = procMat({ c1: 0xd8b07a, c2: 0xc49a64, c3: 0xecc896, rough: 0.75, scale: 0.9, bump: 0.8 });
    const cols = [-13, -9.5, 9.5, 13].map((x) => ({ p: [x, -0.05, -5.5] as [number, number, number] }));
    b.scatter(colG, colMat, cols, 'both');
    b.mesh(new RoundedBoxGeometry(6.6, 0.8, 1.6, 2, 0.08), colMat, [-11.25, 9.3, -5.5], 'cast');
    b.mesh(new RoundedBoxGeometry(6.6, 0.8, 1.6, 2, 0.08), colMat, [11.25, 9.3, -5.5], 'cast');
    // broken columns in the midground
    b.scatter(column(0.6, 7, 16, 0.45), colMat, [{ p: [-20, -3, -16] }, { p: [22, -3.5, -20], r: [0, 1, 0.05] }, { p: [-30, -4, -30] }]);
    // obelisks with gold caps
    for (const [x, z] of [[-17, -12], [18, -14]] as const) {
      b.mesh(new THREE.CylinderGeometry(0.45, 0.8, 12, 4, 1).rotateY(Math.PI / 4).translate(0, 6, 0), sand, [x, -2.5, z], 'cast');
      b.mesh(new THREE.ConeGeometry(0.62, 1.2, 4).rotateY(Math.PI / 4).translate(0, 0.6, 0), gold(), [x, 9.5, z]);
    }
    // pyramids & dunes far away
    const pyrMat = procMat({ c1: 0xc89664, c2: 0xb08050, rough: 0.9, scale: 0.15, bump: 0.6, strata: 2.5 });
    for (const [x, z, s] of [[-40, -110, 30], [-5, -150, 44], [50, -120, 26]] as const) b.mesh(new THREE.ConeGeometry(s, s * 0.75, 4).rotateY(Math.PI / 4 + 0.2).translate(0, s * 0.375, 0), pyrMat, [x, -14, z]);
    b.add(ridge({ z: -60, y0: -15, height: 8, width: 360, color: 0xc8925a, seed: 23, sharp: 0.3 }));
    b.add(ridge({ z: -90, y0: -15, height: 12, width: 420, color: 0xd8a870, seed: 29, sharp: 0.3 }));
    // sand sea below
    const dunes = procMat({ c1: 0xd8a66a, c2: 0xc48e52, rough: 0.9, scale: 0.25, bump: 2.0 });
    const dg = new THREE.PlaneGeometry(400, 240, 120, 60); dg.rotateX(-Math.PI / 2);
    const pos = dg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, Math.sin(x * 0.08 + z * 0.05) * 1.6 + Math.sin(x * 0.21 - z * 0.13) * 0.6); }
    dg.computeVertexNormals();
    b.mesh(dg, dunes, [0, -14, -60]);
    // light shafts through the colonnade
    for (const x of [-11, 11]) { const s = shaft(0xffe0a0, 22, 0.6, 3.2, 0.08); s.position.set(x, 14, -3); s.rotation.z = x > 0 ? -0.35 : 0.35; b.add(s); }
  },
};

// =====================================================================================================
export const catedral: StageArt = {
  sky: { top: 0x080a18, horizon: 0x2c2848, bottom: 0x100e1a, sun: { dir: [-0.4, 0.5, -1], color: 0xc8d8ff, size: 0.014, glow: 0.8 }, stars: 0.7, clouds: { color: 0x2a2a44, amount: 0.6, height: 0.15, speed: 0.006 } },
  fog: [0x1e1c30, 26, 150],
  env: { top: 0x2a2a4a, horizon: 0x4a4060, bottom: 0x18141e, key: 0xc8d4ff, warm: 0xff70c0, cool: 0x60c0ff, intensity: 0.9 },
  envI: 0.9,
  light: { key: 0xbcd0ff, keyI: 2.7, keyPos: [-7, 14, 8], fill: 0x5a3a80, fillI: 0.8, rim: 0xff5ab8, rimI: 3.8, rim2: 0x50d0ff, rim2I: 3.0, sky: 0x4a4a78, ground: 0x1a1420, hemiI: 0.45 },
  grade: { lift: [0.005, 0.0, 0.02], gain: [0.98, 0.98, 1.06], sat: 1.08, contrast: 0.12 },
  bloom: 1.2,
  ambient: [
    { rate: 60, kind: 0, color: 0xd8e0f0, hdr: 1.0, size: [0.02, 0.035], life: [0.8, 1.4], box: { x: 24, y: [8, 18], z: [-12, 6] }, vel: { x: [-0.6, -0.2], y: [-16, -11] }, stretch: 0.05, alpha: 0.55 },
    { rate: 10, kind: 1, color: [0xffb0e0, 0xa0e0ff], hdr: 1.8, size: [0.04, 0.08], life: [4, 7], box: { x: 18, y: [0, 10], z: [-8, 2] }, vel: { x: [-0.1, 0.2], y: [-0.1, 0.15] } },
  ],
  build(b) {
    const stone = procMat({ c1: 0x4a4656, c2: 0x3a3646, c3: 0x5e566a, rough: 0.5, scale: 0.7, bump: 1.2, wet: 0.65, tiles: { size: 0.9, groove: 0.05, color: 0x16141c, aspect: 1.8 } });
    const s0 = b.geo.solids[0];
    b.island(s0, stone, { depth: 8, taper: 0.4, rough: 0.35, seed: 41 });
    // checkered nave floor (polished)
    const floor = procMat({ c1: 0x2a2632, c2: 0x6a6276, rough: 0.18, scale: 0.4, bump: 0.3, clearcoat: 0.8, wet: 0.5, tiles: { size: 1.2, groove: 0.02, color: 0x0e0c12 } });
    b.plate(s0, floor, { h: 0.12, inset: 0.2 });
    b.rim(s0, 0xc8b0ff, { inset: 0.14, y: 0.01, hdr: 1.2, r: 0.02 });
    // moving balconies with balustrades
    const baluster = lathe([[0.08, 0], [0.12, 0.06], [0.07, 0.15], [0.13, 0.35], [0.06, 0.55], [0.1, 0.62], [0.1, 0.66], [0, 0.66]], 10);
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(slab(w, 0.36, 2.6, 0.05), stone));
      const bs: THREE.BufferGeometry[] = []; const n = Math.floor(w / 0.38);
      for (let k = 0; k <= n; k++) bs.push(place(baluster, -w / 2 + 0.15 + k * (w - 0.3) / n, 0, -1.1));
      g.add(new THREE.Mesh(merge(bs), stone));
      const rail = new THREE.Mesh(new RoundedBoxGeometry(w, 0.1, 0.24, 2, 0.04), stone); rail.position.set(0, 0.7, -1.1); g.add(rail);
      const corbel = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 4).rotateY(Math.PI / 4).rotateX(Math.PI).translate(0, -1.2, 0), stone); corbel.scale.set(w * 0.4, 1, 1.1); g.add(corbel);
      b.plat(i, g);
    });
    // nave arcade behind the stage
    const archG = gothicArch(3.2, 7.4, 0.5, 1.0);
    const xs = [-19.5, -14.5, -9.5, -4.75, 0, 4.75, 9.5, 14.5, 19.5];
    b.scatter(archG, stone, xs.map((x) => ({ p: [x, -0.1, -8] as [number, number, number] })), 'both');
    b.scatter(column(0.42, 7.6, 12), stone, xs.map((x) => ({ p: [x + 2.4, -0.1, -8] as [number, number, number] })), 'cast');
    // upper clerestory arches further back
    b.scatter(gothicArch(2.6, 6, 0.4, 0.8), stone, [-21, -14, -7, 0, 7, 14, 21].map((x) => ({ p: [x, 9, -14] as [number, number, number] })));
    // giant rose window with stained glass (emissive canvas texture)
    const roseTex = canvasTex(512, 512, (x) => {
      x.fillStyle = '#060410'; x.fillRect(0, 0, 512, 512);
      const cols = ['#ff3aa0', '#3ac8ff', '#ffc040', '#9a50ff', '#40ff9a', '#ff6040'];
      for (let ring = 5; ring >= 1; ring--) {
        const n = ring * 8;
        for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, ring * 46, (i / n) * 6.283, ((i + 1) / n) * 6.283); x.closePath(); x.fillStyle = cols[(i + ring) % cols.length]; x.fill(); x.strokeStyle = '#0a0812'; x.lineWidth = 5; x.stroke(); }
      }
      x.beginPath(); x.arc(256, 256, 30, 0, 6.283); x.fillStyle = '#fff0c0'; x.fill();
    });
    const rose = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshBasicMaterial({ map: roseTex, color: new THREE.Color(1.7, 1.7, 1.7), fog: false }));
    rose.position.set(0, 16, -40); b.add(rose);
    const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(9.3, 0.7, 12, 64), stone); roseFrame.position.copy(rose.position); b.add(roseFrame);
    const rg = glow(0xffa0e0, 34, 0.6, 0.6); rg.position.set(0, 16, -39); b.add(rg);
    // coloured light shafts from the rose window to the floor
    for (const [x, c, rz] of [[-3, 0xff60c0, 0.25], [0, 0xffe0a0, 0], [3, 0x60d0ff, -0.25]] as const) { const s = shaft(c, 40, 1.2, 4.5, 0.07); s.position.set(x, 16, -38); s.rotation.set(-0.9, 0, rz); b.add(s); }
    // ruined walls / towers far back
    b.add(ridge({ z: -60, y0: -12, height: 26, width: 320, color: 0x1c1a2c, seed: 43, spikes: 2.6, sharp: 0.4, flat: 0.5 }));
    b.add(ridge({ z: -100, y0: -12, height: 36, width: 420, color: 0x2a2840, seed: 47, spikes: 3.2, flat: 0.4 }));
    // mercury pool below
    b.add(fluidPlane({ kind: 'mercury', y: -9, color: 0xb8c0d0, color2: 0x8890a8, z: -40, size: 300 }));
    // candles: rows of warm glows on the arcade bases
    for (const x of xs) { const c = glow(0xffb060, 0.7, 1.6); c.position.set(x + 2.4, 0.4, -7.2); b.add(c); }
  },
};

// =====================================================================================================
export const dojo: StageArt = {
  sky: { top: 0x2a2058, horizon: 0xf08a5a, bottom: 0xe8a07a, sun: { dir: [0.6, 0.12, -1], color: 0xffb070, size: 0.035, glow: 2.4 }, clouds: { color: 0xffb8b0, amount: 0.45, height: 0.18, speed: 0.006 } },
  fog: [0xc88078, 55, 280],
  env: { top: 0x6a5aa0, horizon: 0xffb090, bottom: 0x8a6a6a, key: 0xffd0a0, warm: 0xff9a70, cool: 0x8a80d0, intensity: 1.0 },
  envI: 0.8,
  light: { key: 0xffcc98, keyI: 3.2, keyPos: [10, 9, 8], fill: 0x7a78d0, fillI: 1.0, rim: 0xff8aa8, rimI: 3.6, rim2: 0xffd0a0, rim2I: 2.0, sky: 0x9a88c8, ground: 0x5a4a3a, hemiI: 0.5 },
  grade: { lift: [0.005, 0.0, 0.01], gain: [1.04, 0.98, 0.98], sat: 1.12, contrast: 0.14 },
  bloom: 0.75,
  ambient: [
    { rate: 18, kind: 3, color: [0xffb6cc, 0xffd0dc, 0xff94b4], hdr: 1.0, size: [0.08, 0.14], life: [5, 8], box: { x: 24, y: [2, 16], z: [-10, 6] }, vel: { x: [0.4, 1.2], y: [-0.8, -0.3], z: [-0.2, 0.2] }, spin: 3 },
    { rate: 6, kind: 1, color: 0xffe0a0, hdr: 2, size: [0.03, 0.06], life: [3, 5], box: { x: 20, y: [0, 8], z: [-6, 4] }, vel: { x: [-0.1, 0.1], y: [0.05, 0.2] } },
  ],
  build(b) {
    const stone = procMat({ c1: 0x5a5660, c2: 0x6e6a70, c3: 0x48443e, rough: 0.8, scale: 0.6, bump: 1.4, cap: { color: 0x5a7a34, amount: 0.75, rough: 0.9 } });
    const s0 = b.geo.solids[0];
    b.island(s0, stone, { depth: 8, taper: 0.45, rough: 0.55, seed: 51, top: -0.3 });
    // wooden engawa deck
    const wood = procMat({ c1: 0x7a4a2a, c2: 0x5a321c, c3: 0x9a6438, rough: 0.55, scale: 1.4, bump: 0.6, tiles: { size: 3, groove: 0.012, color: 0x2a160a, aspect: 12 }, clearcoat: 0.3 });
    b.plate(s0, wood, { h: 0.34, inset: 0.1, p: 6 });
    const lacquer = new THREE.MeshPhysicalMaterial({ color: 0xa01a14, roughness: 0.3, clearcoat: 0.8 });
    b.rim(s0, 0x6a1008, { inset: 0.12, y: -0.36, hdr: 1, r: 0.09, p: 6 });
    // tiled gable roofs (side platforms) on lacquered pillars, wooden bridge on top
    const tileMat = procMat({ c1: 0x2a3446, c2: 0x3a4660, rough: 0.45, metal: 0.2, scale: 1.2, bump: 1.2, tiles: { size: 0.32, groove: 0.1, color: 0x10141c, axis: 'xy', aspect: 0.5 }, clearcoat: 0.5 });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      if (p.y > 5) { // bridge
        const deck = new THREE.Mesh(new RoundedBoxGeometry(w, 0.22, 2.0, 2, 0.05).translate(0, -0.11, 0), wood); g.add(deck);
        for (const z of [-0.9]) { const rail = new THREE.Mesh(new RoundedBoxGeometry(w + 0.3, 0.12, 0.12, 2, 0.04), lacquer); rail.position.set(0, 0.75, z); g.add(rail); for (const x of [-w / 2, 0, w / 2]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), lacquer); post.position.set(x, 0.38, z); g.add(post); } }
        b.plat(i, g); return;
      }
      const roof = new THREE.Shape(); const D = 1.7;
      roof.moveTo(-D, -0.5); roof.quadraticCurveTo(-D * 0.5, -0.3, 0, 0); roof.quadraticCurveTo(D * 0.5, -0.3, D, -0.5); roof.lineTo(D, -0.62); roof.quadraticCurveTo(D * 0.5, -0.45, 0, -0.18); roof.quadraticCurveTo(-D * 0.5, -0.45, -D, -0.62); roof.closePath();
      const rg = new THREE.ExtrudeGeometry(roof, { depth: w + 0.6, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 10 });
      rg.rotateY(Math.PI / 2); rg.translate(-(w + 0.6) / 2, 0, 0);
      g.add(new THREE.Mesh(rg, tileMat));
      const ridgeBeam = new THREE.Mesh(new RoundedBoxGeometry(w + 0.8, 0.16, 0.3, 2, 0.05), new THREE.MeshPhysicalMaterial({ color: 0x1a1e28, roughness: 0.4 })); ridgeBeam.position.y = -0.02; g.add(ridgeBeam);
      for (const sx of [-1, 1]) {
        const curl = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0xd8b060, metalness: 1, roughness: 0.3 })); curl.position.set(sx * (w / 2 + 0.4), 0.15, 0); curl.rotation.y = Math.PI / 2; g.add(curl);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, p.y + 0.4, 10), lacquer); post.position.set(sx * (w / 2 - 0.2), -(p.y + 0.4) / 2 - 0.15, -1.3); g.add(post);
      }
      const lantern = new THREE.Mesh(lathe([[0, -0.3], [0.18, -0.25], [0.24, 0], [0.18, 0.25], [0, 0.3]], 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a50).multiplyScalar(2.2) }));
      lantern.position.set(0, -0.95, 1.2); g.add(lantern);
      const lg = glow(0xff9040, 1.6, 1.4); lg.position.copy(lantern.position); g.add(lg);
      b.tick((t) => { lantern.rotation.z = Math.sin(t * 1.3 + i) * 0.08; });
      b.plat(i, g);
    });
    // giant bonsai behind the stage
    const bark = procMat({ c1: 0x4a3426, c2: 0x6a4a34, c3: 0x2a1c14, rough: 0.85, scale: 2.2, bump: 2.2, strata: 8 });
    const tree = branches(9, { len: 7, r: 1.0, depth: 3, spread: 1.6, up: 0.15, split: 2 });
    b.mesh(tree.geo, bark, [-11, -9, -20]).scale.set(1.2, 1.0, 1.0);
    const leafMat = procMat({ c1: 0xff9ab8, c2: 0xffc4d4, c3: 0xe86a96, rough: 0.8, scale: 1.4, bump: 1.6 });
    const leaves = tree.tips.map((t, k) => ({ p: [-11 + t.x * 1.2, -9 + t.y, -20 + t.z] as [number, number, number], s: 1.6 + (k % 3) * 0.5 }));
    b.scatter(blob(1.4, 61, { amp: 0.4, squash: [1.3, 0.7, 1] }), leafMat, leaves);
    // pagoda towers far away
    const pag = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = 1 - k * 0.15;
      const roofG = new THREE.ConeGeometry(4.2 * s, 1.4, 4, 1, true).rotateY(Math.PI / 4); const r = new THREE.Mesh(roofG, tileMat); r.position.y = k * 3 + 2.6; pag.add(r);
      const body = new THREE.Mesh(new THREE.BoxGeometry(4 * s, 2.4, 4 * s), lacquer); body.position.y = k * 3 + 1.2; pag.add(body);
    }
    pag.position.set(24, -8, -50); pag.scale.setScalar(1.5); b.add(pag);
    const pag2 = pag.clone(); pag2.position.set(-40, -10, -80); pag2.scale.setScalar(1.8); b.add(pag2);
    b.add(ridge({ z: -60, y0: -14, height: 20, width: 340, color: 0x6a4a78, seed: 53, sharp: 1.2 }));
    b.add(ridge({ z: -110, y0: -14, height: 34, width: 460, color: 0x9a6a88, seed: 57, sharp: 1.4 }));
    // cloud sea below
    b.add(fluidPlane({ kind: 'cloud', y: -9, color: 0xffb8a8, color2: 0xfff0e0, z: -40, size: 320 }));
    // stone lanterns on the deck corners
    const tor = merge([place(new THREE.CylinderGeometry(0.12, 0.18, 0.8, 8), 0, 0.4, 0), place(new THREE.BoxGeometry(0.5, 0.35, 0.5), 0, 0.95, 0), place(new THREE.ConeGeometry(0.5, 0.35, 4).rotateY(Math.PI / 4), 0, 1.3, 0)]);
    for (const x of [-7.6, 7.6]) { b.mesh(tor, stone, [x, 0, -2.6], 'cast'); const l = glow(0xffb060, 1.2, 2); l.position.set(x, 0.95, -2.3); b.add(l); }
  },
};

export { tube };
