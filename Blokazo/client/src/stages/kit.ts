// Stage art kit: a procedural PBR material (world-space fbm albedo, bump, strata, tiles, glowing
// cracks, snow/moss caps, wetness), sculpted floating islands, platforms, a sky dome, distant
// silhouette ridges for parallax, animated fluid planes (lava/water/clouds) and ambient emitters.
import * as THREE from 'three';
import { mulberry32 } from '@shared/math/noise.ts';

// ---------------------------------------------------------------- GLSL noise
export const NOISE_GLSL = /* glsl */ `
float h31(vec3 p){ p = fract(p*0.3183099 + vec3(0.71,0.113,0.419)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i+vec3(0,0,0)),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
vec2 voro(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int z=-1; z<=1; z++) for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++){ vec3 g = vec3(x,y,z); vec3 o = vec3(h31(i+g), h31(i+g+13.1), h31(i+g+29.7));
    float d = length(g + o - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2 - d1); }
`;

export interface ProcOpts {
  c1: number; c2?: number; c3?: number;
  rough?: number; metal?: number; scale?: number; bump?: number;
  /** horizontal strata bands */
  strata?: number;
  /** glowing cracks (lava, magic) */
  crack?: { color: number; intensity: number; scale?: number; width?: number; pulse?: number };
  /** grooved tiles: size in world units */
  tiles?: { size: number; groove?: number; color?: number; axis?: 'xz' | 'xy'; glow?: number; glowI?: number; aspect?: number };
  /** cap colour on upward faces (snow, moss, sand) */
  cap?: { color: number; amount?: number; rough?: number };
  /** wet / polished look: lowers roughness in the noise valleys */
  wet?: number;
  clearcoat?: number;
  emissive?: number; emissiveI?: number;
  side?: THREE.Side;
  transparent?: boolean; opacity?: number;
}

/** MeshPhysicalMaterial with procedural world-space detail injected into the standard shader. */
export function procMat(o: ProcOpts): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, clearcoat: o.clearcoat ?? 0, clearcoatRoughness: 0.2,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveI ?? 1, side: o.side ?? THREE.FrontSide,
    transparent: o.transparent ?? false, opacity: o.opacity ?? 1,
  });
  const u = {
    uC1: { value: new THREE.Color(o.c1) }, uC2: { value: new THREE.Color(o.c2 ?? o.c1) }, uC3: { value: new THREE.Color(o.c3 ?? o.c2 ?? o.c1) },
    uScale: { value: o.scale ?? 0.6 }, uBump: { value: o.bump ?? 0.6 }, uStrata: { value: o.strata ?? 0 },
    uCrackC: { value: new THREE.Color(o.crack?.color ?? 0) }, uCrackI: { value: o.crack?.intensity ?? 0 }, uCrackS: { value: o.crack?.scale ?? 0.8 }, uCrackW: { value: o.crack?.width ?? 0.06 }, uCrackP: { value: o.crack?.pulse ?? 0 },
    uTile: { value: new THREE.Vector3(o.tiles?.size ?? 0, o.tiles?.groove ?? 0.04, o.tiles?.axis === 'xy' ? 1 : 0) }, uTileC: { value: new THREE.Color(o.tiles?.color ?? 0x000000) }, uTileG: { value: new THREE.Color(o.tiles?.glow ?? 0).multiplyScalar(o.tiles?.glowI ?? 1) }, uTileAsp: { value: o.tiles?.aspect ?? 1 },
    uCapC: { value: new THREE.Color(o.cap?.color ?? 0xffffff) }, uCapA: { value: o.cap ? (o.cap.amount ?? 0.6) : 0 }, uCapR: { value: o.cap?.rough ?? 0.6 },
    uWet: { value: o.wet ?? 0 }, uTime: { value: 0 },
  };
  m.userData.uniforms = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vWN;
uniform vec3 uC1, uC2, uC3, uCrackC, uTileC, uCapC, uTile, uTileG; uniform float uTileAsp; uniform float uScale, uBump, uStrata, uCrackI, uCrackS, uCrackW, uCrackP, uCapA, uCapR, uWet, uTime;
${NOISE_GLSL}
float gH = 0.0; float gCrack = 0.0; float gCap = 0.0; float gGroove = 0.0;
vec3 perturbN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz)); vec3 vSigmaY = normalize(dFdy(surf_pos.xyz)); vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN); vec3 R2 = cross(vN, vSigmaX); float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2); return normalize(abs(fDet) * surf_norm - vGrad); }
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 p = vWP * uScale;
  float n = fbm(p);
  float n2 = fbm(p * 3.7 + 5.0);
  vec3 col = mix(uC1, uC2, smoothstep(0.3, 0.7, n));
  col = mix(col, uC3, smoothstep(0.62, 0.8, n2) * 0.55);
  if (uStrata > 0.0) { float b = sin(vWP.y * uStrata + n * 4.0); col *= 0.82 + 0.18 * b; }
  gH = n * 0.7 + n2 * 0.3;
  if (uTile.x > 0.0) {
    vec2 q = uTile.z > 0.5 ? vWP.xy : (abs(vWN.y) > 0.5 ? vWP.xz : (abs(vWN.x) > 0.5 ? vWP.zy : vWP.xy));
    vec2 cell = q / uTile.x; cell.y *= uTileAsp; vec2 row = floor(cell); cell.x += mod(row.y, 2.0) * 0.5;
    vec2 g = abs(fract(cell) - 0.5);
    float gr = smoothstep(0.5 - uTile.y, 0.5 - uTile.y * 0.4, max(g.x, g.y));
    gGroove = gr;
    col = mix(col, uTileC, gr * 0.8);
    col *= 0.9 + 0.2 * h31(vec3(floor(cell), 1.0));
    gH -= gr * 0.6;
  }
  if (uCrackI > 0.0) {
    vec2 v = voro(vWP * uCrackS + vec3(0.0, 0.0, 3.0));
    float w = uCrackW * (0.6 + n2);
    gCrack = (1.0 - smoothstep(0.0, w, v.y)) * smoothstep(0.48, 0.6, fbm(vWP * uCrackS * 0.3 + 11.0));
    gH -= gCrack * 0.5;
    col = mix(col, col * 0.25, gCrack);
  }
  if (uCapA > 0.0) {
    gCap = smoothstep(0.55 - uCapA * 0.4, 0.9 - uCapA * 0.3, vWN.y + (n - 0.5) * 0.5);
    col = mix(col, uCapC, gCap);
  }
  diffuseColor.rgb *= col;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (0.85 + 0.3 * gH) - uWet * smoothstep(0.55, 0.3, gH), 0.04, 1.0);
roughnessFactor = mix(roughnessFactor, uCapR, gCap);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hh = gH * (1.0 - gCap * 0.7); vec2 dH = vec2(dFdx(hh), dFdy(hh)) * uBump; normal = perturbN(-vViewPosition, normal, dH, faceDirection); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uCrackI > 0.0) { float pul = 1.0 + uCrackP * sin(uTime * 2.0 + vWP.x * 0.7 + vWP.z); totalEmissiveRadiance += uCrackC * uCrackI * gCrack * pul; }
totalEmissiveRadiance += uTileG * gGroove;`);
  };
  m.customProgramCacheKey = () => 'proc' + (o.crack ? 'c' : '') + (o.tiles ? 't' : '') + (o.cap ? 'p' : '') + (o.tiles?.glow ? 'g' : '');
  return m;
}
export function tickMats(root: THREE.Object3D, t: number) {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    const u = mat && (mat.userData?.uniforms as { uTime?: { value: number } } | undefined);
    if (u?.uTime) u.uTime.value = t;
  });
}

// ---------------------------------------------------------------- geometry
/** CPU value-noise (deterministic) for sculpting meshes. */
export function noise3(seed: number) {
  const perm = new Uint8Array(512); const r = mulberry32(seed);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const h = (x: number, y: number, z: number) => perm[(perm[(perm[x & 255] + y) & 511] + z) & 511] / 255;
  const s = (t: number) => t * t * (3 - 2 * t);
  const n = (x: number, y: number, z: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = s(x - X), fy = s(y - Y), fz = s(z - Z);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), fx), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), fx), fy), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), fx), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), fx), fy), fz);
  };
  return (x: number, y: number, z: number, oct = 4) => { let a = 0.5, f = 1, t = 0; for (let i = 0; i < oct; i++) { t += a * n(x * f, y * f, z * f); a *= 0.5; f *= 2.03; } return t; };
}

/**
 * A sculpted floating island / slab: flat walkable top between x0..x1 at y=top, rocky sides that
 * taper into an irregular underside `depth` below, extruded `zd` deep (centred on z=zc).
 */
export function island(x0: number, x1: number, top: number, depth: number, zd: number, seed: number, o: { taper?: number; rough?: number; lip?: number; zc?: number; spikes?: number } = {}) {
  const w = x1 - x0, taper = o.taper ?? 0.35, lip = o.lip ?? 0.12;
  const shape = new THREE.Shape();
  const N = 22;
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  // right side down, bottom, left side up (irregular profile)
  const r = mulberry32(seed);
  const pts: [number, number][] = [];
  for (let i = 1; i <= N; i++) {
    const k = i / N;
    const y = -depth * Math.pow(k, 0.8);
    const half = (w / 2) * (1 - taper * Math.pow(k, 1.4)) * (1 - 0.65 * Math.pow(k, 4));
    pts.push([half + (r() - 0.5) * 0.18 * depth * k, y]);
  }
  for (const [x, y] of pts) shape.lineTo(x, y);
  for (let i = pts.length - 1; i >= 1; i--) shape.lineTo(-pts[i][0] * (0.95 + r() * 0.1), pts[i][1] * (0.97 + r() * 0.06));
  shape.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: zd, steps: 10, bevelEnabled: true, bevelThickness: lip, bevelSize: lip, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -zd / 2 + (o.zc ?? 0));
  // sculpt: push non-top vertices with 3D noise; keep the walkable top flat
  const nz = noise3(seed);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const amp = (o.rough ?? 0.35) * Math.min(1.5, depth * 0.4 + 0.3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y > -lip * 1.5) { // top band: tiny variation only on the front/back faces
      continue;
    }
    const k = Math.min(1, -v.y / 0.6);
    const n = nz(v.x * 0.6 + 10, v.y * 0.6, v.z * 0.6) - 0.5;
    const n2 = nz(v.x * 1.7, v.y * 1.7 + 5, v.z * 1.7) - 0.5;
    const d = (n * amp * 2 + n2 * amp * 0.6) * k;
    const len = Math.hypot(v.x, v.z * 0.6) || 1;
    v.x += (v.x / len) * d; v.z += (v.z / len) * d * 0.8; v.y += n2 * amp * 0.4 * k;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.translate((x0 + x1) / 2, top - lip, 0);
  return g;
}

/** Superellipse outline point (|x/a|^p + |z/b|^p = 1). */
export function squircle(a: number, b: number, p: number, t: number): [number, number] {
  const c = Math.cos(t), s = Math.sin(t);
  return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)];
}

/**
 * Floating rock island lofted from superellipse rings: flat walkable top (|x| <= hw at z = 0), a short
 * vertical lip, then a noisy body tapering to a tip `depth` below. Rounder (p → 2) towards the bottom.
 */
export function floatIsland(hw: number, hz: number, depth: number, seed: number, o: { taper?: number; rough?: number; pTop?: number; rim?: number; tip?: number; rows?: number; segs?: number } = {}) {
  const NY = o.rows ?? 30, NA = o.segs ?? 96, rim = o.rim ?? 0.22, pTop = o.pTop ?? 5, taper = o.taper ?? 0.35, rough = o.rough ?? 0.4;
  const nz = noise3(seed);
  const pos: number[] = [], idx: number[] = [];
  // top cap (own vertices so the rim stays crisp)
  pos.push(0, 0, 0);
  for (let j = 0; j < NA; j++) { const [x, z] = squircle(hw, hz, pTop, (j / NA) * Math.PI * 2); pos.push(x, 0, z); }
  for (let j = 0; j < NA; j++) idx.push(0, 1 + ((j + 1) % NA), 1 + j);
  const base = 1 + NA;
  for (let k = 0; k <= NY; k++) {
    let y: number, sc: number, p: number, amp: number;
    if (k === 0) { y = 0; sc = 1; p = pTop; amp = 0; }
    else if (k === 1) { y = -rim; sc = 0.995; p = pTop; amp = 0.02; }
    else {
      const t = (k - 1) / (NY - 1);
      y = -rim - (depth - rim) * t;
      sc = Math.pow(Math.max(0, 1 - Math.pow(t, 1.5)), 0.85) * (1 - taper * t) + (o.tip ?? 0.03) * t;
      p = pTop + (2.1 - pTop) * Math.min(1, t * 2.2);
      amp = rough * Math.min(1, t * 6) * (1 - t * 0.3);
    }
    for (let j = 0; j < NA; j++) {
      const th = (j / NA) * Math.PI * 2;
      let [x, z] = squircle(hw * sc, hz * sc, p, th);
      let yy = y;
      if (amp > 0) {
        const n = nz(x * 0.45 + 10, y * 0.45, z * 0.45) - 0.47, n2 = nz(x * 1.3, y * 1.3 + 7, z * 1.3) - 0.47;
        const lobe = nz(Math.cos(th) * 1.8 + 3, Math.sin(th) * 1.8, y * 0.25) - 0.47;
        const ledge = Math.sin(y * 2.1 + n * 6) > 0.55 ? -0.25 : 0; // horizontal rock ledges
        const d = (n * 2.2 + n2 * 0.9 + lobe * 2.5 + ledge) * amp * 2;
        const l = Math.hypot(x / hw, z / hz) || 1;
        x += (x / hw / l) * d * 1.1; z += (z / hz / l) * d * 0.8;
        yy += n2 * amp * 1.2;
      }
      pos.push(x, Math.min(yy, k === 0 ? 0 : -0.02), z);
    }
  }
  for (let k = 0; k < NY; k++) for (let j = 0; j < NA; j++) {
    const a = base + k * NA + j, b = base + k * NA + ((j + 1) % NA), c = a + NA, d = b + NA;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Superellipse plate (floors, decks) from y = -h to 0. */
export function plate(hw: number, hz: number, h: number, p = 5, bevel = 0.04) {
  const sh = new THREE.Shape();
  for (let j = 0; j <= 96; j++) { const [x, z] = squircle(hw - bevel, hz - bevel, p, (j / 96) * Math.PI * 2); j ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h + bevel, 0);
  return g;
}

/** Thin glowing tube along a superellipse rim. */
export function rimLine(hw: number, hz: number, p: number, y: number, r = 0.03) {
  const pts: THREE.Vector3[] = [];
  for (let j = 0; j < 96; j++) { const [x, z] = squircle(hw, hz, p, (j / 96) * Math.PI * 2); pts.push(new THREE.Vector3(x, y, z)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, r, 6, true);
}

/** Thin platform slab with rounded bevel. */
export function slab(w: number, h: number, d: number, bevel = 0.06) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2 - h * 0.3, -h); shape.lineTo(-w / 2 + h * 0.3, -h); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
  g.translate(0, -bevel, -d / 2);
  return g;
}

// ---------------------------------------------------------------- sky
export interface SkyOpts {
  top: number; horizon: number; bottom?: number;
  sun?: { dir: [number, number, number]; color: number; size?: number; glow?: number };
  stars?: number; clouds?: { color: number; amount: number; height?: number; speed?: number };
  nebula?: { a: number; b: number; amount: number };
  aurora?: number;
}
export function skyDome(o: SkyOpts) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(o.top) }, uHor: { value: new THREE.Color(o.horizon) }, uBot: { value: new THREE.Color(o.bottom ?? o.horizon) },
      uSunDir: { value: new THREE.Vector3(...(o.sun?.dir ?? [0, 1, -1])).normalize() }, uSunC: { value: new THREE.Color(o.sun?.color ?? 0) }, uSunS: { value: o.sun?.size ?? 0.03 }, uSunG: { value: o.sun?.glow ?? 1 },
      uStars: { value: o.stars ?? 0 }, uCloudC: { value: new THREE.Color(o.clouds?.color ?? 0xffffff) }, uCloudA: { value: o.clouds?.amount ?? 0 }, uCloudH: { value: o.clouds?.height ?? 0.15 }, uCloudSp: { value: o.clouds?.speed ?? 0.01 },
      uNebA: { value: new THREE.Color(o.nebula?.a ?? 0) }, uNebB: { value: new THREE.Color(o.nebula?.b ?? 0) }, uNeb: { value: o.nebula?.amount ?? 0 },
      uAur: { value: new THREE.Color(o.aurora ?? 0) }, uTime: { value: 0 },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `${NOISE_GLSL}
uniform vec3 uTop, uHor, uBot, uSunDir, uSunC, uCloudC, uNebA, uNebB, uAur; uniform float uSunS, uSunG, uStars, uCloudA, uCloudH, uCloudSp, uNeb, uTime; varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 c = y > 0.0 ? mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.55)) : mix(uHor, uBot, pow(clamp(-y, 0.0, 1.0), 0.5));
  if (uNeb > 0.0) { float n = fbm(d * 2.2 + vec3(0.0, 0.0, uTime * 0.003)); float n2 = fbm(d * 4.5 + 7.0); c += (mix(uNebA, uNebB, n2) * pow(smoothstep(0.45, 0.85, n), 1.6)) * uNeb; }
  if (uStars > 0.0) { vec3 q = d * 260.0; vec3 i = floor(q); float h = h31(i); float s = step(1.0 - 0.012 * uStars, h) * smoothstep(0.5, 0.05, length(fract(q) - 0.5));
    c += vec3(s) * (0.6 + 0.8 * h31(i + 3.0)) * (0.75 + 0.25 * sin(uTime * 2.0 + h * 40.0)) * smoothstep(-0.1, 0.2, y); }
  if (uAur.r + uAur.g + uAur.b > 0.0) { float a = fbm(vec3(d.x * 3.0, uTime * 0.02, d.z * 3.0)); float band = smoothstep(0.15, 0.4, y) * smoothstep(0.75, 0.35, y); c += uAur * pow(a, 3.0) * band * 2.5; }
  float sd = max(0.0, dot(d, normalize(uSunDir)));
  c += uSunC * (smoothstep(1.0 - uSunS, 1.0 - uSunS * 0.7, sd) * 6.0 + pow(sd, 18.0) * 0.6 * uSunG + pow(sd, 3.0) * 0.18 * uSunG);
  if (uCloudA > 0.0) { vec2 cp = d.xz / max(0.08, d.y + uCloudH) * 0.6 + vec2(uTime * uCloudSp, 0.0); float cl = fbm(vec3(cp, 1.0)); float m = smoothstep(0.45, 0.75, cl) * smoothstep(-0.05, 0.25, y) * uCloudA;
    c = mix(c, uCloudC * (0.8 + 0.4 * cl) + uSunC * pow(sd, 6.0) * 0.4, m); }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  m.userData.uniforms = mat.uniforms;
  return m;
}

/** A distant silhouette ridge (mountains, city, coral, trees) as a flat shape at depth z. */
export function ridge(o: { z: number; y0: number; height: number; width: number; color: number; seed: number; detail?: number; sharp?: number; emissive?: number; spikes?: number; flat?: number; x?: number }) {
  const nz = noise3(o.seed);
  const shape = new THREE.Shape();
  const W = o.width, N = Math.round(60 * (o.detail ?? 1));
  shape.moveTo(-W / 2, o.y0 - 40);
  for (let i = 0; i <= N; i++) {
    const x = -W / 2 + (i / N) * W;
    let h = nz(x * 0.02 + 3, 0.5, o.seed * 0.1) * 1.4 - 0.2;
    h += (nz(x * 0.09, 1.5, 2) - 0.5) * 0.5 * (o.sharp ?? 1);
    if (o.spikes) h += Math.pow(nz(x * 0.4, 4, 4), 6) * o.spikes;
    if (o.flat) h = Math.max(h, o.flat);
    shape.lineTo(x, o.y0 + Math.max(0.05, h) * o.height);
  }
  shape.lineTo(W / 2, o.y0 - 40);
  shape.closePath();
  const g = new THREE.ShapeGeometry(shape, 1);
  const mat = new THREE.MeshBasicMaterial({ color: o.color, fog: true });
  if (o.emissive) mat.color.add(new THREE.Color(o.emissive));
  const m = new THREE.Mesh(g, mat);
  m.position.set(o.x ?? 0, 0, o.z);
  m.renderOrder = -5;
  return m;
}

// ---------------------------------------------------------------- fluids
export function fluidPlane(o: { kind: 'lava' | 'water' | 'cloud' | 'mercury' | 'void'; y: number; color: number; color2?: number; size?: number; z?: number; glow?: number }) {
  const size = o.size ?? 260;
  const g = new THREE.PlaneGeometry(size, size * 0.6, 1, 1); g.rotateX(-Math.PI / 2);
  let mat: THREE.Material;
  if (o.kind === 'lava' || o.kind === 'cloud' || o.kind === 'void') {
    mat = new THREE.ShaderMaterial({
      fog: true, transparent: o.kind === 'cloud', depthWrite: o.kind !== 'cloud',
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(o.color) }, uC2: { value: new THREE.Color(o.color2 ?? o.color) }, uT: { value: 0 }, uG: { value: o.glow ?? 1 }, uK: { value: o.kind === 'lava' ? 0 : o.kind === 'cloud' ? 1 : 2 } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `${NOISE_GLSL}
#include <fog_pars_fragment>
uniform vec3 uC, uC2; uniform float uT, uG, uK; varying vec3 vW;
void main(){
  vec3 p = vec3(vW.x * 0.12, vW.z * 0.12, uT * 0.05);
  float n = fbm(p + vec3(uT * 0.02, 0.0, 0.0)); float n2 = fbm(p * 2.5 - vec3(0.0, uT * 0.03, 0.0));
  vec3 c; float a = 1.0;
  if (uK < 0.5) { float v = voro(vec3(vW.xz * 0.25, uT * 0.08)).y; float crust = smoothstep(0.02, 0.18, v + n * 0.1); c = mix(uC2 * 3.5 * uG, uC * 0.06, crust) + uC2 * pow(n2, 3.0) * 1.2 * uG; }
  else if (uK < 1.5) { c = mix(uC, uC2, n); a = smoothstep(0.35, 0.65, n + n2 * 0.3) * 0.85; }
  else { c = uC * (0.3 + n * 0.5); }
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    });
  } else {
    const pm = procMat({ c1: o.color, c2: o.color2 ?? o.color, rough: o.kind === 'mercury' ? 0.08 : 0.04, metal: o.kind === 'mercury' ? 1 : 0, scale: 0.15, bump: 1.6, clearcoat: 1 });
    pm.transparent = o.kind === 'water'; pm.opacity = o.kind === 'water' ? 0.92 : 1;
    mat = pm;
  }
  const m = new THREE.Mesh(g, mat);
  m.position.set(0, o.y, o.z ?? -60);
  m.renderOrder = -2;
  return m;
}
export function tickFluid(m: THREE.Object3D, t: number) {
  const mat = (m as THREE.Mesh).material as THREE.ShaderMaterial;
  if (mat.uniforms?.uT) mat.uniforms.uT.value = t;
}

// ---------------------------------------------------------------- ambient emitters
export interface Ambient {
  rate: number; kind: number; color: number | number[]; hdr?: number; size: [number, number]; life: [number, number];
  /** spawn box relative to the camera target: x half-width, y range, z range */
  box: { x: number; y: [number, number]; z: [number, number] };
  vel: { x: [number, number]; y: [number, number]; z?: [number, number] };
  g?: number; drag?: number; spin?: number; alpha?: number; grow?: number; stretch?: number;
}

export function rng(seed: number) { return mulberry32(seed); }
