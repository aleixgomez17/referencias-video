// Pooled instanced-quad particles. One draw call per blend mode. Kinds:
// 0 streak (stretched along velocity: sparks, slashes)   1 glow (soft disc)   2 smoke (soft, alpha)
// 3 shard (sharp diamond)   4 star (4-point flare)   5 ring (thin annulus)
import * as THREE from 'three';

export interface PSpawn {
  x: number; y: number; z?: number;
  vx?: number; vy?: number; vz?: number;
  color: THREE.Color | number;
  /** HDR intensity multiplier (>1 blooms) */
  hdr?: number;
  size: number;
  /** end size factor */
  grow?: number;
  life: number; // seconds
  kind?: number;
  /** gravity (u/s², positive = down) */
  g?: number;
  drag?: number;
  stretch?: number;
  rot?: number; spin?: number;
  alpha?: number;
}

const VERT = /* glsl */ `
attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iCol; attribute vec4 iP; // size, life01, kind, stretch
attribute vec2 iRot;
varying vec4 vCol; varying vec2 vUv; varying float vKind; varying float vLife;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  float size = iP.x; float kind = iP.z;
  vec2 corner = position.xy; // -0.5..0.5
  vec2 axis = vec2(cos(iRot.x), sin(iRot.x));
  float len = size, wid = size;
  if (kind < 0.5) {
    vec3 vv = (viewMatrix * vec4(iVel, 0.0)).xyz;
    float sp = length(vv.xy);
    if (sp > 1e-4) axis = vv.xy / sp;
    len = size + sp * iP.w;
    wid = size * 0.28;
  }
  vec2 perp = vec2(-axis.y, axis.x);
  mv.xy += axis * corner.x * len + perp * corner.y * wid;
  gl_Position = projectionMatrix * mv;
  vCol = iCol; vUv = corner * 2.0; vKind = kind; vLife = iP.y;
}`;
const FRAG = /* glsl */ `
varying vec4 vCol; varying vec2 vUv; varying float vKind; varying float vLife;
uniform float uAlphaMode;
void main() {
  float r = length(vUv);
  float a;
  if (vKind < 0.5) { a = (1.0 - smoothstep(0.0, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.2, 1.0, abs(vUv.y))); a = pow(a, 0.8); }
  else if (vKind < 1.5) a = pow(max(0.0, 1.0 - r), 2.0);
  else if (vKind < 2.5) a = smoothstep(1.0, 0.0, r) * 0.55;
  else if (vKind < 3.5) { float d = abs(vUv.x) * 0.55 + abs(vUv.y); a = 1.0 - smoothstep(0.8, 1.0, d); }
  else if (vKind < 4.5) { float c = max(1.0 - abs(vUv.x) * 6.0 * (0.4 + abs(vUv.y)), 0.0) + max(1.0 - abs(vUv.y) * 6.0 * (0.4 + abs(vUv.x)), 0.0); a = clamp(c, 0.0, 1.0) * (1.0 - r * 0.6) + pow(max(0.0, 1.0 - r), 4.0); }
  else { a = smoothstep(0.78, 0.9, r) * (1.0 - smoothstep(0.92, 1.0, r)); }
  a *= vCol.a;
  if (a < 0.003) discard;
  if (uAlphaMode > 0.5) gl_FragColor = vec4(vCol.rgb, a);
  else gl_FragColor = vec4(vCol.rgb * a, a);
}`;

class Pool {
  readonly mesh: THREE.Mesh;
  private n = 0;
  private pos: Float32Array; private vel: Float32Array; private col: Float32Array; private prm: Float32Array; private rot: Float32Array;
  // simulation data
  private life: Float32Array; private maxLife: Float32Array; private size0: Float32Array; private grow: Float32Array;
  private g: Float32Array; private drag: Float32Array; private spin: Float32Array; private a0: Float32Array;
  private geo: THREE.InstancedBufferGeometry;
  constructor(readonly cap: number, additive: boolean) {
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index; g.attributes.position = base.attributes.position;
    const mk = (n: number) => { const a = new Float32Array(cap * n); return a; };
    this.pos = mk(3); this.vel = mk(3); this.col = mk(4); this.prm = mk(4); this.rot = mk(2);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iVel', new THREE.InstancedBufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iCol', new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(this.prm, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iRot', new THREE.InstancedBufferAttribute(this.rot, 2).setUsage(THREE.DynamicDrawUsage));
    this.life = new Float32Array(cap); this.maxLife = new Float32Array(cap); this.size0 = new Float32Array(cap); this.grow = new Float32Array(cap);
    this.g = new Float32Array(cap); this.drag = new Float32Array(cap); this.spin = new Float32Array(cap); this.a0 = new Float32Array(cap);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uAlphaMode: { value: additive ? 0 : 1 } },
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 20 : 10;
    g.instanceCount = 0;
  }
  spawn(s: PSpawn) {
    let i = this.n;
    if (i >= this.cap) { i = Math.floor(Math.random() * this.cap); } else this.n++;
    const c = typeof s.color === 'number' ? _c.setHex(s.color) : _c.copy(s.color);
    const h = s.hdr ?? 1;
    this.pos.set([s.x, s.y, s.z ?? 0], i * 3);
    this.vel.set([s.vx ?? 0, s.vy ?? 0, s.vz ?? 0], i * 3);
    this.col.set([c.r * h, c.g * h, c.b * h, s.alpha ?? 1], i * 4);
    this.prm.set([s.size, 0, s.kind ?? 1, s.stretch ?? 0.06], i * 4);
    this.rot.set([s.rot ?? Math.random() * 6.283, 0], i * 2);
    this.life[i] = 0; this.maxLife[i] = s.life; this.size0[i] = s.size; this.grow[i] = s.grow ?? 1;
    this.g[i] = s.g ?? 0; this.drag[i] = s.drag ?? 0; this.spin[i] = s.spin ?? 0; this.a0[i] = s.alpha ?? 1;
  }
  update(dt: number) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) {
        // swap-remove
        n--;
        if (i !== n) this.move(n, i);
        i--;
        continue;
      }
      const t = this.life[i] / this.maxLife[i];
      const d = Math.max(0, 1 - this.drag[i] * dt);
      const v = i * 3;
      this.vel[v] *= d; this.vel[v + 1] = this.vel[v + 1] * d - this.g[i] * dt; this.vel[v + 2] *= d;
      this.pos[v] += this.vel[v] * dt; this.pos[v + 1] += this.vel[v + 1] * dt; this.pos[v + 2] += this.vel[v + 2] * dt;
      this.prm[i * 4] = this.size0[i] * (1 + (this.grow[i] - 1) * t);
      this.prm[i * 4 + 1] = t;
      // fade: quick in, eased out
      this.col[i * 4 + 3] = this.a0[i] * Math.min(1, t * 12) * (1 - t * t);
      this.rot[i * 2] += this.spin[i] * dt;
    }
    this.n = n;
    this.geo.instanceCount = n;
    for (const k of ['iPos', 'iVel', 'iCol', 'iP', 'iRot']) (this.geo.attributes[k] as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  private move(from: number, to: number) {
    this.pos.copyWithin(to * 3, from * 3, from * 3 + 3); this.vel.copyWithin(to * 3, from * 3, from * 3 + 3);
    this.col.copyWithin(to * 4, from * 4, from * 4 + 4); this.prm.copyWithin(to * 4, from * 4, from * 4 + 4); this.rot.copyWithin(to * 2, from * 2, from * 2 + 2);
    this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from]; this.size0[to] = this.size0[from]; this.grow[to] = this.grow[from];
    this.g[to] = this.g[from]; this.drag[to] = this.drag[from]; this.spin[to] = this.spin[from]; this.a0[to] = this.a0[from];
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  get count() { return this.n; }
}
const _c = new THREE.Color();

export class Particles {
  readonly group = new THREE.Group();
  readonly add: Pool;
  readonly alpha: Pool;
  constructor(cap = 4096) {
    this.add = new Pool(cap, true);
    this.alpha = new Pool(cap / 4, false);
    this.group.add(this.alpha.mesh, this.add.mesh);
  }
  spawn(s: PSpawn) { (s.kind === 2 ? this.alpha : this.add).spawn(s); }
  update(dt: number) { this.add.update(dt); this.alpha.update(dt); }
  clear() { this.add.clear(); this.alpha.clear(); }
}
