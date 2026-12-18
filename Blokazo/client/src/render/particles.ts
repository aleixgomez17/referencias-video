import * as THREE from 'three';
import type { FxDef, FxKind } from '@shared/characters/types.ts';

/** Sprite atlas frames (drawn procedurally on a canvas — no external assets). */
export const enum Sprite { SOFT = 0, SQUARE = 1, STAR = 2, RING = 3, NOTE = 4, PETAL = 5, SPARK = 6, PUFF = 7 }
const CELLS = 8;

function makeAtlas(): THREE.Texture {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S * CELLS; c.height = S;
  const g = c.getContext('2d')!;
  const cell = (i: number, draw: () => void) => { g.save(); g.translate(i * S + S / 2, S / 2); draw(); g.restore(); };
  // soft dot
  cell(0, () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  // square pixel (voxel bit)
  cell(1, () => { g.fillStyle = '#fff'; g.fillRect(-18, -18, 36, 36); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-24, -24, 48, 6); });
  // 4-point star
  cell(2, () => {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const rr = i % 2 ? 6 : 30; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.fill();
  });
  // ring (bubble)
  cell(3, () => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-8, -8, 5, 0, Math.PI * 2); g.fill(); });
  // music note
  cell(4, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-6, 14, 11, 8, -0.4, 0, Math.PI * 2); g.fill(); g.fillRect(3, -24, 6, 38); g.beginPath(); g.moveTo(9, -24); g.quadraticCurveTo(26, -14, 20, 0); g.quadraticCurveTo(20, -12, 9, -12); g.fill(); });
  // petal / leaf
  cell(5, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(22, 0, 0, 26); g.quadraticCurveTo(-22, 0, 0, -26); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 20); g.stroke(); });
  // spark streak
  cell(6, () => { const r = g.createLinearGradient(0, -30, 0, 30); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-4, -30, 8, 60); });
  // smoke puff (lumpy)
  cell(7, () => {
    for (const [x, y, rr] of [[-8, 4, 16], [8, 2, 15], [0, -8, 17], [2, 10, 12]]) {
      const r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface KindProfile { sprite: Sprite; additive: boolean; grow: number; flicker: number; wobble: number; drag: number; spin: number; glow: number }
const PROFILES: Record<FxKind, KindProfile> = {
  embers: { sprite: Sprite.SOFT, additive: true, grow: -0.6, flicker: 0.6, wobble: 0.6, drag: 0.6, spin: 0, glow: 3 },
  sparks: { sprite: Sprite.SPARK, additive: true, grow: -0.8, flicker: 0.2, wobble: 0, drag: 0.4, spin: 0, glow: 4 },
  smoke: { sprite: Sprite.PUFF, additive: false, grow: 2.2, flicker: 0, wobble: 0.4, drag: 0.8, spin: 0.4, glow: 0 },
  steam: { sprite: Sprite.PUFF, additive: false, grow: 2.5, flicker: 0, wobble: 0.5, drag: 1, spin: 0.4, glow: 0 },
  snow: { sprite: Sprite.SOFT, additive: false, grow: 0, flicker: 0, wobble: 1.5, drag: 1.2, spin: 0, glow: 0.4 },
  sparkles: { sprite: Sprite.STAR, additive: true, grow: -0.3, flicker: 1, wobble: 0.3, drag: 1, spin: 1, glow: 2.5 },
  glitter: { sprite: Sprite.STAR, additive: true, grow: -0.5, flicker: 1, wobble: 0.6, drag: 1.5, spin: 2, glow: 2.5 },
  stars: { sprite: Sprite.STAR, additive: true, grow: 0, flicker: 0.8, wobble: 0.2, drag: 0.5, spin: 0.5, glow: 3 },
  dust: { sprite: Sprite.PUFF, additive: false, grow: 1.5, flicker: 0, wobble: 0.3, drag: 2, spin: 0.3, glow: 0 },
  bubbles: { sprite: Sprite.RING, additive: true, grow: 0.3, flicker: 0, wobble: 1.4, drag: 1, spin: 0, glow: 1 },
  pixels: { sprite: Sprite.SQUARE, additive: true, grow: -0.5, flicker: 0.8, wobble: 0, drag: 2, spin: 0, glow: 2.5 },
  notes: { sprite: Sprite.NOTE, additive: true, grow: 0.2, flicker: 0, wobble: 1.2, drag: 1, spin: 0.3, glow: 2 },
  spores: { sprite: Sprite.SOFT, additive: true, grow: 0.3, flicker: 0.5, wobble: 1.6, drag: 1.4, spin: 0, glow: 2 },
  motes: { sprite: Sprite.SOFT, additive: true, grow: 0, flicker: 0.6, wobble: 1, drag: 1.2, spin: 0, glow: 2 },
  petals: { sprite: Sprite.PETAL, additive: false, grow: 0, flicker: 0, wobble: 2, drag: 1.5, spin: 2, glow: 0.3 },
  leaves: { sprite: Sprite.PETAL, additive: false, grow: 0, flicker: 0, wobble: 2, drag: 1.5, spin: 2, glow: 0 },
  crumbs: { sprite: Sprite.SQUARE, additive: false, grow: 0, flicker: 0, wobble: 0, drag: 0.4, spin: 1, glow: 0.2 },
  drips: { sprite: Sprite.SOFT, additive: false, grow: -0.2, flicker: 0, wobble: 0, drag: 0.2, spin: 0, glow: 0.5 },
  rain: { sprite: Sprite.SPARK, additive: true, grow: 0, flicker: 0, wobble: 0, drag: 0, spin: 0, glow: 1.2 },
};

const PROFILE_LIST = Object.values(PROFILES);

const VERT = /* glsl */`
attribute float aSize; attribute float aAlpha; attribute float aFrame; attribute float aRot; attribute vec3 aColor;
varying float vAlpha; varying float vFrame; varying float vRot; varying vec3 vColor;
uniform float uScale;
void main(){
  vAlpha = aAlpha; vFrame = aFrame; vRot = aRot; vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform sampler2D uAtlas;
varying float vAlpha; varying float vFrame; varying float vRot; varying vec3 vColor;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float c = cos(vRot), s = sin(vRot);
  p = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) discard;
  vec4 t = texture2D(uAtlas, vec2((vFrame + p.x) / ${CELLS}.0, 1.0 - p.y));
  float a = t.a * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * t.rgb, a);
}`;

class Pool {
  readonly points: THREE.Points;
  private n = 0;
  private pos: Float32Array; private vel: Float32Array; private col: Float32Array; private col0: Float32Array;
  private size: Float32Array; private size0: Float32Array; private alpha: Float32Array; private frame: Float32Array;
  private rot: Float32Array; private life: Float32Array; private age: Float32Array; private kind: Uint8Array; private grav: Float32Array; private seed: Float32Array;
  private geo = new THREE.BufferGeometry();
  constructor(readonly max: number, additive: boolean, atlas: THREE.Texture) {
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.col0 = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.size0 = new Float32Array(max); this.alpha = new Float32Array(max); this.frame = new Float32Array(max);
    this.rot = new Float32Array(max); this.life = new Float32Array(max); this.age = new Float32Array(max); this.kind = new Uint8Array(max); this.grav = new Float32Array(max); this.seed = new Float32Array(max);
    const g = this.geo;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aFrame', new THREE.BufferAttribute(this.frame, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uAtlas: { value: atlas }, uScale: { value: 600 } },
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
  }
  setScale(s: number) { (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = s; }
  spawn(p: THREE.Vector3, v: THREE.Vector3, color: THREE.Color, size: number, life: number, kind: number, gravity: number, frame: number) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.col0.set([color.r, color.g, color.b], i * 3);
    this.size0[i] = size; this.life[i] = life; this.age[i] = 0; this.kind[i] = kind; this.grav[i] = gravity; this.frame[i] = frame;
    this.seed[i] = Math.random() * 100; this.rot[i] = Math.random() * 6.28;
  }
  update(dt: number) {
    const kinds = PROFILE_LIST;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const j = --this.n;
        if (i !== j) this.copy(j, i);
        i--; continue;
      }
      const pr = kinds[this.kind[i]];
      const t = this.age[i] / this.life[i];
      const i3 = i * 3;
      const sd = this.seed[i];
      this.vel[i3 + 1] -= this.grav[i] * dt;
      const dr = Math.exp(-pr.drag * dt);
      this.vel[i3] *= dr; this.vel[i3 + 1] *= dr; this.vel[i3 + 2] *= dr;
      const wob = pr.wobble * Math.sin(this.age[i] * 3 + sd) * dt;
      this.pos[i3] += this.vel[i3] * dt + wob; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt + wob * 0.5;
      this.rot[i] += pr.spin * dt;
      this.size[i] = Math.max(0, this.size0[i] * (1 + pr.grow * t));
      const fadeIn = Math.min(1, t * 8);
      const flick = 1 - pr.flicker * 0.5 * (1 + Math.sin(this.age[i] * 25 + sd * 7));
      this.alpha[i] = fadeIn * (1 - t) * (1 - t * 0.2) * flick;
      const g = pr.glow * (1 - t * 0.5);
      const gl = Math.max(1, g);
      this.col[i3] = this.col0[i3] * gl; this.col[i3 + 1] = this.col0[i3 + 1] * gl; this.col[i3 + 2] = this.col0[i3 + 2] * gl;
    }
    const g = this.geo;
    for (const k of ['position', 'aColor', 'aSize', 'aAlpha', 'aFrame', 'aRot']) (g.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    g.setDrawRange(0, this.n);
  }
  private copy(from: number, to: number) {
    for (const a of [this.pos, this.vel, this.col, this.col0]) { a[to * 3] = a[from * 3]; a[to * 3 + 1] = a[from * 3 + 1]; a[to * 3 + 2] = a[from * 3 + 2]; }
    for (const a of [this.size, this.size0, this.alpha, this.frame, this.rot, this.life, this.age, this.grav, this.seed]) a[to] = a[from];
    this.kind[to] = this.kind[from];
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
  get count() { return this.n; }
}

/** Two pools (additive glow + alpha smoke) shared by everything in a scene. */
export class Particles {
  readonly group = new THREE.Group();
  private add: Pool; private alpha: Pool;
  private tmpC = new THREE.Color(); private tmpV = new THREE.Vector3();
  private kindIndex = new Map<FxKind, number>(Object.keys(PROFILES).map((k, i) => [k as FxKind, i]));
  constructor(max = 3000) {
    const atlas = makeAtlas();
    this.add = new Pool(max, true, atlas);
    this.alpha = new Pool(Math.floor(max / 2), false, atlas);
    this.group.add(this.alpha.points, this.add.points);
  }
  setViewportHeight(px: number) { const s = px * 0.9; this.add.setScale(s); this.alpha.setScale(s); }
  /** Emit one particle of an FxDef at world position p. scale = character world scale factor. */
  emit(fx: FxDef, p: THREE.Vector3, scale = 1, dir?: THREE.Vector3) {
    const pr = PROFILES[fx.kind];
    const sp = (fx.speed ?? 1) * scale;
    const spread = fx.spread ?? 0.3;
    const v = this.tmpV.set((Math.random() - 0.5) * 2 * spread, 1, (Math.random() - 0.5) * 2 * spread).normalize().multiplyScalar(sp * (0.6 + Math.random() * 0.6));
    if (dir) v.copy(dir).multiplyScalar(sp).add(new THREE.Vector3((Math.random() - 0.5) * spread * sp, (Math.random() - 0.5) * spread * sp, (Math.random() - 0.5) * spread * sp));
    if (fx.kind === 'snow' || fx.kind === 'drips' || fx.kind === 'rain' || fx.kind === 'petals' || fx.kind === 'leaves' || fx.kind === 'crumbs') {
      if (!dir) v.y = -Math.abs(v.y) * 0.4;
    }
    const c = this.tmpC.set(fx.color);
    if (fx.color2 !== undefined && Math.random() < 0.5) c.lerp(new THREE.Color(fx.color2), Math.random());
    const pool = pr.additive ? this.add : this.alpha;
    const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.15 * scale, (Math.random() - 0.5) * 0.1 * scale, (Math.random() - 0.5) * 0.15 * scale);
    pool.spawn(p.clone().add(jitter), v, c, (fx.size ?? 0.1) * scale * (0.7 + Math.random() * 0.6), (fx.life ?? 1.5) * (0.7 + Math.random() * 0.6), this.kindIndex.get(fx.kind)!, (fx.gravity ?? 0) * scale, pr.sprite);
  }
  update(dt: number) { this.add.update(dt); this.alpha.update(dt); }
  clear() { this.add.clear(); this.alpha.clear(); }
  get count() { return this.add.count + this.alpha.count; }
}

/** Emits a rig's FxDefs from its sockets at their rates. */
export class FxEmitter {
  private acc: number[];
  private p = new THREE.Vector3();
  constructor(readonly fxs: FxDef[], readonly sockets: (name: string, out: THREE.Vector3) => THREE.Vector3, readonly particles: Particles, public scale = 1) {
    this.acc = fxs.map(() => Math.random());
  }
  update(dt: number) {
    this.fxs.forEach((fx, i) => {
      this.acc[i] += fx.rate * dt;
      while (this.acc[i] >= 1) {
        this.acc[i] -= 1;
        this.particles.emit(fx, this.sockets(fx.socket, this.p), this.scale);
      }
    });
  }
}
