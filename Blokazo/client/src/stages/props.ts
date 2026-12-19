// Procedural prop library for the stages: lathed shapes, fluted columns, organic blobs, crystal
// clusters, gothic arches, tubes, glow sprites, light shafts and canvas-generated patterns.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '@shared/math/noise.ts';
import { noise3 } from './kit.ts';

export const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
export { mergeGeometries, RoundedBoxGeometry };

export function lathe(profile: [number, number][], segs = 32) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => V2(Math.max(0.0001, r), y)), segs);
  g.computeVertexNormals();
  return g;
}

/** Transformed clone of a geometry. */
export function place(g: THREE.BufferGeometry, x: number, y: number, z: number, s: number | [number, number, number] = 1, ry = 0, rx = 0, rz = 0) {
  const c = g.clone();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
  c.applyMatrix4(m);
  return c;
}
export function merge(gs: THREE.BufferGeometry[]) {
  const norm = gs.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k); if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; });
  return mergeGeometries(norm, false)!;
}

/** Classical fluted column (base, shaft, capital) — origin at the base. */
export function column(r: number, h: number, flutes = 14, broken = 0) {
  const top = h * (1 - broken);
  const p: [number, number][] = [[r * 1.45, 0], [r * 1.45, h * 0.03], [r * 1.3, h * 0.045], [r * 1.18, h * 0.06], [r * 1.05, h * 0.075]];
  for (let i = 0; i <= 10; i++) { const k = i / 10; p.push([r * (1.05 - 0.12 * k), h * 0.075 + (top - h * 0.17) * k]); }
  if (!broken) p.push([r * 1.05, h * 0.9], [r * 1.3, h * 0.94], [r * 1.5, h * 0.95], [r * 1.5, h], [0, h]);
  else p.push([r * 0.7, top + r * 0.3], [0, top + r * 0.1]);
  const g = lathe(p, 40);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nz = noise3(Math.round(r * 100 + h));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    let k = 1;
    if (y > h * 0.08 && y < h * 0.89) k -= 0.07 * Math.pow(Math.max(0, Math.cos(a * flutes)), 2);
    if (broken && y > top - r) k *= 0.85 + nz(x * 3, y * 3, z * 3) * 0.3;
    pos.setXYZ(i, x * k, broken && y > top - r ? y + (nz(x * 2, 0, z * 2) - 0.5) * r * 1.5 : y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Organic blob (rock, foliage, coral head) from a displaced icosphere. */
export function blob(r: number, seed: number, o: { detail?: number; amp?: number; freq?: number; squash?: [number, number, number]; flatBottom?: number } = {}) {
  const g = new THREE.IcosahedronGeometry(r, o.detail ?? 4);
  const nz = noise3(seed);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const f = (o.freq ?? 1.4) / r, amp = o.amp ?? 0.28;
  const sq = o.squash ?? [1, 1, 1];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = nz(v.x * f + 5, v.y * f, v.z * f) - 0.47;
    const n2 = nz(v.x * f * 3, v.y * f * 3 + 9, v.z * f * 3) - 0.47;
    v.multiplyScalar(1 + n * amp * 2 + n2 * amp * 0.5);
    v.set(v.x * sq[0], v.y * sq[1], v.z * sq[2]);
    if (o.flatBottom !== undefined && v.y < o.flatBottom) v.y = o.flatBottom;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  const m = mergeVerts(g);
  m.computeVertexNormals();
  return m;
}
function mergeVerts(g: THREE.BufferGeometry) {
  // icosahedron geometry is non-indexed: weld to get smooth normals
  const pos = g.attributes.position as THREE.BufferAttribute;
  const map = new Map<string, number>(); const verts: number[] = []; const idx: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let j = map.get(k);
    if (j === undefined) { j = verts.length / 3; map.set(k, j); verts.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  return out;
}

/** Cluster of faceted crystals / ice spikes pointing roughly along +y. */
export function crystals(seed: number, n: number, o: { r?: [number, number]; h?: [number, number]; spread?: number; tilt?: number; sides?: number } = {}) {
  const r = mulberry32(seed);
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const rad = THREE.MathUtils.lerp(...(o.r ?? [0.15, 0.4]), r()), h = THREE.MathUtils.lerp(...(o.h ?? [0.8, 2.4]), r());
    const c = new THREE.CylinderGeometry(0, rad, h, o.sides ?? 6, 1);
    c.translate(0, h / 2, 0);
    const sp = o.spread ?? 1, t = o.tilt ?? 0.4;
    gs.push(place(c, (r() - 0.5) * sp * 2, -0.1, (r() - 0.5) * sp, 1, r() * 6, (r() - 0.5) * t, (r() - 0.5) * t * 1.6));
  }
  return merge(gs);
}

/** Gothic pointed arch frame (opening w×h) extruded `d` deep. Origin at the base centre. */
export function gothicArch(w: number, h: number, t: number, d: number) {
  const outer = new THREE.Shape();
  const hw = w / 2 + t, sh = h * 0.62;
  outer.moveTo(-hw, 0); outer.lineTo(-hw, sh);
  outer.quadraticCurveTo(-hw, h + t * 0.9, 0, h + t * 1.2);
  outer.quadraticCurveTo(hw, h + t * 0.9, hw, sh);
  outer.lineTo(hw, 0); outer.closePath();
  const hole = new THREE.Path();
  const iw = w / 2;
  hole.moveTo(-iw, 0); hole.lineTo(iw, 0); hole.lineTo(iw, sh);
  hole.quadraticCurveTo(iw, h * 0.98, 0, h); hole.quadraticCurveTo(-iw, h * 0.98, -iw, sh); hole.closePath();
  outer.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(outer, { depth: d, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -d / 2);
  return g;
}

/** Smooth tube along points, tapering from r0 to r1. */
export function tube(pts: THREE.Vector3[], r0: number, r1 = r0, segs = 24, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const P = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(t, P);
    const r = THREE.MathUtils.lerp(r0, r1, t);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, P.x + (pos.getX(k) - P.x) * r, P.y + (pos.getY(k) - P.y) * r, P.z + (pos.getZ(k) - P.z) * r);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Recursive branching structure (trees, branching coral) as merged tubes. */
export function branches(seed: number, o: { len: number; r: number; depth: number; spread?: number; up?: number; split?: number }) {
  const rnd = mulberry32(seed);
  const gs: THREE.BufferGeometry[] = [];
  const tips: THREE.Vector3[] = [];
  const grow = (p: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, d: number) => {
    const mid = p.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3((rnd() - 0.5) * len * 0.25, 0, (rnd() - 0.5) * len * 0.25));
    const end = p.clone().addScaledVector(dir, len);
    gs.push(tube([p, mid, end], r, r * 0.68, 8, 8));
    if (d <= 0) { tips.push(end); return; }
    const n = o.split ?? 2 + (rnd() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const nd = dir.clone().add(new THREE.Vector3((rnd() - 0.5) * (o.spread ?? 1.2), (o.up ?? 0.4) * rnd(), (rnd() - 0.5) * (o.spread ?? 1.2) * 0.6)).normalize();
      grow(end, nd, len * (0.62 + rnd() * 0.2), r * 0.68, d - 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), o.len, o.r, o.depth);
  return { geo: merge(gs), tips };
}

// ---------------------------------------------------------------- textures & glows
let _glow: THREE.Texture | null = null;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(0.6, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}
export function glow(color: number, size: number, hdr = 1.5, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(color).multiplyScalar(hdr), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
  s.scale.setScalar(size);
  return s;
}
/** Soft volumetric light shaft: additive tapered plane, fades along its length. */
export function shaft(color: number, len: number, w0: number, w1: number, opacity = 0.18) {
  const g = new THREE.CylinderGeometry(w0, w1, len, 24, 1, true);
  g.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: opacity }, uLen: { value: len } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; uniform float uLen; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float k = 1.0 + vY / uLen; float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); gl_FragColor = vec4(uC * uA * k * k * edge, 1.0); }',
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 5;
  return m;
}
/** Canvas texture helper. */
export function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
