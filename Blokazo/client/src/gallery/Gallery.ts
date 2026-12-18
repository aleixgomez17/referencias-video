// F0 gallery: a dramatically lit showroom for the roster. Vitrina (one fighter, turntable, skins,
// expressions) and "Los 20" (the whole roster on an arena of pedestals).
import * as THREE from 'three';
import { ROSTER, byId } from '@shared/characters/index.ts';
import type { CharacterDef } from '@shared/characters/types.ts';
import { loadFighter, hasArt, type FighterModel, type Mood } from '../art/fighter.ts';
import { applyPose, breathe, stancePose } from '../anim/pose.ts';
import { Animator } from '../anim/Animator.ts';
import { ART } from '../art/characters/index.ts';
import { S, type Fighter } from '@shared/sim/types.ts';
import { makeEnvironment, makeLightRig, setupRenderer, type LightRig } from '../render/lighting.ts';
import { Post } from '../render/post.ts';
import { logoSVG } from '../ui/logo.ts';
import './gallery.css';

const RARITY: Record<string, [string, string]> = {
  comun: ['Común', '#9aa0a8'], raro: ['Raro', '#4aa8ff'], epico: ['Épico', '#b45cff'], legendario: ['Legendario', '#ffb020'], mitico: ['Mítico', '#ff3d5a'],
};
const STAT_LABEL: Record<string, string> = { power: 'Poder', speed: 'Velocidad', defense: 'Defensa', range: 'Alcance', recovery: 'Recuperación', difficulty: 'Dificultad' };

interface Slot { char: CharacterDef; model: FighterModel; holder: THREE.Group; ring: THREE.Mesh; anim?: Animator }

export class Gallery {
  ready = false;
  params = new URLSearchParams(location.search);
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  post: Post | null;
  rig: LightRig;
  clock = new THREE.Clock();
  slots: Slot[] = [];
  current = 0;
  view: 'vitrina' | 'grid';
  still = this.params.has('still');
  yaw = 0.35;
  drag = false;
  time = 1.3;
  embers!: THREE.Points;
  floorMat!: THREE.MeshStandardMaterial;
  fpsEl: HTMLElement | null = null;
  private fps = { n: 0, t: 0 };
  private faced = false;
  private camGoal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  constructor(readonly root: HTMLElement) {
    this.view = this.params.get('view') === 'grid' || this.params.get('view') === 'todos' ? 'grid' : 'vitrina';
    root.innerHTML = this.html();
    const canvas = root.querySelector('canvas')!;
    this.renderer = setupRenderer(canvas, this.params.has('dpr') ? Number(this.params.get('dpr')) : Math.min(2, devicePixelRatio));
    this.scene.environment = makeEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.85;
    this.scene.background = new THREE.Color(0x060508);
    this.scene.fog = new THREE.FogExp2(0x0a080c, 0.028);
    this.rig = makeLightRig({ area: this.view === 'grid' ? 16 : 4 });
    this.scene.add(this.rig.group);
    this.post = this.params.has('nopost') ? null : new Post(this.renderer, this.scene, this.camera, (this.params.get('q') as 'alta') ?? 'alta');
    this.buildSet();
    addEventListener('resize', () => this.resize());
    this.resize();
    this.bindUI();
  }

  private html() {
    return `<canvas class="gl"></canvas>
    <div class="g-top"><div class="g-logo">${logoSVG({ width: 300, tagline: false })}</div>
      <div class="g-sub">GALERÍA DE LUCHADORES</div>
      <nav class="g-views"><button class="btn" data-view="vitrina">Vitrina</button><button class="btn" data-view="grid">Los 20</button></nav></div>
    <aside class="g-info metal"><div class="g-num"></div><h1 class="g-name"></h1><h2 class="g-epi"></h2><div class="g-arch"></div>
      <p class="g-bio"></p><div class="g-stats"></div><div class="g-passive"></div></aside>
    <aside class="g-side metal"><h3>Skins</h3><div class="g-skins"></div><h3>Expresión</h3>
      <div class="g-moods"><button class="btn" data-mood="normal">Neutral</button><button class="btn" data-mood="anger">Furia</button><button class="btn" data-mood="pain">Dolor</button><button class="btn" data-mood="victory">Victoria</button></div>
      <h3>Paleta</h3><div class="g-pal"></div><p class="g-quote"></p></aside>
    <div class="g-roster"></div>
    <div class="g-names"></div>
    <div class="g-fps"></div>
    <div class="g-loading"><div>${logoSVG({ width: 560 })}</div><div class="g-bar"><i></i></div><div class="g-ll">Forjando a los luchadores…</div></div>`;
  }

  private buildSet() {
    // polished basalt floor with engraved rings
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x08070a, roughness: 0.5, metalness: 0.0 });
    floorMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;
float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float nn = fn(vW.xz * 1.5) * 0.6 + fn(vW.xz * 7.0) * 0.4;
  float tiles = smoothstep(0.0, 0.04, abs(fract(length(vW.xz) * 0.5) - 0.5));
  roughnessFactor = mix(0.75, 0.38, nn) + (1.0 - tiles) * 0.2;
  diffuseColor.rgb *= mix(0.8, 1.05, nn) * mix(0.55, 1.0, tiles);`);
    };
    floorMat.envMapIntensity = 0.12;
    this.floorMat = floorMat;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 96), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    // backdrop: dark curved cyclorama with a heat haze glow
    const back = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 30, 64, 1, true, Math.PI * 0.5, Math.PI), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { c1: { value: new THREE.Color(0x1a0f0c) }, c2: { value: new THREE.Color(0x040306) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 c1; uniform vec3 c2; varying vec2 vU; void main(){ float g = smoothstep(0.0, 0.5, vU.y) * (1.0 - smoothstep(0.35, 1.0, vU.y)); float h = 1.0 - abs(vU.x - 0.5) * 1.6; gl_FragColor = vec4(mix(c2, c1, g * h), 1.0); }',
    }));
    back.position.y = 10;
    back.rotation.y = Math.PI;
    this.scene.add(back);
    // light shafts
    const shaftMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { col: { value: new THREE.Color(0xffc48a) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 col; varying vec2 vU; void main(){ float a = pow(vU.y, 1.6) * (1.0 - abs(vU.x - 0.5) * 2.0) * 0.08; gl_FragColor = vec4(col * a, 1.0); }',
    });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.6, 14, 24, 1, true), shaftMat);
      s.position.set(-3 + i * 3, 7, -2 - i);
      s.rotation.z = 0.25 - i * 0.2;
      this.scene.add(s);
    }
    // embers
    const n = 600, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 24; pos[i * 3 + 1] = Math.random() * 10; pos[i * 3 + 2] = (Math.random() - 0.5) * 16 - 4; seed[i] = Math.random(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.embers = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 } },
      vertexShader: `attribute float seed; uniform float t; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y + t * (0.3 + seed * 0.6), 10.0); p.x += sin(t * (0.5 + seed) + seed * 30.0) * 0.4;
          vA = (0.4 + 0.6 * seed) * smoothstep(0.0, 1.5, p.y) * (1.0 - smoothstep(7.0, 10.0, p.y));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (2.0 + seed * 4.0) * (12.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(2.6, 1.1, 0.35) * a, 1.0); }',
    }));
    this.scene.add(this.embers);
  }

  private pedestal(color: number, r: number) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x141317, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.16, 64), stone);
    base.position.y = 0.08; base.castShadow = base.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, 0.05, 64), new THREE.MeshStandardMaterial({ color: 0x1c1b21, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.3 }));
    top.position.y = 0.185; top.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.16;
    g.add(base, top, ring);
    return { g, ring };
  }

  async load(progress: (p: number, label: string) => void) {
    const want = this.params.get('chars')?.split(',');
    const list = ROSTER.filter((c) => hasArt(c.id) && (!want || want.includes(c.id)));
    const first = this.params.get('c');
    if (first) { const i = list.findIndex((c) => c.id === first); if (i > 0) list.unshift(...list.splice(i, 1)); }
    let done = 0;
    const need = this.view === 'grid' ? list : list.slice(0, 1);
    const rest = this.view === 'grid' ? [] : list.slice(1);
    const loadOne = async (c: CharacterDef) => {
      const model = await loadFighter(c.id, c);
      progress(++done / need.length, `${c.name} — ${c.epithet}`);
      return { c, model };
    };
    const results = await Promise.all(need.map(loadOne));
    for (const { c, model } of results) this.addSlot(c, model);
    this.layout();
    this.select(0, true);
    this.ready = true;
    this.renderer.setAnimationLoop(() => this.frame());
    // stream the rest in the background for the vitrina
    for (const c of rest) loadFighter(c.id, c).then((m) => { this.addSlot(c, m); this.layout(); this.buildRoster(); });
    this.buildRoster();
  }

  private addSlot(char: CharacterDef, model: FighterModel) {
    const holder = new THREE.Group();
    const { g, ring } = this.pedestal(char.rim, Math.max(0.75, char.body.width * 0.95));
    holder.add(g);
    model.root.position.y = 0.21;
    holder.add(model.root);
    const skinIdx = Number(this.params.get('skin') ?? 0);
    model.setSkin(char.skins[skinIdx]);
    if (this.params.get('outline') === '0') model.setOutline(false);
    const mood = this.params.get('mood') as Mood | null;
    if (mood) model.setMood(mood);
    this.scene.add(holder);
    let anim: Animator | undefined;
    const clip = this.params.get('anim');
    if (clip) {
      anim = new Animator(model, char, ART[char.id]);
      anim.preview = { clip, speed: Number(this.params.get('speed') ?? 1), at: this.params.has('at') ? Number(this.params.get('at')) : undefined };
    }
    this.slots.push({ char, model, holder, ring, anim });
  }

  private layout() {
    if (this.view === 'grid') {
      const n = this.slots.length;
      if (n <= 8) {
        // lineup: a straight row, used for batch reviews
        const gap = 2.3;
        this.slots.forEach((s, i) => { s.holder.position.set((i - (n - 1) / 2) * gap, 0, 0); s.holder.rotation.y = 0.35; s.holder.visible = true; });
        return;
      }
      const perRow = Math.min(10, n);
      this.slots.forEach((s, i) => {
        const row = Math.floor(i / perRow), col = i % perRow, cnt = Math.min(perRow, n - row * perRow);
        const ang = (col - (cnt - 1) / 2) * 0.16;
        const R = 16 + row * 4.5;
        s.holder.position.set(Math.sin(ang) * R, row * 0.9, -Math.cos(ang) * R + 16);
        s.holder.rotation.y = -ang * 0.8 + 0.25;
        s.holder.visible = true;
      });
    } else {
      this.slots.forEach((s, i) => { s.holder.position.set(0, 0, 0); s.holder.visible = i === this.current; });
    }
  }

  select(i: number, instant = false) {
    if (!this.slots.length) return;
    this.current = (i + this.slots.length) % this.slots.length;
    const s = this.slots[this.current];
    if (this.view === 'vitrina') this.slots.forEach((o, j) => (o.holder.visible = j === this.current));
    this.rig.rim.color.set(s.char.rim);
    document.documentElement.style.setProperty('--accent', '#' + new THREE.Color(s.char.rim).getHexString());
    this.fillInfo(s.char);
    this.frameCamera(instant);
  }

  private frameCamera(instant: boolean) {
    const s = this.slots[this.current];
    const cam = this.params.get('cam') ?? 'full';
    if (this.view === 'grid') {
      const n = this.slots.length;
      if (n <= 8) { const w = n * 2.3; this.camGoal.pos.set(0, 1.5, Math.max(5, (w * 0.82 + 1.2) * Math.max(1, 1.9 / this.camera.aspect))); this.camGoal.look.set(0, 1.12, 0); this.camera.fov = 30; }
      else { this.camGoal.pos.set(0, 4.6, 29); this.camGoal.look.set(0, 1.6, 0); this.camera.fov = 34; }
    } else {
      const H = s.char.body.height;
      if (cam === 'face' || cam === 'faceside') {
        // aim at the posed head (bone world position) so expressions and eyes can be judged
        s.model.root.updateMatrixWorld(true);
        const head = s.model.bones.get('head')!.getWorldPosition(new THREE.Vector3());
        const hl = H * (s.model.def.prop.head ?? 0.18);
        const look = head.clone().add(new THREE.Vector3(0, hl * 0.38, hl * 0.1));
        const dir = cam === 'face' ? new THREE.Vector3(0.18, 0.05, 1) : new THREE.Vector3(1, 0.05, 0.12);
        this.camGoal.look.copy(look);
        this.camGoal.pos.copy(look).add(dir.normalize().multiplyScalar(hl * 5.2));
        this.camera.fov = 22;
      }
      else if (cam === 'bust') { this.camGoal.pos.set(0.4 * H, H * 0.85, H * 1.55); this.camGoal.look.set(0, H * 0.7, 0); this.camera.fov = 26; }
      else { this.camGoal.pos.set(0.6, H * 0.62 + 0.25, H * 2.35 + 1.4); this.camGoal.look.set(0.35, H * 0.5 + 0.15, 0); this.camera.fov = 28; }
    }
    this.camera.updateProjectionMatrix();
    if (instant) { this.camera.position.copy(this.camGoal.pos); this.camera.lookAt(this.camGoal.look); }
  }

  private fillInfo(c: CharacterDef) {
    const q = (sel: string) => this.root.querySelector(sel) as HTMLElement;
    q('.g-num').textContent = String(c.num).padStart(2, '0');
    q('.g-name').textContent = c.name;
    q('.g-epi').textContent = c.epithet;
    q('.g-arch').textContent = `${c.archetype} · ${c.weightClass.toUpperCase()} · ${c.element.toUpperCase()}`;
    q('.g-bio').textContent = c.bio;
    q('.g-stats').innerHTML = Object.entries(c.ratings).map(([k, v]) => `<div class="st"><span>${STAT_LABEL[k]}</span><b><i style="width:${v * 10}%"></i></b><em>${v}</em></div>`).join('');
    q('.g-passive').innerHTML = `<h4>PASIVA · ${c.passive.name}</h4><p>${c.passive.desc}</p>`;
    q('.g-skins').innerHTML = c.skins.map((s, i) => `<button class="skin" data-skin="${i}" style="--r:${RARITY[s.rarity][1]}"><b>${s.name}</b><span>${RARITY[s.rarity][0]}</span></button>`).join('');
    q('.g-pal').innerHTML = c.palette.map((p) => `<i style="background:#${p.toString(16).padStart(6, '0')}"></i>`).join('');
    q('.g-quote').textContent = `«${c.quotes.victory[0]}»`;
    this.root.querySelectorAll<HTMLButtonElement>('.skin').forEach((b) => b.onclick = () => {
      const s = this.slots[this.current];
      s.model.setSkin(s.char.skins[Number(b.dataset.skin)]);
      this.root.querySelectorAll('.skin').forEach((o) => o.classList.toggle('active', o === b));
    });
  }

  private buildRoster() {
    const el = this.root.querySelector('.g-roster') as HTMLElement;
    el.innerHTML = ROSTER.map((c) => {
      const i = this.slots.findIndex((s) => s.char.id === c.id);
      return `<button class="rc ${i === this.current ? 'active' : ''} ${i < 0 ? 'off' : ''}" data-i="${i}" style="--c:#${c.rim.toString(16).padStart(6, '0')}"><em>${String(c.num).padStart(2, '0')}</em>${c.name}</button>`;
    }).join('');
    el.querySelectorAll<HTMLButtonElement>('.rc').forEach((b) => b.onclick = () => { const i = Number(b.dataset.i); if (i >= 0) { this.select(i); this.buildRoster(); } });
  }

  private bindUI() {
    this.root.classList.toggle('grid', this.view === 'grid');
    this.root.classList.toggle('noui', this.params.get('ui') === '0');
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === this.view);
      b.onclick = () => { const u = new URL(location.href); u.searchParams.set('view', b.dataset.view!); location.href = u.toString(); };
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-mood]').forEach((b) => b.onclick = () => this.slots[this.current]?.model.setMood(b.dataset.mood as Mood));
    const cv = this.renderer.domElement;
    let lx = 0;
    cv.addEventListener('pointerdown', (e) => { this.drag = true; lx = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (this.drag) { this.yaw += (e.clientX - lx) * 0.01; lx = e.clientX; } });
    cv.addEventListener('pointerup', () => (this.drag = false));
    addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { this.select(this.current + 1); this.buildRoster(); }
      if (e.key === 'ArrowLeft') { this.select(this.current - 1); this.buildRoster(); }
    });
    this.fpsEl = this.root.querySelector('.g-fps');
    if (this.params.has('a')) this.yaw = Number(this.params.get('a'));
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post?.setSize(w, h);
  }

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.still) this.time += dt;
    if (!this.still && !this.drag && this.view === 'vitrina' && !this.params.has('a')) this.yaw += dt * 0.12;
    const t = this.time;
    for (const s of this.slots) {
      if (!s.holder.visible) continue;
      const def = s.model.def;
      if (s.anim) {
        s.anim.update(PREVIEW_FIGHTER, this.still ? 0 : dt, { alpha: 0, frame: 0 });
        if (this.view === 'vitrina') s.model.root.rotation.y = this.yaw;
        (s.ring.material as THREE.MeshBasicMaterial).color.setHex(s.char.rim).multiplyScalar(2.2 + Math.sin(t * 2) * 0.6);
        continue;
      }
      const p = this.params.get('pose') === 'bind' ? { r: {} } : breathe(stancePose(def.style, def.prop.armAngle ?? 52), t + s.char.num, 1, def.style?.weight ?? 0.5);
      applyPose(s.model, p, def.prop.height / 1.8);
      if (this.view === 'vitrina' && this.params.get('cam')?.startsWith('face') && !this.faced) { this.faced = true; this.frameCamera(true); }
      s.model.update(this.still ? 0 : dt);
      if (this.view === 'vitrina') s.model.root.rotation.y = this.params.get('cam')?.startsWith('face') ? 0 : this.yaw;
      (s.ring.material as THREE.MeshBasicMaterial).color.setHex(s.char.rim).multiplyScalar(2.2 + Math.sin(t * 2) * 0.6);
    }
    (this.embers.material as THREE.ShaderMaterial).uniforms.t.value = t;
    const k = 1 - Math.exp(-dt * 4);
    this.camera.position.lerp(this.camGoal.pos, this.still ? 1 : k);
    this.camera.lookAt(this.camGoal.look);
    if (this.view === 'vitrina') {
      const s = this.slots[this.current];
      this.rig.key.target.position.set(0, s.char.body.height * 0.5, 0);
    }
    if (this.post) this.post.render(dt); else this.renderer.render(this.scene, this.camera);
    this.fps.n++; this.fps.t += dt;
    if (this.fps.t > 0.5 && this.fpsEl) { this.fpsEl.textContent = `${Math.round(this.fps.n / this.fps.t)} FPS`; this.fps.n = 0; this.fps.t = 0; }
  }
}

export { byId };

const PREVIEW_FIGHTER = { st: S.IDLE, hitlag: 0, ci: 0, vx: 0, vy: 0, face: 1, gnd: 0, t: 0, mf: 0, charge: 0, tumble: 0, kx: 0, ky: 0, x: 0, y: 0 } as unknown as Fighter;
