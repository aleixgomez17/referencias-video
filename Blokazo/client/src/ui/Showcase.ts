// 3D backdrop for the menus: a dark lit studio (polished floor, curved cyclorama tinted by the
// current accent, light shafts and embers) with up to four posed fighters. Also renders portraits.
import * as THREE from 'three';
import { ROSTER, byId } from '@shared/characters/index.ts';
import { S, type Fighter } from '@shared/sim/types.ts';
import { loadFighter, type FighterModel, type Mood } from '../art/fighter.ts';
import { ART } from '../art/characters/index.ts';
import { Animator } from '../anim/Animator.ts';
import { makeEnvironment, makeLightRig, setupRenderer, type LightRig } from '../render/lighting.ts';
import { Post, type Quality } from '../render/post.ts';
import { SkinFx } from '../fx/SkinFx.ts';

export interface ActorSpec { id: string; skin?: number; x?: number; z?: number; yaw?: number; clip?: 'idle' | 'victory' | 'taunt' | 'entrance'; mood?: Mood; scale?: number }

class Actor {
  readonly holder = new THREE.Group();
  model: FighterModel | null = null;
  anim: Animator | null = null;
  fx: SkinFx | null = null;
  spec: ActorSpec | null = null;
  key = '';
  t = 0;
  appear = 0;
  private fake = { st: S.IDLE, hitlag: 0, ci: 0, vx: 0, vy: 0, face: 1, gnd: 0, t: 0, mf: 0, charge: 0, tumble: 0, kx: 0, ky: 0, x: 0, y: 0, move: -1, status: 0, marks: [0, 0, 0, 0], pv: [0, 0, 0, 0, 0, 0], aux: [0, 0, 0, 0], jumps: 1, shield: 50, dmg: 0, spd: 1 } as unknown as Fighter;
  private loading = 0;

  async set(spec: ActorSpec | null) {
    const key = spec ? `${spec.id}:${spec.skin ?? 0}` : '';
    this.spec = spec;
    if (key === this.key) { this.applySpec(); return; }
    this.key = key;
    const ticket = ++this.loading;
    if (!spec) { this.clear(); return; }
    const c = byId(spec.id);
    if (!c || !ART[c.id]) { this.clear(); return; }
    const model = await loadFighter(c.id, c);
    if (ticket !== this.loading) return;
    this.clear();
    model.setSkin(c.skins[spec.skin ?? 0]);
    this.model = model;
    this.anim = new Animator(model, c, ART[c.id], ROSTER.indexOf(c));
    this.fx = new SkinFx(model, c.skins[spec.skin ?? 0], c.body.height);
    this.holder.add(model.root, this.fx.group);
    this.t = 0; this.appear = 0;
    this.applySpec();
  }
  private applySpec() {
    const s = this.spec;
    if (!s || !this.model) return;
    this.holder.position.set(s.x ?? 0, 0, s.z ?? 0);
    this.holder.rotation.y = s.yaw ?? 0.3;
    // menus compress the size range (superheavies stay bigger, but everyone fits the framing)
    const h = byId(s.id)?.body.height ?? 1.85;
    this.holder.scale.setScalar((s.scale ?? 1) * (1.85 + (h - 1.85) * 0.4) / h);
    this.model.setMood(s.mood ?? 'normal');
    if (this.anim) this.anim.preview = { clip: s.clip ?? 'idle', speed: 1, at: s.clip === 'victory' ? 0 : undefined };
    this.t = 0;
  }
  private clear() {
    if (this.model) { this.holder.remove(this.model.root); }
    this.fx?.dispose();
    this.model = null; this.anim = null; this.fx = null;
  }
  update(dt: number) {
    if (!this.model || !this.anim) return;
    this.t += dt;
    this.appear = Math.min(1, this.appear + dt * 3);
    const clip = this.spec?.clip ?? 'idle';
    if (this.anim.preview) {
      if (clip === 'victory') this.anim.preview.at = Math.min(29.5, this.t * 60);
      else if (clip === 'entrance') this.anim.preview.at = Math.min(49, this.t * 60);
    }
    this.anim.update(this.fake, dt, { alpha: 0, frame: 0 });
    const e = 1 - Math.pow(1 - this.appear, 3);
    this.model.root.position.y += (1 - e) * -0.15;
    this.fx?.update(dt);
  }
}

export class Showcase {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 300);
  post: Post | null;
  rig: LightRig;
  actors = [new Actor(), new Actor(), new Actor(), new Actor()];
  private back: THREE.Mesh;
  private embers: THREE.Points;
  private time = 0;
  private camGoal = { pos: new THREE.Vector3(0, 1.4, 7), look: new THREE.Vector3(0, 1.1, 0), fov: 30 };
  private accent = new THREE.Color(0xff7a2a);
  private accentGoal = new THREE.Color(0xff7a2a);
  private clock = new THREE.Clock();
  paused = false;
  /** extra slow orbit of the camera (title screen) */
  drift = 0;

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality = 'alta') {
    this.renderer = setupRenderer(canvas);
    this.scene.environment = makeEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.8;
    this.scene.background = new THREE.Color(0x050407);
    this.scene.fog = new THREE.FogExp2(0x0a080c, 0.03);
    this.rig = makeLightRig({ area: 6 });
    this.scene.add(this.rig.group);
    for (const a of this.actors) this.scene.add(a.holder);
    // floor: dark polished stone with concentric engraved rings
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a090c, roughness: 0.45, metalness: 0 });
    floorMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;
float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float nn = fn(vW.xz * 1.3) * 0.6 + fn(vW.xz * 6.0) * 0.4;
  float rings = smoothstep(0.0, 0.03, abs(fract(length(vW.xz) * 0.42) - 0.5));
  roughnessFactor = mix(0.7, 0.3, nn) + (1.0 - rings) * 0.25;
  diffuseColor.rgb *= mix(0.75, 1.05, nn) * mix(0.5, 1.0, rings);`);
    };
    floorMat.envMapIntensity = 0.15;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 96), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(floor);
    this.back = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 30, 64, 1, true, Math.PI * 0.5, Math.PI), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { c1: { value: new THREE.Color(0x2a120a) }, c2: { value: new THREE.Color(0x030205) }, t: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 c1; uniform vec3 c2; uniform float t; varying vec2 vU;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){ float g = smoothstep(0.0, 0.42, vU.y) * (1.0 - smoothstep(0.3, 0.95, vU.y)); float hx = 1.0 - abs(vU.x - 0.5) * 1.7;
          float streak = smoothstep(0.92, 1.0, sin(vU.x * 140.0 + sin(vU.y * 6.0 + t * 0.2) * 2.0)) * 0.08 * g;
          vec3 c = mix(c2, c1, clamp(g * hx, 0.0, 1.0)) + c1 * streak; c += (h(vU * 900.0 + t) - 0.5) * 0.012; gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.back.position.y = 10; this.back.rotation.y = Math.PI;
    this.scene.add(this.back);
    const shaftMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { col: { value: new THREE.Color(0xffc48a) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 col; varying vec2 vU; void main(){ float a = pow(vU.y, 1.6) * (1.0 - abs(vU.x - 0.5) * 2.0) * 0.07; gl_FragColor = vec4(col * a, 1.0); }',
    });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.8, 15, 24, 1, true), shaftMat);
      s.position.set(-4.5 + i * 3, 7.5, -3 - (i % 2) * 2);
      s.rotation.z = 0.3 - i * 0.18;
      this.scene.add(s);
    }
    const n = 500, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    let sd = 7;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 26; pos[i * 3 + 1] = rnd() * 10; pos[i * 3 + 2] = (rnd() - 0.5) * 14 - 4; seed[i] = rnd(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.embers = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Color(2.6, 1.1, 0.35) } },
      vertexShader: `attribute float seed; uniform float t; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y + t * (0.3 + seed * 0.6), 10.0); p.x += sin(t * (0.5 + seed) + seed * 30.0) * 0.4;
          vA = (0.4 + 0.6 * seed) * smoothstep(0.0, 1.5, p.y) * (1.0 - smoothstep(7.0, 10.0, p.y));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (2.0 + seed * 4.0) * (12.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform vec3 c; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(c * a, 1.0); }',
    }));
    this.scene.add(this.embers);
    this.post = new URLSearchParams(location.search).has('nopost') ? null : new Post(this.renderer, this.scene, this.camera, quality);
    addEventListener('resize', this.resize);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** set the accent colour (backdrop glow, embers, rim light) */
  setAccent(c: number) { this.accentGoal.setHex(c); }
  setActors(list: (ActorSpec | null)[]) {
    for (let i = 0; i < 4; i++) void this.actors[i].set(list[i] ?? null);
  }
  setCamera(pos: [number, number, number], look: [number, number, number], fov = 30, instant = false) {
    this.camGoal.pos.set(...pos); this.camGoal.look.set(...look); this.camGoal.fov = fov;
    if (instant) { this.camera.position.copy(this.camGoal.pos); this.camera.fov = fov; this.camera.lookAt(this.camGoal.look); this.camera.updateProjectionMatrix(); }
  }
  /** wait until every requested actor is loaded */
  async ready() {
    for (let i = 0; i < 200; i++) {
      if (this.actors.every((a) => !a.key || a.model)) return;
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  resize = () => {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post?.setSize(w, h);
  };

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.paused) return;
    this.time += dt;
    this.accent.lerp(this.accentGoal, 1 - Math.exp(-dt * 3));
    const bm = (this.back.material as THREE.ShaderMaterial).uniforms;
    bm.c1.value.copy(this.accent).multiplyScalar(0.22);
    bm.t.value = this.time;
    const em = (this.embers.material as THREE.ShaderMaterial).uniforms;
    em.t.value = this.time;
    em.c.value.copy(this.accent).multiplyScalar(2.4);
    this.rig.rim.color.copy(this.accent);
    for (const a of this.actors) a.update(dt);
    const k = 1 - Math.exp(-dt * 3.5);
    const goal = this.camGoal.pos.clone();
    if (this.drift) { goal.x += Math.sin(this.time * 0.11) * this.drift; goal.y += Math.sin(this.time * 0.17) * this.drift * 0.15; }
    this.camera.position.lerp(goal, k);
    this.camera.fov += (this.camGoal.fov - this.camera.fov) * k;
    this.camera.updateProjectionMatrix();
    const look = new THREE.Vector3();
    this.camera.getWorldDirection(look);
    this.camera.lookAt(this.camGoal.look);
    if (this.post) this.post.render(dt); else this.renderer.render(this.scene, this.camera);
  }

  /** Bust portrait of a fighter as a data URL (renders off-screen into the same canvas, then restores it). */
  async portrait(id: string, skin = 0, size = 256): Promise<string> {
    const c = byId(id)!;
    const model = await loadFighter(c.id, c);
    model.setSkin(c.skins[skin]);
    const anim = new Animator(model, c, ART[c.id], ROSTER.indexOf(c));
    anim.preview = { clip: 'idle', speed: 1, at: 10 };
    const fake = { st: S.IDLE, hitlag: 0, ci: 0, vx: 0, vy: 0, face: 1, gnd: 0, t: 0, mf: 0, charge: 0, tumble: 0, kx: 0, ky: 0, x: 0, y: 0, move: -1, status: 0, marks: [0, 0, 0, 0], pv: [0, 0, 0, 0, 0, 0], aux: [0, 0, 0, 0], jumps: 1, shield: 50, dmg: 0, spd: 1 } as unknown as Fighter;
    anim.update(fake, 0.016, { alpha: 0, frame: 0 });
    const scene = new THREE.Scene();
    scene.environment = this.scene.environment;
    scene.environmentIntensity = 0.9;
    const rig = makeLightRig({ area: 3, rim: c.rim });
    rig.rim.intensity = 6;
    scene.add(rig.group, model.root);
    model.root.rotation.y = 0.45;
    model.root.updateMatrixWorld(true);
    const head = model.bones.get('head')!.getWorldPosition(new THREE.Vector3());
    const H = model.def.prop.height, hl = H * (model.def.prop.head ?? 0.18);
    // confident expression: a touch of the anger layer (brows down, focused eyes)
    model.setMood('anger');
    for (let i = 0; i < 12; i++) model.update(0.1);
    model.setMood('normal'); model.update(0.04);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
    const look = new THREE.Vector3(head.x, head.y + hl * 0.2, head.z);
    cam.position.set(look.x + hl * 2.0, look.y + hl * 0.35, look.z + hl * 6.3);
    cam.lookAt(look);
    rig.key.position.set(look.x + 3, look.y + 4, look.z + 5); rig.key.target.position.copy(look);
    rig.rim.position.set(look.x - 4, look.y + 1.5, look.z - 5);
    const r = this.renderer;
    const prevSize = r.getSize(new THREE.Vector2()), prevPR = r.getPixelRatio();
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    // backdrop: radial glow in the fighter's rim colour
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d')!;
    const rim = new THREE.Color(c.rim);
    const grd = g.createRadialGradient(64, 54, 4, 64, 64, 96);
    grd.addColorStop(0, `rgb(${rim.r * 150 | 0},${rim.g * 150 | 0},${rim.b * 150 | 0})`); grd.addColorStop(0.55, `rgb(${rim.r * 40 | 0},${rim.g * 40 | 0},${rim.b * 40 | 0})`); grd.addColorStop(1, '#060508');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.render(scene, cam);
    const url = (r.domElement as HTMLCanvasElement).toDataURL('image/webp', 0.9);
    r.toneMapping = THREE.NoToneMapping;
    tex.dispose(); rig.group.clear();
    r.setPixelRatio(prevPR);
    r.setSize(prevSize.x, prevSize.y, false);
    this.resize();
    return url;
  }

  dispose() { this.renderer.setAnimationLoop(null); removeEventListener('resize', this.resize); this.renderer.dispose(); }
}
