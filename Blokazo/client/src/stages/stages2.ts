// Stage art 6–10: Arrecife Abisal, Servidor Corrupto, Gran Carpa, Bosque Champiñón, Estación Orbital Cometa.
import * as THREE from 'three';
import { procMat, fluidPlane, ridge, slab, rng, squircle, NOISE_GLSL } from './kit.ts';
import type { Solid } from '@shared/sim/stage.ts';

/** Hazard band wrapped around a superellipse top (just below the rim). */
function floatIslandBand(s: Solid, p: number) {
  const hw = (s.x1 - s.x0) / 2 + 0.05, hz = 3.75, N = 128, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) { const [x, z] = squircle(hw, hz, p, (j / N) * Math.PI * 2); for (const y of [-0.06, -0.3]) { pos.push(x + (s.x0 + s.x1) / 2, y, z); uv.push(j / N * 24, y > -0.1 ? 1 : 0); } }
  for (let j = 0; j < N; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
import { blob, branches, canvasTex, glow, lathe, merge, place, shaft, tube, RoundedBoxGeometry } from './props.ts';
import type { StageArt, Builder } from './builder.ts';

const emissive = (c: number, k = 2.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

// =====================================================================================================
export const arrecife: StageArt = {
  sky: { top: 0x0a4a6a, horizon: 0x06344c, bottom: 0x021420, sun: { dir: [0.2, 1, -0.3], color: 0x9af0ff, size: 0.0, glow: 1.2 } },
  fog: [0x0a3c56, 14, 105],
  env: { top: 0x3aa0c0, horizon: 0x1a5a78, bottom: 0x06202c, key: 0xa0f0ff, warm: 0xff9a8a, cool: 0x40c0e0, intensity: 0.9 },
  envI: 0.8,
  light: { key: 0xa8ecff, keyI: 2.8, keyPos: [2, 16, 6], fill: 0x2a50b0, fillI: 0.9, rim: 0x40ffd0, rimI: 3.2, rim2: 0xff8aa8, rim2I: 1.8, sky: 0x3a9ac0, ground: 0x0a2030, hemiI: 0.6 },
  grade: { lift: [0, 0.01, 0.02], gain: [0.94, 1.02, 1.04], sat: 1.12, contrast: 0.06 },
  bloom: 1.1,
  ambient: [
    { rate: 16, kind: 5, color: 0xc8f4ff, hdr: 1.2, size: [0.08, 0.2], life: [3, 6], box: { x: 22, y: [-10, 4], z: [-10, 5] }, vel: { x: [-0.2, 0.2], y: [1.0, 2.2] }, alpha: 0.8 },
    { rate: 26, kind: 1, color: [0x80ffe0, 0xa0d8ff], hdr: 1.6, size: [0.025, 0.06], life: [5, 9], box: { x: 24, y: [-6, 14], z: [-14, 6] }, vel: { x: [-0.15, 0.15], y: [-0.1, 0.12] } },
  ],
  build(b) {
    const coral = procMat({ c1: 0x5a4458, c2: 0x7a5462, c3: 0xc8806e, rough: 0.75, scale: 0.8, bump: 2.0, cap: { color: 0xa85a72, amount: 0.4, rough: 0.8 } });
    const s0 = b.geo.solids[0];
    b.island(s0, coral, { depth: 9, taper: 0.45, rough: 0.8, seed: 61 });
    const sandTop = procMat({ c1: 0x7a6a5a, c2: 0x5e5248, c3: 0x9a8670, rough: 0.9, scale: 1.2, bump: 1.4 });
    b.plate(s0, sandTop, { h: 0.1, inset: 0.3 });
    // coral shelves; the moving one is a giant clam
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xf0d8e8, roughness: 0.25, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, sheen: 0.5, sheenColor: new THREE.Color(0x80d0ff) });
    const anem = (c: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: 0.5 });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      if (p.period) {
        g.add(new THREE.Mesh(slab(w, 0.3, 2.4, 0.08), shell));
        const ribs: THREE.BufferGeometry[] = []; for (let k = 0; k < 9; k++) ribs.push(place(new THREE.CylinderGeometry(0.05, 0.12, 1.4, 6), -w / 2 + 0.2 + k * (w - 0.4) / 8, -0.55, 0.6, 1, 0, 0.5, 0));
        g.add(new THREE.Mesh(merge(ribs), shell));
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 1, iridescence: 1, emissive: 0x406080, emissiveIntensity: 0.6 })); pearl.position.set(0, -0.5, 1.2); g.add(pearl);
      } else {
        g.add(new THREE.Mesh(slab(w, 0.34, 2.6, 0.08), coral));
        const under = new THREE.Mesh(blob(w * 0.45, 70 + i, { squash: [1.2, 0.5, 0.6], amp: 0.4 }), coral); under.position.y = -0.5; g.add(under);
        for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), anem([0xff6aa0, 0x6affd8, 0xffc04a][k])); a.position.set(-w / 3 + k * w / 3, -0.25, 1.25); g.add(a); }
      }
      b.plat(i, g);
    });
    // tube corals & branching corals around the stage
    const tubeMat = procMat({ c1: 0xe8704a, c2: 0xff9a6a, rough: 0.6, scale: 3, bump: 1.2 });
    const purple = procMat({ c1: 0x8a4ac8, c2: 0xc87aff, rough: 0.6, scale: 2, bump: 1.6 });
    const tubes: THREE.BufferGeometry[] = [];
    const R = rng(9);
    for (let i = 0; i < 7; i++) tubes.push(place(new THREE.CylinderGeometry(0.22, 0.18, 1 + R() * 1.4, 12, 1, true).translate(0, 0.6, 0), (R() - 0.5) * 1.6, 0, (R() - 0.5) * 0.8, 1, 0, (R() - 0.5) * 0.4, (R() - 0.5) * 0.4));
    const tubeG = merge(tubes);
    b.mesh(tubeG, tubeMat, [-6.8, -0.1, -2.6], 'cast');
    b.mesh(tubeG, tubeMat, [11, -2.5, -5]).scale.setScalar(1.6);
    const br = branches(5, { len: 1.6, r: 0.16, depth: 3, spread: 1.3, up: 0.6 });
    b.mesh(br.geo, purple, [6.2, -0.1, -2.8], 'cast');
    b.mesh(br.geo, purple, [-12, -3, -7]).scale.setScalar(2.2);
    // kelp forests (swaying ribbons) — instanced, animated via a vertex shader
    const kelpMat = new THREE.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x0a2a14 });
    const kelpU = { uTime: { value: 0 } };
    kelpMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = kelpU.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * 0.3 + instanceMatrix[3].z * 0.2; transformed.x += sin(uTime * 0.9 + position.y * 0.35 + ph) * position.y * 0.08;'); };
    kelpMat.userData.uniforms = kelpU;
    const kelpG = new THREE.PlaneGeometry(0.7, 22, 1, 24).translate(0, 11, 0);
    const kx = []; for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 80, z = -8 - R() * 40; if (Math.abs(x) < 11 && z > -12) continue; kx.push({ p: [x, -14, z] as [number, number, number], s: [1, 0.6 + R() * 0.7, 1] as [number, number, number], r: [0, R() * 3, 0] as [number, number, number] }); }
    b.scatter(kelpG, kelpMat, kx);
    // rocky reef walls in the background
    b.add(ridge({ z: -30, y0: -14, height: 10, width: 300, color: 0x0a3044, seed: 63, sharp: 1.4, spikes: 1.2 }));
    b.add(ridge({ z: -60, y0: -14, height: 18, width: 380, color: 0x0c3a52, seed: 67, sharp: 1.6, spikes: 0.8 }));
    // seafloor
    const sand = procMat({ c1: 0x4a6a6a, c2: 0x6a8a80, rough: 0.9, scale: 0.4, bump: 1.6 });
    b.mesh(new THREE.PlaneGeometry(300, 200).rotateX(-Math.PI / 2), sand, [0, -14, -50]);
    // god rays from the surface
    for (const [x, z, rz] of [[-14, -10, 0.2], [-4, -18, 0.1], [8, -12, -0.05], [18, -22, -0.18], [2, -30, 0.05]] as const) { const s = shaft(0x80e8ff, 40, 0.8, 3.6, 0.09); s.position.set(x, 26, z); s.rotation.z = rz; b.add(s); }
    // the lantern whale drifting across the far background
    const whale = new THREE.Group();
    const body = new THREE.Mesh(blob(6, 71, { squash: [2.6, 0.9, 1], amp: 0.12, detail: 4 }), new THREE.MeshStandardMaterial({ color: 0x0c2c40, roughness: 0.6, fog: true }));
    whale.add(body);
    const lamp = glow(0x9affe8, 8, 2); lamp.position.set(17, 4, 2); whale.add(lamp);
    whale.position.set(-80, 6, -70); b.add(whale);
    b.tick((t) => { const k = ((t * 1.4) % 220) - 110; whale.position.x = k; whale.position.y = 6 + Math.sin(t * 0.3) * 2; whale.rotation.z = Math.sin(t * 0.3 + 1) * 0.04; });
  },
};

// =====================================================================================================
function gridMat(c: number, cell: number) {
  return new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(c) }, uCell: { value: cell }, uT: { value: 0 } }]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
uniform vec3 uC; uniform float uCell, uT; varying vec3 vW;
void main(){ vec2 q = vW.xz / uCell; vec2 g = abs(fract(q) - 0.5); float l = smoothstep(0.47, 0.5, max(g.x, g.y));
  float pulse = smoothstep(0.96, 1.0, sin(vW.z * 0.15 + uT * 2.0)) * 2.0; gl_FragColor = vec4(uC * (l * (0.8 + pulse)), 1.0);
  #include <fog_fragment>
}`,
  });
}
export const servidor: StageArt = {
  sky: { top: 0x04030c, horizon: 0x240a3a, bottom: 0x06020c, stars: 0.5, nebula: { a: 0xff2aa0, b: 0x2ac8ff, amount: 0.35 } },
  fog: [0x0e0620, 22, 140],
  env: { top: 0x1a0a3a, horizon: 0x3a1a5a, bottom: 0x05020a, key: 0xc8c0ff, warm: 0xff40c0, cool: 0x40e0ff, intensity: 0.9 },
  envI: 0.9,
  light: { key: 0xc8ccff, keyI: 2.5, keyPos: [5, 14, 10], fill: 0x5a2aa0, fillI: 0.9, rim: 0xff3ac0, rimI: 4.2, rim2: 0x3ae0ff, rim2I: 3.6, sky: 0x3a2a7a, ground: 0x0a0418, hemiI: 0.45 },
  grade: { lift: [0.005, 0, 0.015], gain: [1.0, 0.98, 1.05], sat: 1.15, contrast: 0.14 },
  bloom: 1.35,
  ambient: [
    { rate: 22, kind: 3, color: [0x40e8ff, 0xff40c8, 0xa0ffea], hdr: 2.4, size: [0.05, 0.1], life: [2, 4], box: { x: 24, y: [-10, 8], z: [-12, 4] }, vel: { x: [-0.1, 0.1], y: [0.6, 1.8] } },
    { rate: 30, kind: 0, color: 0x3affb0, hdr: 1.6, size: [0.02, 0.04], life: [1.2, 2], box: { x: 30, y: [14, 20], z: [-30, -8] }, vel: { x: [0, 0], y: [-10, -6] }, stretch: 0.08, alpha: 0.6 },
  ],
  build(b) {
    const hull = procMat({ c1: 0x14161f, c2: 0x1c1e2a, c3: 0x262838, metal: 0.75, rough: 0.32, scale: 0.9, bump: 0.5, tiles: { size: 1.0, groove: 0.03, color: 0x05060a, glow: 0x30d8ff, glowI: 1.1 } });
    const s0 = b.geo.solids[0];
    b.island(s0, hull, { depth: 6, taper: 0.62, rough: 0.0, seed: 71, pTop: 6, rows: 12 });
    b.rim(s0, 0xff3ac8, { y: 0.0, hdr: 2.6, r: 0.035, p: 6 });
    // holographic glass panels with neon frames
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x40c8ff, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0, emissive: 0x1a6aa0, emissiveIntensity: 1.2, depthWrite: false });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.16, 2.4, 2, 0.05).translate(0, -0.08, 0), glass));
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.04, 0.04), emissive(i === 1 ? 0xff40c8 : 0x40e8ff, 3)); frame.position.set(0, -0.02, 1.22); g.add(frame);
      const frame2 = frame.clone(); frame2.position.z = -1.22; g.add(frame2);
      const scan = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x40e8ff).multiplyScalar(0.8), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      scan.position.set(0, -0.4, 0); scan.rotation.x = Math.PI / 2; g.add(scan);
      b.tick((t) => { scan.position.y = -0.3 - ((t * 0.8 + i * 0.3) % 1) * 1.6; (scan.material as THREE.MeshBasicMaterial).opacity = 0.25 * (1 - ((t * 0.8 + i * 0.3) % 1)); });
      b.plat(i, g);
    });
    // server towers with blinking LED strips
    const towerMat = procMat({ c1: 0x101219, c2: 0x181a24, metal: 0.8, rough: 0.35, scale: 1.4, bump: 0.4, tiles: { size: 0.5, groove: 0.04, color: 0x040508, axis: 'xy' } });
    const towerG = new RoundedBoxGeometry(2.4, 16, 2.4, 2, 0.12).translate(0, 8, 0);
    const R = rng(13); const tx = [];
    const ledsXf: { p: [number, number, number]; s: [number, number, number]; c: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const x = (R() - 0.5) * 90, z = -10 - R() * 50; if (Math.abs(x) < 12 && z > -16) continue;
      const h = 0.6 + R() * 1.0; tx.push({ p: [x, -14, z] as [number, number, number], s: [1, h, 1] as [number, number, number] });
      for (let k = 0; k < 10; k++) ledsXf.push({ p: [x + (R() - 0.5) * 1.6, -14 + 1 + R() * 15 * h, z + 1.22], s: [0.3 + R() * 0.6, 0.06, 0.02], c: R() < 0.5 ? 0x40e8ff : R() < 0.5 ? 0xff40c8 : 0x60ffa0 });
    }
    b.scatter(towerG, towerMat, tx);
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) });
    const leds = b.scatter(new THREE.BoxGeometry(1, 1, 1), ledMat, ledsXf);
    // blink: rewrite a few LED colours each tick
    const cols = ledsXf.map((l) => new THREE.Color(l.c).multiplyScalar(1));
    b.tick((t) => { for (let k = 0; k < 6; k++) { const j = (Math.random() * cols.length) | 0; leds.setColorAt(j, Math.random() < 0.3 ? new THREE.Color(0.05, 0.05, 0.08) : cols[j]); } leds.instanceColor!.needsUpdate = true; void t; });
    // data cables from the stage down into the void
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1c26, metalness: 0.6, roughness: 0.4 });
    for (const [x, z] of [[-5, -2], [4, -2.6], [0, -2.2]] as const) b.mesh(tube([new THREE.Vector3(x, -3, z), new THREE.Vector3(x * 1.4, -8, z - 4), new THREE.Vector3(x * 2.2, -14, z - 10)], 0.25, 0.35, 24, 8), cableMat);
    // floating holo-ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(14, 0.12, 8, 120), emissive(0x40e8ff, 2.2)); ring.position.set(0, 8, -32); ring.rotation.x = 0.25; b.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(10, 0.07, 8, 100), emissive(0xff40c8, 2.2)); ring2.position.copy(ring.position); b.add(ring2);
    b.tick((t) => { ring.rotation.z = t * 0.1; ring2.rotation.z = -t * 0.16; ring2.rotation.y = Math.sin(t * 0.3) * 0.3; });
    // infinite neon grid floor
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2), gridMat(0x8a2aff, 2.5)); grid.position.set(0, -14, -60); b.add(grid);
    b.add(fluidPlane({ kind: 'void', y: -14.05, color: 0x0a0418, z: -60, size: 400 }));
    b.add(ridge({ z: -80, y0: -14, height: 22, width: 400, color: 0x140a28, seed: 73, spikes: 4, sharp: 0.1, flat: 0.3, detail: 2 }));
  },
};

// =====================================================================================================
export const carpa: StageArt = {
  sky: { top: 0x12060c, horizon: 0x3a1420, bottom: 0x0c0408 },
  fog: [0x2a0e18, 30, 150],
  env: { top: 0x3a1420, horizon: 0x8a3a3a, bottom: 0x1a0a0a, key: 0xffe0b0, warm: 0xff6040, cool: 0x8060ff, intensity: 0.9 },
  envI: 0.8,
  light: { key: 0xffe4c0, keyI: 3.4, keyPos: [3, 16, 10], fill: 0x7050c0, fillI: 0.9, rim: 0xff4a6a, rimI: 3.6, rim2: 0xffc040, rim2I: 2.6, sky: 0x8a4a5a, ground: 0x3a1a14, hemiI: 0.45 },
  grade: { lift: [0.01, 0.0, 0.0], gain: [1.05, 0.99, 0.96], sat: 1.15, contrast: 0.1 },
  bloom: 1.15,
  ambient: [
    { rate: 26, kind: 3, color: [0xff4a6a, 0xffd040, 0x40c8ff, 0x6aff8a, 0xffffff], hdr: 1.3, size: [0.08, 0.13], life: [4, 7], box: { x: 18, y: [8, 16], z: [-6, 4] }, vel: { x: [-0.4, 0.4], y: [-1.4, -0.7] }, spin: 6, drag: 0.1 },
    { rate: 10, kind: 1, color: 0xfff0d0, hdr: 1.2, size: [0.03, 0.06], life: [4, 7], box: { x: 14, y: [1, 12], z: [-4, 2] }, vel: { x: [-0.1, 0.1], y: [-0.05, 0.1] }, alpha: 0.6 },
  ],
  build(b) {
    const s0 = b.geo.solids[0];
    const W = (s0.x1 - s0.x0) / 2;
    // circus ring: elliptical drum with diamond-pattern skirt and gold rim
    const skirt = canvasTex(1024, 128, (x) => {
      x.fillStyle = '#b01828'; x.fillRect(0, 0, 1024, 128);
      for (let i = 0; i < 32; i++) { x.beginPath(); x.moveTo(i * 32 + 16, 14); x.lineTo(i * 32 + 30, 64); x.lineTo(i * 32 + 16, 114); x.lineTo(i * 32 + 2, 64); x.closePath(); x.fillStyle = i % 2 ? '#f4d070' : '#fff4e0'; x.fill(); }
      x.fillStyle = '#e8b040'; x.fillRect(0, 0, 1024, 8); x.fillRect(0, 120, 1024, 8);
    }, [3, 1]);
    const sideMat = new THREE.MeshPhysicalMaterial({ map: skirt, roughness: 0.5, clearcoat: 0.6, sheen: 0.5 });
    const topMat = procMat({ c1: 0xb08a5a, c2: 0x9a744a, c3: 0xc8a070, rough: 0.9, scale: 1.2, bump: 0.8 });
    const ringG = new THREE.CylinderGeometry(W + 0.1, W + 0.5, 3, 96, 1, false);
    const ringM = new THREE.Mesh(ringG, [sideMat, topMat, topMat]); ringM.scale.z = 0.4; ringM.position.y = -1.5; b.add(ringM, 'both');
    const rim = new THREE.Mesh(new THREE.TorusGeometry(W + 0.1, 0.16, 10, 128), new THREE.MeshPhysicalMaterial({ color: 0xf0c050, metalness: 1, roughness: 0.25 }));
    rim.rotation.x = Math.PI / 2; rim.scale.y = 0.4; rim.position.y = -0.04; b.add(rim, 'cast');
    const inner = new THREE.Mesh(new THREE.RingGeometry(W * 0.6, W * 0.62, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd070).multiplyScalar(0.9) })); inner.scale.z = 0.4; inner.position.y = 0.01; b.add(inner);
    // trapeze platform hanging from ropes
    const plank = new THREE.MeshPhysicalMaterial({ color: 0x8a2030, roughness: 0.4, clearcoat: 0.7 });
    const rope = new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.9 });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.24, 1.4, 2, 0.08).translate(0, -0.12, 0), plank));
      const trimG = new THREE.Mesh(new RoundedBoxGeometry(w + 0.1, 0.06, 1.5, 2, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xf0c050, metalness: 1, roughness: 0.25 })); trimG.position.y = -0.24; g.add(trimG);
      for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 14, 6).translate(0, 7, 0), rope); r.position.set(sx * (w / 2 - 0.15), 0, -0.4); g.add(r); }
      b.plat(i, g);
    });
    // tent: striped walls and conical roof
    const stripes = canvasTex(1024, 64, (x) => { for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#a8141e' : '#f0e2c8'; x.fillRect(i * 32, 0, 32, 64); } }, [4, 1]);
    const wallMat = new THREE.MeshStandardMaterial({ map: stripes, color: 0x6a5a5a, roughness: 0.85, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 40, 96, 1, true), wallMat); wall.position.set(0, 6, -20); b.add(wall);
    const roofG = new THREE.ConeGeometry(60, 34, 96, 1, true); const roof = new THREE.Mesh(roofG, wallMat); roof.position.set(0, 43, -20); b.add(roof);
    // bleachers with a crowd of silhouettes
    const seatMat = procMat({ c1: 0x3a1a20, c2: 0x4a2228, rough: 0.8, scale: 1, bump: 0.5 });
    const steps: [number, number][] = [[24, -14]]; for (let k = 0; k < 10; k++) { const r = 24 + k * 2.6; steps.push([r, -12 + k * 1.6], [r + 2.6, -12 + k * 1.6]); } steps.push([60, -12 + 10 * 1.6], [60, -14]);
    const bleach = new THREE.Mesh(new THREE.LatheGeometry(steps.map(([r, y]) => new THREE.Vector2(r, y)), 64, Math.PI * 0.62, Math.PI * 0.76), seatMat);
    bleach.position.set(0, 0, -20); b.add(bleach);
    const crowdG = merge([place(new THREE.CapsuleGeometry(0.42, 0.7, 4, 8), 0, 0.75, 0), place(new THREE.SphereGeometry(0.3, 10, 8), 0, 1.65, 0)]);
    const R = rng(21); const people = [];
    for (let k = 0; k < 10; k++) for (let j = 0; j < 46; j++) {
      const a = Math.PI * 0.62 + (j + R() * 0.5) / 46 * Math.PI * 0.76 + Math.PI / 2, r = 24 + k * 2.6 + 1.3;
      if (R() < 0.15) continue;
      people.push({ p: [Math.sin(a) * r, -12 + k * 1.6, -20 + Math.cos(a) * r] as [number, number, number], c: [0x2a1a3a, 0x3a2030, 0x1a2a3a, 0x40242a, 0x2a2a2a][(R() * 5) | 0], s: 0.9 + R() * 0.25 });
    }
    b.scatter(crowdG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), people);
    // spotlights sweeping the ring
    const spots: THREE.Mesh[] = [];
    for (const [x, c] of [[-14, 0xfff0d0], [14, 0xfff0d0], [0, 0xffb0d0]] as const) {
      const s = shaft(c, 34, 0.5, 5, 0.16); s.position.set(x, 26, -6); b.add(s); spots.push(s);
      const g = glow(c, 4, 2.5); g.position.set(x, 26, -6); b.add(g);
    }
    b.tick((t) => spots.forEach((s, k) => { s.rotation.z = Math.sin(t * 0.5 + k * 2) * 0.35 + (k === 0 ? 0.25 : k === 1 ? -0.25 : 0); s.rotation.x = Math.cos(t * 0.4 + k) * 0.15; }));
    // string lights across the tent
    for (let arc = 0; arc < 3; arc++) for (let k = 0; k <= 24; k++) {
      const u = k / 24, x = -30 + u * 60, y = 22 + arc * 3 - Math.sin(u * Math.PI) * 5, z = -12 - arc * 8;
      const l = glow([0xffd070, 0xff6a8a, 0x8ad0ff][(k + arc) % 3], 1.1, 2.4); l.position.set(x, y, z); b.add(l);
    }
    // centre pole
    b.mesh(new THREE.CylinderGeometry(0.6, 0.8, 60, 16), new THREE.MeshPhysicalMaterial({ color: 0xe8c060, metalness: 1, roughness: 0.3 }), [0, 20, -46]);
  },
};

// =====================================================================================================
export const bosque: StageArt = {
  sky: { top: 0x060c1c, horizon: 0x1a3a48, bottom: 0x081418, sun: { dir: [-0.3, 0.55, -1], color: 0xd8f0ff, size: 0.018, glow: 0.9 }, stars: 0.8, aurora: 0x1aff9a },
  fog: [0x12303a, 22, 130],
  env: { top: 0x1a3a5a, horizon: 0x2a5a5a, bottom: 0x0a1410, key: 0xb0d0ff, warm: 0xffa0ff, cool: 0x40ffd0, intensity: 0.9 },
  envI: 0.85,
  light: { key: 0xb4c8ff, keyI: 2.4, keyPos: [-6, 14, 9], fill: 0x6a3ab0, fillI: 1.0, rim: 0x40ffc8, rimI: 3.8, rim2: 0xff70e0, rim2I: 2.4, sky: 0x2a5a7a, ground: 0x1a2a14, hemiI: 0.55 },
  grade: { lift: [0, 0.01, 0.015], gain: [0.98, 1.02, 1.04], sat: 1.14, contrast: 0.1 },
  bloom: 1.3,
  ambient: [
    { rate: 26, kind: 1, color: [0x80ffd0, 0xb0ff80, 0x80d8ff], hdr: 2.2, size: [0.03, 0.07], life: [5, 9], box: { x: 24, y: [-6, 12], z: [-12, 6] }, vel: { x: [-0.15, 0.15], y: [0.1, 0.4] } },
    { rate: 6, kind: 1, color: 0xfff08a, hdr: 3.5, size: [0.06, 0.1], life: [1.5, 3], box: { x: 18, y: [0, 8], z: [-6, 3] }, vel: { x: [-0.5, 0.5], y: [-0.3, 0.3] } },
  ],
  build(b) {
    const earth = procMat({ c1: 0x3a2a20, c2: 0x4a3426, c3: 0x2a1c14, rough: 0.9, scale: 0.7, bump: 1.8, cap: { color: 0x2e5a2a, amount: 0.8, rough: 0.95 } });
    const s0 = b.geo.solids[0];
    b.island(s0, earth, { depth: 8, zd: 7.5, taper: 0.5, rough: 0.6, seed: 81 });
    b.edge(s0.x0 + 0.2, s0.x1 - 0.2, 0.0, 3.6, 0x80ffd0, 1.6);
    // roots dangling under the island
    const rootMat = procMat({ c1: 0x3a2a1e, c2: 0x5a4030, rough: 0.9, scale: 3, bump: 1.4 });
    const R = rng(31);
    for (let i = 0; i < 10; i++) { const x = (R() - 0.5) * 12, z = (R() - 0.5) * 4; b.mesh(tube([new THREE.Vector3(x, -1, z), new THREE.Vector3(x + (R() - 0.5) * 2, -4 - R() * 2, z + (R() - 0.5)), new THREE.Vector3(x + (R() - 0.5) * 3, -8 - R() * 4, z)], 0.25, 0.04, 16, 6), rootMat); }
    // mushroom-cap platforms with glowing gills and stems
    const capMat = (c: number, c2: number) => procMat({ c1: c, c2, c3: 0xffffff, rough: 0.45, scale: 1.6, bump: 0.8, clearcoat: 0.6 });
    const gill = (c: number) => new THREE.MeshStandardMaterial({ color: 0x101010, emissive: c, emissiveIntensity: 1.8, roughness: 0.6, side: THREE.DoubleSide });
    const stemMat = procMat({ c1: 0xd8d0c0, c2: 0xb8b0a0, rough: 0.7, scale: 2, bump: 0.8, strata: 12 });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group(), r = w / 2 + 0.3;
      const [c1, c2, gc] = i === 2 ? [0x7a3ac8, 0xa060ff, 0xff70e0] : [0x1a8a8a, 0x30c0b0, 0x40ffd0];
      const cap = new THREE.Mesh(lathe([[0, 0], [r * 0.7, -0.02], [r * 0.95, -0.15], [r, -0.35], [r * 0.9, -0.5], [r * 0.3, -0.42], [0.2, -0.45]], 40), capMat(c1, c2));
      cap.scale.z = 0.55; g.add(cap);
      const gills = new THREE.Mesh(new THREE.RingGeometry(0.25, r * 0.9, 40, 1).rotateX(Math.PI / 2), gill(gc)); gills.position.y = -0.46; gills.scale.z = 0.55; g.add(gills);
      const stemH = p.y + 0.5;
      const stem = new THREE.Mesh(tube([new THREE.Vector3(0, -0.4, -0.3), new THREE.Vector3(0.2, -stemH * 0.5, -0.6), new THREE.Vector3(-0.1, -stemH, -0.8)], 0.28, 0.4, 12, 10), stemMat); g.add(stem);
      const gl = glow(gc, r * 2.4, 0.5, 0.6); gl.position.y = -0.8; g.add(gl);
      // white spots
      const spots: THREE.BufferGeometry[] = []; for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + i, rr = r * (0.5 + R() * 0.35); spots.push(place(new THREE.SphereGeometry(0.1 + R() * 0.06, 8, 6), Math.cos(a) * rr, -0.12 - (rr / r) * 0.15, Math.sin(a) * rr * 0.55, [1, 0.3, 1])); }
      g.add(new THREE.Mesh(merge(spots), new THREE.MeshStandardMaterial({ color: 0xf0f8ff, emissive: 0x80a0a0, emissiveIntensity: 0.4 })));
      b.plat(i, g);
    });
    // giant background mushrooms (instanced caps + stems), glowing undersides
    const bigCap = lathe([[0, 1.2], [2.4, 0.9], [3.6, 0.2], [3.8, -0.2], [3.2, -0.3], [0.5, -0.1]], 32);
    const bigStem = new THREE.CylinderGeometry(0.5, 0.8, 1, 12).translate(0, -0.5, 0);
    const caps: { p: [number, number, number]; s: number; c: number }[] = [], stems: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let i = 0; i < 26; i++) {
      const x = (R() - 0.5) * 100, z = -12 - R() * 46; if (Math.abs(x) < 12 && z > -18) continue;
      const s = 0.7 + R() * 1.4, h = 6 + R() * 14;
      caps.push({ p: [x, -14 + h, z], s, c: [0x2a9a9a, 0x7a3ac8, 0x3a6aa8, 0xc84a9a][(R() * 4) | 0] }); stems.push({ p: [x, -14 + h, z], s: [s, h, s] });
    }
    b.scatter(bigCap, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0x0a2a2a }), caps);
    b.scatter(bigStem, stemMat, stems);
    for (const c of caps) { const g = glow(0x40ffd0, 6 * c.s, 0.5, 0.5); g.position.set(c.p[0], c.p[1] - 0.6, c.p[2]); b.add(g); }
    // tall tree silhouettes and forest floor
    b.add(ridge({ z: -40, y0: -14, height: 18, width: 340, color: 0x0a1c20, seed: 83, spikes: 2.5, sharp: 2.0 }));
    b.add(ridge({ z: -80, y0: -14, height: 28, width: 420, color: 0x10262c, seed: 87, spikes: 2.0, sharp: 2.0 }));
    const floor = procMat({ c1: 0x14241a, c2: 0x1c3020, rough: 0.95, scale: 0.3, bump: 1.4 });
    b.mesh(new THREE.PlaneGeometry(300, 200).rotateX(-Math.PI / 2), floor, [0, -14, -50]);
    b.add(fluidPlane({ kind: 'cloud', y: -11, color: 0x3a8a80, color2: 0x8affe0, z: -30, size: 260 }));
    // glowing ferns on the island
    const bush = blob(0.6, 88, { amp: 0.35, squash: [1.3, 0.75, 1], flatBottom: -0.1 });
    const bushes = []; for (let i = 0; i < 9; i++) { const x = (R() - 0.5) * 15; bushes.push({ p: [x, 0, -2.7 - R() * 0.6] as [number, number, number], s: 0.6 + R() * 0.7 }); }
    b.scatter(bush, procMat({ c1: 0x1e4a2c, c2: 0x2e6a3a, rough: 0.9, scale: 3, bump: 1.5, cap: { color: 0x58b060, amount: 0.4 } }), bushes);
    // small glowing toadstools clustered on the grass
    const tiny = merge([place(lathe([[0, 0.32], [0.16, 0.28], [0.2, 0.18], [0.04, 0.2]], 12), 0, 0, 0), place(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 6).translate(0, 0.1, 0), 0, 0, 0)]);
    const tinies = []; for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 15.5; tinies.push({ p: [x, 0, -2 - R() * 1.4] as [number, number, number], s: 0.6 + R() * 0.9, c: R() < 0.5 ? 0x40ffd0 : 0xff70e0 }); }
    b.scatter(tiny, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5) }), tinies);
  },
};

// =====================================================================================================
function planetMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0.6, 0.4).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize((inverse(viewMatrix)*vec4(0.0,0.0,0.0,1.0)).xyz - (modelMatrix*vec4(position,1.0)).xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `${NOISE_GLSL}
uniform float uT; uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec3 vV;
void main(){ vec3 p = normalize(vP); float n = fbm(p * 3.0 + vec3(uT * 0.002, 0.0, 0.0)); float cl = fbm(p * 6.0 + vec3(uT * 0.01, 3.0, 0.0));
  vec3 ocean = vec3(0.02, 0.12, 0.3); vec3 land = mix(vec3(0.15, 0.3, 0.12), vec3(0.45, 0.38, 0.25), smoothstep(0.55, 0.7, n));
  vec3 c = mix(ocean, land, smoothstep(0.5, 0.53, n)); c = mix(c, vec3(0.95), smoothstep(0.55, 0.75, cl) * 0.8);
  float d = max(0.0, dot(normalize(vN), uSun)); float rim = pow(1.0 - max(0.0, dot(normalize(vN), normalize(vV))), 3.0);
  vec3 col = c * (0.03 + d * 1.2) + vec3(0.3, 0.6, 1.2) * rim * (0.2 + d) * 1.5;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
}
export const estacion: StageArt = {
  sky: { top: 0x020208, horizon: 0x0a0c1c, bottom: 0x020206, sun: { dir: [0.8, 0.5, -0.6], color: 0xffffff, size: 0.008, glow: 1.2 }, stars: 1.4, nebula: { a: 0x7a2aff, b: 0x2a8aff, amount: 0.7 } },
  fog: [0x06081a, 70, 420],
  env: { top: 0x10142a, horizon: 0x202850, bottom: 0x04040a, key: 0xffffff, warm: 0xffd0a0, cool: 0x6080ff, intensity: 0.9 },
  envI: 0.9,
  light: { key: 0xffffff, keyI: 3.8, keyPos: [10, 10, 8], fill: 0x3a4aa0, fillI: 0.7, rim: 0x60a0ff, rimI: 3.6, rim2: 0xffa060, rim2I: 2.0, sky: 0x2a3a6a, ground: 0x0a0a14, hemiI: 0.35 },
  grade: { lift: [0, 0.0, 0.01], gain: [1.0, 1.0, 1.03], sat: 1.08, contrast: 0.14 },
  bloom: 1.1,
  ambient: [
    { rate: 10, kind: 0, color: 0xc8d8ff, hdr: 1.4, size: [0.015, 0.03], life: [1, 2], box: { x: 30, y: [-10, 16], z: [-20, 4] }, vel: { x: [-8, -5], y: [-0.5, 0.5] }, stretch: 0.12, alpha: 0.7 },
    { rate: 4, kind: 1, color: 0x80c0ff, hdr: 2, size: [0.04, 0.08], life: [2, 4], box: { x: 14, y: [-3, 1], z: [-3, 3] }, vel: { x: [-0.2, 0.2], y: [-0.4, -0.1] } },
  ],
  build(b) {
    const hull = procMat({ c1: 0x8a909c, c2: 0x6e7480, c3: 0xa4aab4, metal: 0.75, rough: 0.34, scale: 0.8, bump: 0.6, tiles: { size: 1.6, groove: 0.018, color: 0x23262c, aspect: 0.6 }, clearcoat: 0.3 });
    const s0 = b.geo.solids[0];
    b.island(s0, hull, { depth: 5, taper: 0.55, rough: 0.0, seed: 91, pTop: 6, rows: 12 });
    // hazard trim + light strips
    const haz = canvasTex(256, 32, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#1a1a1a' : '#f0b820'; x.beginPath(); x.moveTo(i * 16, 32); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16 + 32, 0); x.lineTo(i * 16 + 16, 32); x.fill(); } }, [8, 1]);
    haz.repeat.set(1, 1); haz.wrapS = THREE.RepeatWrapping;
    const band = new THREE.Mesh(floatIslandBand(s0, 6), new THREE.MeshStandardMaterial({ map: haz, roughness: 0.5, metalness: 0.3 })); b.add(band);
    b.rim(s0, 0x60c0ff, { y: 0.0, hdr: 2.4, r: 0.03, p: 6 });
    // thrusters under the hull
    const thr = lathe([[0.9, 0], [1.1, -0.4], [0.8, -1.4], [0.6, -1.5], [0, -1.5]], 24);
    const thrMat = new THREE.MeshPhysicalMaterial({ color: 0x3a3e48, metalness: 1, roughness: 0.3 });
    for (const x of [-5, 0, 5]) { b.mesh(thr, thrMat, [x, -4.2, 0]); const g = glow(0x60a0ff, 3.4, 2); g.position.set(x, -5.8, 0); b.add(g); }
    // catwalk platforms
    const deck = procMat({ c1: 0x4a505c, c2: 0x5a606c, metal: 0.8, rough: 0.35, scale: 2, bump: 0.6, tiles: { size: 0.25, groove: 0.12, color: 0x15171c } });
    b.geo.plats.forEach((p, i) => {
      const w = p.x1 - p.x0, g = new THREE.Group();
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.18, 2.2, 2, 0.04).translate(0, -0.09, 0), deck));
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.04), emissive(0x60c0ff, 3)); lip.position.set(0, -0.03, 1.12); g.add(lip);
      const truss: THREE.BufferGeometry[] = []; for (let k = 0; k <= 6; k++) truss.push(place(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), -w / 2 + k * w / 6, -0.55, 0, 1, 0, 0, k % 2 ? 0.6 : -0.6));
      truss.push(place(new THREE.BoxGeometry(w, 0.06, 0.06), 0, -0.95, 0));
      g.add(new THREE.Mesh(merge(truss), thrMat));
      b.plat(i, g);
    });
    // the planet below and its moon
    const planet = new THREE.Mesh(new THREE.SphereGeometry(120, 96, 64), planetMat()); planet.position.set(-60, -150, -300); planet.material.fog = false; b.add(planet);
    const atm = glow(0x4a8aff, 300, 0.45, 0.8); atm.position.copy(planet.position); b.add(atm);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 32), procMat({ c1: 0x9a9aa0, c2: 0x6a6a70, rough: 0.95, scale: 0.4, bump: 2, crack: { color: 0x000000, intensity: 0, scale: 0.3 } })); moon.position.set(90, 40, -260); b.add(moon);
    // station ring and spokes
    const ringMat = procMat({ c1: 0x4a505c, c2: 0x3a404c, metal: 0.8, rough: 0.35, scale: 0.5, tiles: { size: 2.5, groove: 0.02, color: 0x1a1c22, glow: 0x60a0ff, glowI: 0.5 } });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(60, 2.4, 16, 200), ringMat); ring.position.set(20, 4, -150); ring.rotation.x = 1.25; b.add(ring);
    const spokes: THREE.BufferGeometry[] = []; for (let k = 0; k < 6; k++) spokes.push(place(new THREE.CylinderGeometry(0.7, 0.7, 60, 8).translate(0, 30, 0), 0, 0, 0, 1, 0, 0, (k / 6) * 6.283));
    const sp = new THREE.Mesh(merge(spokes), ringMat); sp.position.copy(ring.position); sp.rotation.x = 1.25; b.add(sp);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), ringMat); hub.position.copy(ring.position); b.add(hub);
    b.tick((t) => { ring.rotation.z = t * 0.03; sp.rotation.z = t * 0.03; });
    // solar panel arrays
    const panelTex = canvasTex(256, 128, (x) => { x.fillStyle = '#0a1840'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#4a6ac0'; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 128); x.stroke(); } for (let j = 0; j <= 8; j++) { x.beginPath(); x.moveTo(0, j * 16); x.lineTo(256, j * 16); x.stroke(); } });
    const panelMat = new THREE.MeshPhysicalMaterial({ map: panelTex, metalness: 0.6, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide });
    for (const [x, y, z, ry] of [[-26, 4, -24, 0.5], [28, -2, -30, -0.6], [-40, 12, -50, 0.3]] as const) {
      const g = new THREE.Group();
      for (const sx of [-1, 1]) { const pnl = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), panelMat); pnl.position.x = sx * 6; g.add(pnl); }
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 22, 8).rotateZ(Math.PI / 2), thrMat));
      g.position.set(x, y, z); g.rotation.set(-0.5, ry, 0.1); b.add(g);
    }
    // antenna mast with blinking beacon
    b.mesh(new THREE.CylinderGeometry(0.06, 0.12, 6, 8).translate(0, 3, 0), thrMat, [-8, 0, -2.8], 'cast');
    const beacon = glow(0xff3a3a, 1.2, 3); beacon.position.set(-8, 6.1, -2.8); b.add(beacon);
    b.tick((t) => { beacon.material.opacity = (t * 1.2) % 1 < 0.15 ? 1 : 0.1; });
    // a comet crossing the far sky
    const comet = new THREE.Group();
    const head = glow(0xd8f0ff, 6, 3); comet.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.6, 40, 16, 1, true).rotateZ(Math.PI / 2).translate(20, 0, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6ab0ff).multiplyScalar(0.8), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    comet.add(tail); comet.position.set(60, 60, -240); comet.rotation.z = -0.35; b.add(comet);
    b.tick((t) => { comet.position.x = 120 - ((t * 3) % 260); comet.position.y = 70 - ((t * 3) % 260) * 0.3; });
    void ridge; void blob; void branches;
  },
};
