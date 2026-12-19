// Assembles a baked fighter into Three.js objects: one Skeleton, skinned SDF pieces, rigid props
// attached to bones, eyes with lids, inverted-hull outline, per-skin recolouring and expressions.
import * as THREE from 'three';
import type { CharacterDef, SkinDef, RecolorRule } from '@shared/characters/types.ts';
import type { Baked } from './bake.ts';
import { artHash, skeletonFor } from './bake.ts';
import { cacheGet, cachePut } from './cache.ts';
import { createFighterMaterial, createOutlineMaterial, packZones, type FighterMaterial, type ZoneDef } from './material.ts';
import type { ArtDef, EyeDef } from './types.ts';
import { ART } from './characters/index.ts';
import { headPts } from './anatomy.ts';
import BakeWorker from './bake.worker.ts?worker&inline';

// ---------------------------------------------------------------- worker pool
type Job = { id: string; res: (b: Baked) => void; rej: (e: Error) => void };
const queue: Job[] = [];
const idle: Worker[] = [];
let poolSize = 0;
const MAX_WORKERS = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
function pump() {
  while (queue.length) {
    let w = idle.pop();
    if (!w && poolSize < MAX_WORKERS) { w = new BakeWorker(); poolSize++; }
    if (!w) return;
    const job = queue.shift()!;
    const worker = w;
    worker.onmessage = (e: MessageEvent<{ ok: boolean; baked: Baked; error?: string }>) => {
      idle.push(worker);
      if (e.data.ok) job.res(e.data.baked); else job.rej(new Error(e.data.error));
      pump();
    };
    worker.postMessage({ id: job.id });
  }
}
const inflight = new Map<string, Promise<Baked>>();
export function bakeFighter(id: string): Promise<Baked> {
  const def = ART[id];
  if (!def) return Promise.reject(new Error('no art for ' + id));
  const key = `${id}:${artHash(def)}`;
  let p = inflight.get(key);
  if (!p) {
    p = (async () => {
      const hit = await cacheGet(key);
      if (hit) return hit;
      const baked = await new Promise<Baked>((res, rej) => { queue.push({ id, res, rej }); pump(); });
      cachePut(key, baked);
      return baked;
    })();
    inflight.set(key, p);
  }
  return p;
}

// ---------------------------------------------------------------- recolour
function applyRules(hex: number, rules: RecolorRule[]) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  for (const r of rules) {
    const hd = hsl.h * 360;
    if (r.minSat !== undefined && hsl.s < r.minSat) continue;
    if (r.hue) {
      const [a, b] = r.hue;
      const inside = a <= b ? hd >= a && hd <= b : hd >= a || hd <= b;
      if (!inside) continue;
    }
    if (r.setHue !== undefined) hsl.h = (r.setHue % 360) / 360;
    if (r.shift !== undefined) hsl.h = (((hsl.h * 360 + r.shift) % 360) + 360) % 360 / 360;
    if (r.sat !== undefined) hsl.s = Math.min(1, hsl.s * r.sat);
    if (r.light !== undefined) hsl.l = Math.min(1, hsl.l * r.light);
  }
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c.getHex();
}
export function recolorZones(zones: ZoneDef[], skin?: SkinDef): ZoneDef[] {
  if (!skin?.recolor?.length) return zones;
  const R = skin.recolor;
  return zones.map((z) => ({
    ...z,
    color: applyRules(z.color, R),
    color2: z.color2 !== undefined ? applyRules(z.color2, R) : undefined,
    emissive: z.emissive !== undefined ? applyRules(z.emissive, R) : undefined,
  }));
}

// ---------------------------------------------------------------- eyes
const EYE_GLSL_V = 'varying vec3 vEyeN;';
function eyeMaterial(e: EyeDef) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 });
  const iris = new THREE.Color(e.iris);
  const glow = e.glow ?? (e.style === 'beast' ? 0.6 : 0.25);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIris = { value: iris };
    sh.uniforms.uIrisSize = { value: e.irisSize ?? 0.58 };
    sh.uniforms.uSlit = { value: e.pupil === 'slit' ? 1 : 0 };
    sh.uniforms.uGlowE = { value: glow };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + EYE_GLSL_V)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeN = normalize(position);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${EYE_GLSL_V}
uniform vec3 uIris; uniform float uIrisSize; uniform float uSlit; uniform float uGlowE;
float eh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 q = vEyeN.xy; float r = length(q) / uIrisSize; float front = step(0.0, vEyeN.z);
  float ang = atan(q.y, q.x);
  float fib = 0.75 + 0.25 * sin(ang * 38.0 + eh(vec2(floor(ang * 6.0), 1.0)) * 6.0) * smoothstep(0.3, 0.9, r);
  vec3 sclera = vec3(0.86, 0.83, 0.8) * mix(1.0, 0.78, smoothstep(0.6, 1.0, length(q)));
  vec3 irisC = uIris * fib * mix(1.25, 0.65, r) ;
  float limbal = smoothstep(0.75, 1.0, r);
  irisC = mix(irisC, uIris * 0.15, limbal);
  float pr = uSlit > 0.5 ? length(vec2(q.x / (uIrisSize * 0.16), q.y / (uIrisSize * 0.85))) : length(q) / (uIrisSize * 0.42);
  float isIris = front * (1.0 - smoothstep(0.96, 1.02, r));
  float isPupil = front * (1.0 - smoothstep(0.9, 1.05, pr));
  diffuseColor.rgb = mix(sclera, irisC, isIris);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01), isPupil);
  float eGlow = isIris * (1.0 - isPupil) * uGlowE;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uIris * eGlow;');
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}

export class Eyes {
  group: THREE.Group[] = [];
  balls: THREE.Mesh[] = [];
  upper: THREE.Mesh[] = [];
  lower: THREE.Mesh[] = [];
  glowMats: THREE.MeshBasicMaterial[] = [];
  private blink = 0;
  private nextBlink = 2;
  private blinkT = -1;
  open = 1; // 0 closed .. 1 open (mood)
  squint = 0;
  constructor(public def: EyeDef, head: THREE.Bone, headBind: THREE.Vector3, at: THREE.Vector3, lidColor: number) {
    if (def.style === 'none') return;
    const R = def.r ?? 0.02;
    const sides = def.single ? [1] : [1, -1];
    for (const sd of sides) {
      const g = new THREE.Group();
      g.position.set(at.x * sd, at.y, at.z).sub(headBind);
      const gz = def.gaze ?? [0, 0, 0];
      g.rotation.set(THREE.MathUtils.degToRad(gz[0]), THREE.MathUtils.degToRad(gz[1] * sd), THREE.MathUtils.degToRad(gz[2] * sd));
      head.add(g);
      this.group.push(g);
      if (def.style === 'glow') {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.iris).multiplyScalar(def.glow ?? 5), toneMapped: false });
        const geo = new THREE.SphereGeometry(R, 20, 12);
        geo.scale(1.45, 0.5, 0.55);
        const mesh = new THREE.Mesh(geo, m);
        mesh.rotation.z = THREE.MathUtils.degToRad(-14 * sd);
        g.add(mesh);
        this.balls.push(mesh);
        this.glowMats.push(m);
        continue;
      }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), eyeMaterial(def));
      g.add(ball);
      this.balls.push(ball);
      const lidMat = new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.6 });
      const mkLid = (top: boolean) => {
        const geo = new THREE.SphereGeometry(R * 1.07, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
        if (!top) geo.rotateX(Math.PI);
        const piv = new THREE.Mesh(geo, lidMat);
        g.add(piv);
        return piv;
      };
      this.upper.push(mkLid(true));
      this.lower.push(mkLid(false));
    }
    this.apply();
  }
  /** look offset in radians (yaw, pitch) */
  look(yaw: number, pitch: number) { for (const b of this.balls) if (this.def.style !== 'glow') b.rotation.set(-pitch, yaw, 0); }
  update(dt: number) {
    this.nextBlink -= dt;
    if (this.nextBlink <= 0 && this.blinkT < 0) { this.blinkT = 0; this.nextBlink = 2.2 + Math.random() * 3.5; }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const t = this.blinkT / 0.16;
      this.blink = t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) / 0.55);
      if (t >= 1) { this.blinkT = -1; this.blink = 0; }
    }
    this.apply();
  }
  private apply() {
    const openAmt = Math.max(0, Math.min(1, this.open * (1 - this.blink)));
    // upper lid: hemisphere rotated forward to cover; open → tilted back
    const upClosed = 0.22, upOpen = -0.5 + this.squint * 0.3;
    for (const l of this.upper) l.rotation.x = upClosed + (upOpen - upClosed) * openAmt;
    for (const l of this.lower) l.rotation.x = (0.62 - this.squint * 0.3) * (0.5 + 0.5 * openAmt);
    if (this.def.style === 'glow') for (const b of this.balls) b.scale.y = Math.max(0.08, openAmt);
  }
}

// ---------------------------------------------------------------- model
export type Mood = 'normal' | 'anger' | 'pain' | 'victory';

export class FighterModel {
  readonly root = new THREE.Group();
  readonly bones = new Map<string, THREE.Bone>();
  readonly bind = new Map<string, THREE.Vector3>();
  skeleton!: THREE.Skeleton;
  materials: FighterMaterial[] = [];
  outlines: THREE.Object3D[] = [];
  eyes!: Eyes;
  zones: ZoneDef[] = [];
  time = 0;
  mood: Mood = 'normal';
  private moodW = { anger: 0, pain: 0, victory: 0 };

  constructor(readonly def: ArtDef, readonly baked: Baked, readonly char?: CharacterDef) {
    // skeleton
    const bones: THREE.Bone[] = [];
    for (const b of baked.bones) {
      const bone = new THREE.Bone();
      bone.name = b.name;
      const pos = new THREE.Vector3(...b.pos);
      this.bind.set(b.name, pos);
      if (b.parent) { const par = this.bones.get(b.parent)!; bone.position.copy(pos).sub(this.bind.get(b.parent)!); par.add(bone); }
      else { bone.position.copy(pos); this.root.add(bone); }
      this.bones.set(b.name, bone);
      bones.push(bone);
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(bones);
    this.zones = baked.zones.map((z) => def.zones[z]);
    const rim = char?.rim ?? 0xffffff;
    const opaque = createFighterMaterial({ rim, zones: this.zones });
    const trans = createFighterMaterial({ rim, zones: this.zones, transparent: true });
    this.materials.push(opaque, trans);
    const outlineMat = createOutlineMaterial(0x07050a, 0.0042 * (def.prop.height / 1.8));
    const outlineThin = createOutlineMaterial(0x07050a, 0.0016 * (def.prop.height / 1.8));
    for (const piece of baked.pieces) {
      const d = piece.data;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3));
      geo.setAttribute('aSurf', new THREE.BufferAttribute(d.surf, 4));
      geo.setAttribute('aEdge', new THREE.BufferAttribute(d.edge, 1));
      geo.setIndex(new THREE.BufferAttribute(d.indices, 1));
      const mat = piece.def.transparent ? trans : opaque;
      let mesh: THREE.Mesh;
      if (piece.def.rigidBone === undefined) {
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(d.skinIndex, 4));
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(d.skinWeight, 4));
        const sm = new THREE.SkinnedMesh(geo, mat);
        sm.bind(this.skeleton, new THREE.Matrix4());
        sm.frustumCulled = false;
        mesh = sm;
        this.root.add(sm);
        if (def.outline !== false && !piece.def.transparent && piece.def.name !== 'head') {
          const o = new THREE.SkinnedMesh(geo, piece.def.name === 'hands' ? outlineThin : outlineMat);
          o.bind(this.skeleton, new THREE.Matrix4());
          o.frustumCulled = false;
          this.root.add(o);
          this.outlines.push(o);
        }
      } else {
        mesh = new THREE.Mesh(geo, mat);
        const bone = bones[piece.def.rigidBone];
        if (piece.def.local) {
          const r = piece.def.attachRot ?? [0, 0, 0];
          mesh.rotation.set(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]));
        } else mesh.position.copy(this.bind.get(bone.name)!).negate();
        bone.add(mesh);
        mesh.name = piece.def.name;
        if (def.outline !== false && !piece.def.transparent) {
          const o = new THREE.Mesh(geo, outlineMat);
          mesh.add(o);
          this.outlines.push(o);
        }
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    // eyes
    const sk = skeletonFor(def);
    const hp = headPts(sk);
    const eyeAt = def.eyes.at ?? (def.eyes.hf ? hp.at(...def.eyes.hf) : hp.eye);
    const skinZone = this.zones[0];
    const eyeDef = { ...def.eyes, r: def.eyes.r ?? (def.eyes.rf ?? 0.071) * sk.headLen };
    this.eyes = new Eyes(eyeDef, this.bones.get('head')!, this.bind.get('head')!, new THREE.Vector3(...eyeAt), def.eyes.lid ?? skinZone.color);
  }

  setSkin(skin?: SkinDef) {
    const z = recolorZones(this.zones, skin);
    for (const m of this.materials) packZones(z, m.userData.uniforms);
    if (this.eyes.glowMats.length && skin?.recolor) {
      const c = new THREE.Color(applyRules(this.def.eyes.iris, skin.recolor)).multiplyScalar(this.def.eyes.glow ?? 5);
      for (const m of this.eyes.glowMats) m.color.copy(c);
    }
  }
  setOutline(on: boolean) { for (const o of this.outlines) o.visible = on; }
  private opacity = 1;
  private outlineOn = true;
  /** fade the whole fighter (invisibility passives); outlines hide while faded */
  setOpacity(a: number) {
    if (Math.abs(a - this.opacity) < 0.005) return;
    const was = this.opacity < 0.999, now = a < 0.999;
    this.opacity = a;
    this.root.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        if (m.userData.baseTransparent === undefined) { m.userData.baseTransparent = m.transparent; m.userData.baseOpacity = m.opacity; m.userData.baseDepthWrite = m.depthWrite; }
        m.opacity = m.userData.baseOpacity * a;
        if (was !== now) { m.transparent = now || m.userData.baseTransparent; m.depthWrite = now ? false : m.userData.baseDepthWrite; m.needsUpdate = true; }
      }
    });
    if (was !== now) { if (now) { this.outlineOn = this.outlines[0]?.visible ?? true; this.setOutline(false); } else this.setOutline(this.outlineOn); }
  }
  flash(color: THREE.ColorRepresentation, amount: number) {
    for (const m of this.materials) { const u = m.userData.uniforms.uFlash.value as THREE.Vector4; const c = new THREE.Color(color); u.set(c.r, c.g, c.b, amount); }
  }
  setMood(m: Mood) { this.mood = m; }

  /** call after the animation pose is applied: time uniforms, blinking, expression layer */
  update(dt: number) {
    this.time += dt;
    for (const m of this.materials) m.userData.uniforms.uTime.value = this.time;
    const k = 1 - Math.exp(-dt * 10);
    for (const key of ['anger', 'pain', 'victory'] as const) this.moodW[key] += ((this.mood === key ? 1 : 0) - this.moodW[key]) * k;
    const { anger, pain, victory } = this.moodW;
    this.eyes.open = 1 - pain * 0.55 - anger * 0.12 + victory * 0.05;
    this.eyes.squint = anger * 0.8 + pain * 0.5 - victory * 0.2;
    this.eyes.update(dt);
    const bl = this.bones.get('browL'), br = this.bones.get('browR'), jaw = this.bones.get('jaw');
    const hl = this.def.prop.height * (this.def.prop.head ?? 0.18);
    if (bl && br) {
      const down = (anger * 0.07 - pain * 0.02 + victory * 0.03) * hl;
      const tilt = anger * 0.35 - pain * 0.4;
      bl.position.y = this.bind.get('browL')!.y - this.bind.get('head')!.y - down;
      br.position.y = this.bind.get('browR')!.y - this.bind.get('head')!.y - down;
      bl.rotation.z = -tilt; br.rotation.z = tilt;
    }
    if (jaw) jaw.rotation.x = pain * 0.32 + anger * 0.1 + victory * 0.18;
  }
}

const meshCache = new Map<string, Promise<Baked>>();
export async function loadFighter(id: string, char?: CharacterDef): Promise<FighterModel> {
  const def = ART[id];
  if (!meshCache.has(id)) meshCache.set(id, bakeFighter(id));
  const baked = await meshCache.get(id)!;
  return new FighterModel(def, baked, char);
}
export function hasArt(id: string) { return !!ART[id]; }
