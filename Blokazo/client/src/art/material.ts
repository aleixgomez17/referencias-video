// Procedural PBR material for sculpted fighters: MeshPhysicalMaterial + per-zone surface shader.
// Each vertex carries (zoneLo, zoneHi) [flat], weight of zoneHi, SDF ambient occlusion and convexity.
// Zones define colour pair, pattern, scale, roughness, metalness, edge wear, subsurface and emission.
import * as THREE from 'three';

export const PATTERNS = ['plain', 'skin', 'cloth', 'leather', 'metal', 'hammered', 'rock', 'scales', 'fur', 'crystal', 'chitin', 'wood', 'feather', 'liquid', 'gel', 'energy', 'magma'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface ZoneDef {
  color: number;
  /** secondary colour (pattern accents, worn edges, cracks) */
  color2?: number;
  pattern?: Pattern;
  /** pattern frequency multiplier (1 = default feature size) */
  scale?: number;
  rough?: number;
  metal?: number;
  /** edge wear 0..1 (lighter/polished convex edges) */
  wear?: number;
  /** subsurface / wrap lighting 0..1 */
  sss?: number;
  /** emissive colour and strength */
  glow?: number;
  emissive?: number;
  /** animation speed of emissive flows */
  flow?: number;
  /** translucency (only on transparent pieces) */
  alpha?: number;
}

export const MAX_ZONES = 14;

const GLSL_COMMON = /* glsl */ `
uniform vec4 uZA[${MAX_ZONES}];
uniform vec4 uZB[${MAX_ZONES}];
uniform vec4 uZC[${MAX_ZONES}];
uniform vec4 uZD[${MAX_ZONES}];
uniform float uTime;
uniform vec3 uRim;
uniform float uRimAmt;
uniform vec4 uFlash;
uniform float uWorn;
varying vec3 vObj;
flat varying vec2 vZone;
varying vec2 vTA;
varying float vEdge;
float gWrap; vec3 gSSSTint; float gPx;
// fade factor for a pattern of the given spatial frequency (cycles per metre) at the current pixel footprint
float aaF(float freq){ return 1.0 - smoothstep(0.2, 0.55, gPx * freq); }
// minimum line width (in pattern units) to stay at least ~1 pixel wide
float aaW(float w, float freq){ return max(w, gPx * freq * 1.1); }

float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// voronoi: x = F1, y = F2 - F1 (cell edge), z = cell id hash
vec3 voro(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); float d1 = 8.0, d2 = 8.0; float id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec3 o = vec3(float(x), float(y), float(z)); vec3 r = o + h33(i + o) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; id = h13(i + o); } else if (d < d2) d2 = d;
  }
  d1 = sqrt(d1); d2 = sqrt(d2); return vec3(d1, d2 - d1, id);
}

struct Surf { vec3 col; float rough; float metal; float h; vec3 emis; float sss; float alpha; };

Surf zoneSurf(int z, vec3 p, float edge, float ao){
  vec4 A = uZA[z]; vec4 B = uZB[z]; vec4 C = uZC[z]; vec4 D = uZD[z];
  vec3 c1 = A.rgb; vec3 c2 = B.rgb; int pat = int(A.w + 0.5); float sc = B.w;
  Surf s; s.col = c1; s.rough = C.x; s.metal = C.y; s.h = 0.0; s.emis = vec3(0.0); s.sss = C.w; s.alpha = 1.0;
  vec3 q = p * sc;
  float n = fbm(q * 3.0);
  if (pat == 0) { // plain painted
    s.col = mix(c1, c2, smoothstep(0.35, 0.8, n) * 0.35); s.h = vn(q * 40.0) * 0.15;
  } else if (pat == 1) { // skin
    s.col = mix(c1, c2, smoothstep(0.3, 0.75, fbm(q * 2.0)) * 0.45);
    s.h = vn(q * 160.0) * 0.12 * aaF(160.0 * sc) + vn(q * 30.0) * 0.15; s.rough += (vn(q * 60.0) - 0.5) * 0.12;
  } else if (pat == 2) { // woven cloth
    float w = sin(q.x * 520.0 + q.z * 520.0) * sin(q.y * 520.0) * aaF(520.0 * sc / 6.28);
    float folds = fbm(q * vec3(2.0, 6.0, 2.0));
    s.col = mix(c1, c2, smoothstep(0.4, 0.8, folds) * 0.4) * (0.92 + 0.08 * w);
    s.h = w * 0.08 + folds * 0.6;
  } else if (pat == 3) { // leather
    vec3 v = voro(q * 55.0);
    float lf = aaF(55.0 * sc);
    s.col = mix(c1, c2, smoothstep(0.3, 0.8, n) * 0.5) * (0.9 + 0.1 * mix(0.5, smoothstep(0.0, 0.15, v.y), lf));
    s.h = mix(0.1, smoothstep(0.0, 0.2, v.y), lf) * 0.25 + n * 0.4;
  } else if (pat == 4) { // brushed metal
    float br = mix(0.5, vn(vec3(q.x * 120.0, q.y * 6.0, q.z * 120.0)), aaF(120.0 * sc));
    float scr = smoothstep(0.93, 1.0, vn(q * vec3(200.0, 10.0, 25.0)));
    s.col = c1 * (0.88 + 0.22 * br) + scr * 0.12; s.h = br * 0.05 + n * 0.08; s.rough += (br - 0.5) * 0.1;
  } else if (pat == 5) { // hammered metal
    vec3 v = voro(q * 18.0);
    s.col = c1 * (0.85 + 0.3 * v.x); s.h = v.x * v.x * 0.8; s.rough += v.x * 0.12;
  } else if (pat == 6 || pat == 16) { // rock / obsidian with magma fissures
    vec3 v = voro(q * 3.2);
    vec3 v2 = voro(q * 9.0 + 3.1);
    float region = smoothstep(0.38, 0.62, fbm(q * 0.8 + 11.0));
    float cw0 = mix(0.012, 0.06, fbm(q * 1.7)) * (pat == 16 ? 1.0 : 0.5);
    float cw = aaW(cw0, 3.2 * sc);
    float crack = (1.0 - smoothstep(0.0, cw, v.y)) * (pat == 16 ? region : 0.7) * (cw0 / cw);
    float fine = (1.0 - smoothstep(0.0, aaW(0.02, 9.0 * sc), v2.y)) * 0.5 * aaF(9.0 * sc * 4.0);
    float strata = fbm(q * vec3(2.0, 7.0, 2.0));
    float facet = v.x * 0.6 + v2.x * 0.3;
    s.col = mix(c1, c2, smoothstep(0.45, 0.9, strata) * 0.6 + facet * 0.15) * (1.0 - crack * 0.7) * (1.0 - fine * 0.25);
    float hcrack = (1.0 - smoothstep(0.0, cw * 3.5, v.y)) * (pat == 16 ? region : 0.7);
    s.h = n * 0.5 + facet * 0.7 - hcrack * 0.9;
    s.rough = mix(s.rough * 0.55, s.rough * 1.25, smoothstep(0.3, 0.7, fbm(q * 2.3 + 5.0)));
    if (pat == 16) {
      float heat = smoothstep(0.3, 0.75, fbm(q * 1.1 + vec3(0.0, -uTime * D.w * 0.25, 0.0)));
      float pulse = 0.8 + 0.2 * sin(uTime * 2.0 + q.y * 3.0);
      float hot = crack * heat * pulse;
      s.emis = D.rgb * (hot * 1.4 + crack * 0.06) + D.rgb * vec3(1.0, 0.35, 0.2) * crack * (1.0 - heat) * 0.12;
      s.col = mix(s.col, c2 * 0.25, hot);
    }
  } else if (pat == 7) { // scales
    vec3 v = voro(q * vec3(14.0, 22.0, 14.0));
    float dome = 1.0 - v.x * v.x;
    s.col = mix(c2, c1, smoothstep(0.0, 0.14, v.y)) * (0.9 + 0.2 * v.z);
    s.h = dome * 0.6 + smoothstep(0.0, 0.1, v.y) * 0.4;
  } else if (pat == 8) { // fur / hair
    float st = mix(0.5, vn(vec3(q.x * 140.0, q.y * 14.0, q.z * 140.0)), aaF(140.0 * sc));
    s.col = mix(c1, c2, smoothstep(0.3, 0.8, fbm(q * 2.5))) * (0.72 + 0.4 * st);
    s.h = st * 0.5; s.rough += 0.08;
  } else if (pat == 9) { // crystal
    vec3 v = voro(q * 7.0);
    s.col = mix(c1, c2, v.x); s.h = v.x * 1.2;
    s.emis = D.rgb * (0.35 + 0.65 * (1.0 - v.x)) * (0.8 + 0.2 * sin(uTime * 1.7 + v.z * 6.28));
  } else if (pat == 10) { // chitin (iridescence applied later)
    s.col = mix(c1, c2, smoothstep(0.4, 0.75, n) * 0.3); s.h = vn(q * 50.0) * 0.06;
  } else if (pat == 11) { // wood / bark
    float rings = fract(length(q.xz * 9.0) + fbm(q * vec3(1.0, 7.0, 1.0)) * 2.5);
    float grain = vn(vec3(q.x * 60.0, q.y * 4.0, q.z * 60.0));
    s.col = mix(c1, c2, smoothstep(0.2, 0.9, rings) * 0.6) * (0.85 + 0.25 * grain); s.h = grain * 0.6 + rings * 0.2;
  } else if (pat == 12) { // feathers
    vec3 v = voro(q * vec3(16.0, 9.0, 16.0));
    float barb = 0.5 + 0.5 * sin((q.x + q.z) * 900.0) * aaF(900.0 * sc / 6.28);
    s.col = mix(c2, c1, smoothstep(0.0, 0.5, 1.0 - v.x)) * (0.88 + 0.12 * barb);
    s.h = (1.0 - v.x) * 0.6 + barb * 0.05;
  } else if (pat == 13) { // liquid metal
    float rip = sin(dot(q, vec3(23.0, 31.0, 17.0)) + uTime * 2.4) * 0.5 + fbm(q * 3.0 + uTime * 0.25);
    s.col = mix(c1, c2, smoothstep(0.3, 0.9, rip) * 0.35); s.h = rip * 0.25;
  } else if (pat == 14) { // gel
    s.col = mix(c1, c2, n * 0.4); s.h = n * 0.2; s.alpha = 0.55;
    vec3 v = voro(q * 9.0 + vec3(0.0, uTime * 0.1, 0.0)); s.emis = D.rgb * smoothstep(0.08, 0.0, v.x) * 0.8;
  } else if (pat == 15) { // energy
    float e = fbm(q * 4.0 + vec3(0.0, -uTime * (0.6 + D.w), 0.0));
    s.col = c1 * 0.2; s.emis = mix(D.rgb, c2 * 2.0, smoothstep(0.4, 0.8, e)) * (0.6 + 0.9 * e); s.h = e * 0.2;
  }
  // non-pattern emission (glow zones)
  if (pat != 6 && pat != 16 && pat != 9 && pat != 14 && pat != 15) s.emis += D.rgb * (0.85 + 0.15 * sin(uTime * (1.0 + D.w * 3.0)));
  // edge wear: convex edges get lighter / polished, revealing colour 2 on metals
  float wear = C.z * uWorn;
  if (wear > 0.0) {
    float m = smoothstep(0.35, 0.8, edge) * (0.6 + 0.8 * vn(p * 70.0)) * wear;
    m = clamp(m, 0.0, 1.0);
    s.col = mix(s.col, s.metal > 0.5 ? c1 * 1.35 + 0.06 : mix(s.col * 1.35 + 0.04, c2, 0.4), m);
    s.rough = mix(s.rough, s.rough * 0.55, m);
  }
  // cavity grime
  s.col *= mix(0.6, 1.0, smoothstep(0.15, 0.9, ao));
  s.rough = clamp(s.rough, 0.04, 1.0);
  return s;
}
`;

export interface FighterMaterialOpts { rim: number; transparent?: boolean; zones: ZoneDef[] }

export type FighterMaterial = THREE.MeshPhysicalMaterial & { userData: { uniforms: Record<string, THREE.IUniform> } };

function srgbVec(hex: number, mul = 1) { const c = new THREE.Color(hex); return new THREE.Vector3(c.r * mul, c.g * mul, c.b * mul); }

/** Pack zones into the uniform arrays (THREE.Color does sRGB→linear when ColorManagement is on). */
export function packZones(zones: ZoneDef[], u: Record<string, THREE.IUniform>) {
  for (let i = 0; i < MAX_ZONES; i++) {
    const z = zones[i] ?? zones[0];
    const a = srgbVec(z.color), b = srgbVec(z.color2 ?? z.color);
    const pat = PATTERNS.indexOf(z.pattern ?? 'plain');
    (u.uZA.value as THREE.Vector4[])[i].set(a.x, a.y, a.z, pat);
    (u.uZB.value as THREE.Vector4[])[i].set(b.x, b.y, b.z, (z.scale ?? 1) * 1.0);
    (u.uZC.value as THREE.Vector4[])[i].set(z.rough ?? (pat === 4 || pat === 5 ? 0.35 : 0.6), z.metal ?? (pat === 4 || pat === 5 || pat === 13 ? 1 : 0), z.wear ?? 0, z.sss ?? (pat === 1 ? 0.35 : pat === 14 ? 0.7 : 0));
    const e = srgbVec(z.emissive ?? 0x000000, z.glow ?? (z.emissive ? 1.5 : 0));
    (u.uZD.value as THREE.Vector4[])[i].set(e.x, e.y, e.z, z.flow ?? 1);
  }
}

export function createFighterMaterial(o: FighterMaterialOpts): FighterMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.6, metalness: 0, transparent: !!o.transparent, depthWrite: !o.transparent,
    side: o.transparent ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1.0,
    clearcoat: 0.0, sheen: 0.0,
  }) as FighterMaterial;
  const v4 = () => Array.from({ length: MAX_ZONES }, () => new THREE.Vector4());
  const uniforms: Record<string, THREE.IUniform> = {
    uZA: { value: v4() }, uZB: { value: v4() }, uZC: { value: v4() }, uZD: { value: v4() },
    uTime: { value: 0 }, uRim: { value: new THREE.Color(o.rim) }, uRimAmt: { value: 0.55 },
    uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uWorn: { value: 1 },
  };
  packZones(o.zones, uniforms);
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSurf; attribute float aEdge;
varying vec3 vObj; flat varying vec2 vZone; varying vec2 vTA; varying float vEdge;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vObj = position; vZone = aSurf.xy; vTA = aSurf.zw; vEdge = aEdge;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
  gPx = length(fwidth(vObj));
  float tz = vTA.x; float aw = fwidth(tz) * 0.75 + 1e-3;
  float wHi = smoothstep(0.5 - aw, 0.5 + aw, tz);
  int zl = int(vZone.x + 0.5); int zh = int(vZone.y + 0.5);
  float ao = vTA.y;
  Surf S = zoneSurf(zl, vObj, vEdge, ao);
  if (zh != zl && wHi > 0.001) {
    Surf S2 = zoneSurf(zh, vObj, vEdge, ao);
    S.col = mix(S.col, S2.col, wHi); S.rough = mix(S.rough, S2.rough, wHi); S.metal = mix(S.metal, S2.metal, wHi);
    S.h = mix(S.h, S2.h, wHi); S.emis = mix(S.emis, S2.emis, wHi); S.sss = mix(S.sss, S2.sss, wHi); S.alpha = mix(S.alpha, S2.alpha, wHi);
  }
  diffuseColor.rgb = S.col;
  gWrap = S.sss; gSSSTint = vec3(1.0, 0.45, 0.32);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = S.rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = S.metal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
    float det = dot(sx, r1);
    float bh = S.h * 0.0035 * (1.0 - smoothstep(0.004, 0.012, gPx) * 0.6);
    vec3 g = sign(det) * (dFdx(bh) * r1 + dFdy(bh) * r2);
    normal = normalize(abs(det) * normal - g);
  }
  {
    // chitin iridescence: hue drifts with the viewing angle
    int pz = int(uZA[wHi > 0.5 ? zh : zl].w + 0.5);
    if (pz == 10) {
      float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      vec3 iri = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + ndv * 1.3 + 0.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * iri * 1.6, 0.55);
    }
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += S.emis;
  {
    float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += uRim * fr * uRimAmt * (0.35 + 0.65 * clamp(normal.y * 0.5 + 0.6, 0.0, 1.0));
  }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= mix(0.25, 1.0, ao);
  reflectedLight.indirectSpecular *= mix(0.4, 1.0, ao);
  reflectedLight.directDiffuse *= mix(0.65, 1.0, ao);`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uFlash.rgb, uFlash.a);`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `vec3 wrapIrr = saturate((dot(geometryNormal, directLight.direction) + gWrap) / (1.0 + gWrap)) * directLight.color;
	wrapIrr *= mix(vec3(1.0), gSSSTint, gWrap * 0.7 * (1.0 - dotNL));
	reflectedLight.directDiffuse += wrapIrr * BRDF_Lambert( material.diffuseColor );`));
    if (o.transparent) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
  { float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0); gl_FragColor.a = clamp(S.alpha + fr * 0.45, 0.0, 1.0); }`);
  };
  mat.customProgramCacheKey = () => 'fighter' + (o.transparent ? 'T' : 'O');
  return mat;
}

/** Inverted-hull outline material (skinning-aware): pushes the surface along its normal in view space. */
export function createOutlineMaterial(color = 0x07050c, width = 0.006) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOW = { value: width };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uOW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed += normalize(normal) * uOW;`);
  };
  m.customProgramCacheKey = () => 'outline' + width;
  return m;
}
