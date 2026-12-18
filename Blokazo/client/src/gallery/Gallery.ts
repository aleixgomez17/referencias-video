import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import type { CharacterDef, Rarity } from '@shared/characters/types.ts';
import { CharacterRig, bakeCharacter, VOXEL } from '../render/rig.ts';
import { IdleAnimator, GESTURES } from '../anim/idle.ts';
import { Particles, FxEmitter } from '../render/particles.ts';
import { Post } from '../render/post.ts';
import { Stage, buildPedestal, tintPedestal } from './stage.ts';
import { damp } from '../anim/easing.ts';

const RARITY: Record<Rarity, { label: string; color: string }> = {
  comun: { label: 'Común', color: '#b9c2d0' },
  raro: { label: 'Raro', color: '#47a7ff' },
  epico: { label: 'Épico', color: '#b65cff' },
  legendario: { label: 'Legendario', color: '#ffc531' },
  mitico: { label: 'Mítico', color: '#ff4f8b' },
};
const RATING_LABEL: Record<string, string> = { power: 'Potencia', speed: 'Velocidad', defense: 'Aguante', range: 'Alcance', recovery: 'Recuperación', difficulty: 'Dificultad' };
const hexCss = (c: number) => '#' + c.toString(16).padStart(6, '0');

interface Slot {
  def: CharacterDef;
  rig: CharacterRig;
  anim: IdleAnimator;
  fx: FxEmitter;
  turntable: THREE.Group;
  pedestal: THREE.Group;
  height: number;
  label?: HTMLDivElement;
  spin: number;
}


const PORTRAITS = import.meta.glob('../assets/portraits/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export class Gallery {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  readonly stage: Stage;
  readonly post: Post;
  readonly particles = new Particles(4000);
  private slots: Slot[] = [];
  private showcase!: Slot;
  private current = 0;
  private view: 'vitrina' | 'todos' = 'vitrina';
  private clock = new THREE.Clock();
  private t = 0;
  private dragging = false;
  private dragX = 0;
  private spinVel = 0;
  private userSpin = 0;
  private autoSpin = true;
  private zoom = Number(new URLSearchParams(location.search).get('zoom') ?? '1');
  private camPos = new THREE.Vector3(0, 2, 9);
  private camTarget = new THREE.Vector3(0, 1.2, 0);
  private lookAt = new THREE.Vector3(0, 1.2, 0);
  private gridGroup = new THREE.Group();
  private showGroup = new THREE.Group();
  private skinIndex = 0;
  private fpsAcc = 0; private fpsN = 0; private fps = 60;
  portraits: string[] = [];
  get bakedPortraits() { return ROSTER.map((d, i) => ({ id: d.id, url: this.portraits[i] })); }
  ready = false;
  private q = new URLSearchParams(location.search);
  private still = this.q.has('still');
  private noPost = this.q.has('nopost');
  private noFx = this.q.has('nofx');
  private fixedAngle = Number(this.q.get('a') ?? '0.5');

  constructor(readonly el: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false, depth: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.querySelector('#view')!.appendChild(this.renderer.domElement);
    this.stage = new Stage(this.renderer);
    this.stage.scene.add(this.particles.group, this.gridGroup, this.showGroup);
    this.post = new Post(this.renderer, this.stage.scene, this.camera, 'alta');
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.bindInput();
  }

  async load(progress: (p: number, label: string) => void) {
    // bake every model (with yields so the loading bar animates)
    for (let i = 0; i < ROSTER.length; i++) {
      progress(i / ROSTER.length * 0.7, `Forjando ${ROSTER[i].name}…`);
      await new Promise((r) => setTimeout(r, 0));
      bakeCharacter(ROSTER[i]);
    }
    progress(0.75, 'Pintando retratos…');
    await new Promise((r) => setTimeout(r, 0));
    // Pre-rendered portraits ship as assets (tools/portraits.mjs → npm run portraits). A live render is
    // only the fallback for a character without one yet, or when baking them (?bake).
    this.portraits = ROSTER.map((d) => (!this.q.has('bake') && PORTRAITS[`../assets/portraits/${d.id}.png`]) || this.renderPortrait(d));
    progress(0.9, 'Montando la vitrina…');
    await new Promise((r) => setTimeout(r, 0));
    this.buildGrid();
    this.buildRosterUi();
    const want = ROSTER.findIndex((d) => d.id === this.q.get('c'));
    this.select(Math.max(0, want), true);
    if (this.q.get('view') === 'todos') this.setView('todos');
    progress(1, '¡Listo!');
    this.ready = true;
    this.loop();
  }

  // ------------------------------------------------------------------ build
  private makeSlot(def: CharacterDef, seed: number, skin = 0): Slot {
    const rig = new CharacterRig(def, def.skins[skin]?.recolor ? def.skins[skin] : undefined);
    const anim = new IdleAnimator(rig, seed);
    anim.gestures = !this.still;
    anim.update(0.016);
    const turntable = new THREE.Group();
    const pedestal = buildPedestal();
    tintPedestal(pedestal, def.rim);
    turntable.add(rig.root);
    const box = new THREE.Box3().setFromObject(rig.root);
    const height = box.max.y - box.min.y;
    const fx = new FxEmitter(def.fx, (n, out) => rig.socketWorld(n, out), this.particles, 1);
    return { def, rig, anim, fx, turntable, pedestal, height, spin: seed * 1.3 };
  }

  private buildGrid() {
    const cols = 5;
    ROSTER.forEach((def, i) => {
      const s = this.makeSlot(def, i + 1);
      const col = i % cols, row = Math.floor(i / cols);
      const x = (col - (cols - 1) / 2) * 3.3 + (row % 2 ? 0.0 : 0);
      // amphitheatre tiers: every row sits higher so no one hides behind the row in front
      const z = -row * 3.3;
      const y = row * 1.45;
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.add(s.pedestal, s.turntable);
      this.gridGroup.add(holder);
      const label = document.createElement('div');
      label.className = 'grid-label';
      label.innerHTML = `<b>${String(def.num).padStart(2, '0')}</b> ${def.name}`;
      label.style.setProperty('--c', hexCss(def.rim));
      label.addEventListener('click', () => { this.setView('vitrina'); this.select(i); });
      this.el.querySelector('#labels')!.appendChild(label);
      s.label = label;
      this.slots.push(s);
    });
    this.gridGroup.visible = false;
  }

  private renderPortrait(def: CharacterDef): string {
    // Rendered straight into a corner of the main canvas and copied with drawImage (no readPixels stall).
    const size = 192, css = Math.min(256, Math.floor(Math.min(window.innerWidth, window.innerHeight) * 0.5));
    const scene = new THREE.Scene();
    scene.environment = this.stage.scene.environment;
    scene.environmentIntensity = 0.6;
    scene.add(new THREE.HemisphereLight(0xb0c0ff, 0x402a40, 1.2));
    const key = new THREE.DirectionalLight(0xfff0dc, 3.2); key.position.set(2, 4, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(def.rim, 4); rim.position.set(-3, 3, -4); scene.add(rim);
    const rig = new CharacterRig(def);
    const anim = new IdleAnimator(rig, 3);
    anim.update(0.016);
    rig.root.rotation.y = 0.35;
    scene.add(rig.root);
    rig.root.updateMatrixWorld(true);
    const head = rig.part('head')?.node ?? rig.body;
    const hb = new THREE.Box3().setFromObject(head);
    const c = hb.getCenter(new THREE.Vector3());
    const hs = hb.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    const span = Math.max(hs.x, hs.y) * 1.35 + 0.3;
    cam.position.set(c.x + span * 0.25, c.y + span * 0.05, c.z + span / Math.tan(THREE.MathUtils.degToRad(13)) * 0.5 + 0.2);
    cam.lookAt(c.x, c.y - hs.y * 0.08, c.z);
    const prevTM = this.renderer.toneMapping;
    const r = this.renderer, cvs = r.domElement, pr = r.getPixelRatio();
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setRenderTarget(null);
    r.setViewport(0, 0, css, css); r.setScissor(0, 0, css, css); r.setScissorTest(true);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, cam);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const ctx = cv.getContext('2d', { willReadFrequently: false })!;
    ctx.imageSmoothingQuality = 'high';
    const px = css * pr;
    ctx.drawImage(cvs, 0, cvs.height - px, px, px, 0, 0, size, size);
    r.setScissorTest(false);
    r.setViewport(0, 0, cvs.width / pr, cvs.height / pr);
    r.toneMapping = prevTM;
    r.setClearColor(0x000000, 1);
    rig.dispose();
    return cv.toDataURL('image/png');
  }

  // ------------------------------------------------------------------ UI
  private buildRosterUi() {
    const strip = this.el.querySelector('#roster')!;
    ROSTER.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'portrait';
      b.style.setProperty('--c', hexCss(d.rim));
      b.innerHTML = `<img src="${this.portraits[i]}" alt=""><span>${d.name}</span><i>${String(d.num).padStart(2, '0')}</i>`;
      b.addEventListener('click', () => { this.setView('vitrina'); this.select(i); });
      strip.appendChild(b);
    });
  }

  select(i: number, instant = false) {
    i = (i + ROSTER.length) % ROSTER.length;
    this.current = i;
    this.skinIndex = 0;
    this.spawnShowcase(ROSTER[i], 0);
    this.updatePanel(ROSTER[i]);
    this.el.querySelectorAll('.portrait').forEach((p, j) => p.classList.toggle('active', j === i));
    if (instant) this.camPos.set(0, 2, 9);
    const panel = this.el.querySelector('#panel')!;
    panel.classList.remove('in'); void (panel as HTMLElement).offsetWidth; panel.classList.add('in');
  }

  private spawnShowcase(def: CharacterDef, skin: number) {
    if (this.showcase) {
      this.showGroup.remove(this.showcase.turntable, this.showcase.pedestal);
      this.showcase.rig.dispose();
    }
    this.particles.clear();
    this.showcase = this.makeSlot(def, 7, skin);
    this.showGroup.add(this.showcase.pedestal, this.showcase.turntable);
    this.stage.setAccent(def.rim);
    this.userSpin = 0.5;
    this.autoSpin = true;
  }

  private setSkin(k: number) {
    const def = ROSTER[this.current];
    this.skinIndex = k;
    const rot = this.showcase.turntable.rotation.y;
    this.spawnShowcase(def, k);
    this.showcase.turntable.rotation.y = rot;
    this.el.querySelectorAll('.skin').forEach((s, j) => s.classList.toggle('active', j === k));
  }

  private updatePanel(d: CharacterDef) {
    const $ = (s: string) => this.el.querySelector(s) as HTMLElement;
    $('#num').textContent = '#' + String(d.num).padStart(2, '0');
    $('#name').textContent = d.name;
    $('#epithet').textContent = d.epithet;
    $('#chips').innerHTML = [d.archetype, 'Peso ' + d.weightClass, 'Elemento: ' + d.element].map((c) => `<span class="chip">${c}</span>`).join('');
    $('#bio').textContent = d.bio;
    $('#ratings').innerHTML = Object.entries(d.ratings).map(([k, v]) => `<div class="rating"><label>${RATING_LABEL[k]}</label><div class="bar"><i style="--v:${v / 10}"></i></div><b>${v}</b></div>`).join('');
    $('#passive').innerHTML = `<h4>Pasiva · ${d.passive.name}</h4><p>${d.passive.desc}</p>`;
    $('#palette').innerHTML = d.palette.map((c) => `<i style="background:${hexCss(c)}"></i>`).join('');
    $('#skins').innerHTML = d.skins.map((s, j) => `<button class="skin ${j === 0 ? 'active' : ''}" style="--r:${RARITY[s.rarity].color}" data-k="${j}" ${s.recolor || j === 0 ? '' : 'data-soon="1"'}><b>${s.name}</b><em>${RARITY[s.rarity].label}</em><small>${s.desc}</small></button>`).join('');
    this.el.querySelectorAll<HTMLButtonElement>('.skin').forEach((b) => b.addEventListener('click', () => {
      const k = Number(b.dataset.k);
      if (b.dataset.soon) { b.classList.add('nope'); setTimeout(() => b.classList.remove('nope'), 400); return; }
      this.setSkin(k);
    }));
    $('#quote').textContent = '«' + d.quotes.victory[0] + '»';
    $('#stats').innerHTML = [
      ['Peso', d.stats.weight], ['Carrera', d.stats.run.toFixed(2)], ['Aire', d.stats.air.toFixed(2)], ['Saltos', d.stats.jumps],
      ['Caída', d.stats.fall.toFixed(2)], ['Jumpsquat', d.stats.jumpsquat + 'f'],
    ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    const geo = this.showcase.rig.stats;
    $('#tech').textContent = `${geo.voxels.toLocaleString('es')} vóxeles · ${geo.quads.toLocaleString('es')} quads · ${geo.parts} piezas articuladas`;
    $('#silhouette').textContent = d.silhouette;
    this.el.style.setProperty('--accent', hexCss(d.rim));
  }

  setView(v: 'vitrina' | 'todos') {
    this.view = v;
    this.el.classList.toggle('grid-mode', v === 'todos');
    this.gridGroup.visible = v === 'todos';
    this.showGroup.visible = v === 'vitrina';
    this.particles.clear();
    this.el.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    if (v === 'todos') this.stage.setAccent(0x7a5cff);
    else this.stage.setAccent(ROSTER[this.current].rim);
  }

  gesture() {
    const g = ROSTER[this.current].idle.gesture;
    this.showcase.anim.playGesture(g && GESTURES[g] ? g : 'hop');
  }

  private bindInput() {
    const c = this.renderer.domElement;
    c.addEventListener('pointerdown', (e) => { this.dragging = true; this.dragX = e.clientX; this.autoSpin = false; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.dragX; this.dragX = e.clientX;
      this.spinVel = dx * 0.01;
      this.userSpin += dx * 0.01;
    });
    c.addEventListener('pointerup', () => { this.dragging = false; setTimeout(() => (this.autoSpin = true), 2500); });
    c.addEventListener('wheel', (e) => { this.zoom = Math.min(1.6, Math.max(0.55, this.zoom * (1 + e.deltaY * 0.001))); }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') this.select(this.current + 1);
      if (e.key === 'ArrowLeft') this.select(this.current - 1);
      if (e.key === 'g' || e.key === 'G') this.setView(this.view === 'todos' ? 'vitrina' : 'todos');
      if (e.key === ' ') this.gesture();
    });
    this.el.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => this.setView(b.dataset.view as 'vitrina' | 'todos')));
    this.el.querySelector('#prev')?.addEventListener('click', () => this.select(this.current - 1));
    this.el.querySelector('#next')?.addEventListener('click', () => this.select(this.current + 1));
    this.el.querySelector('#gesture')?.addEventListener('click', () => this.gesture());
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.post.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.particles.setViewportHeight(h * Math.min(2, window.devicePixelRatio));
  }

  // ------------------------------------------------------------------ loop
  private loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.step(dt);
  };

  step(dt: number) {
    this.t += dt;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; (this.el.querySelector('#fps') as HTMLElement).textContent = `${this.fps.toFixed(0)} FPS`; }
    this.stage.update(this.t);
    const aspect = this.camera.aspect;
    if (this.view === 'vitrina') {
      const s = this.showcase;
      if (this.still) this.userSpin = this.fixedAngle;
      else if (this.autoSpin) this.userSpin += dt * 0.35;
      else if (!this.dragging) { this.userSpin += this.spinVel; this.spinVel *= 0.92; }
      s.turntable.rotation.y = this.userSpin;
      s.pedestal.rotation.y = this.userSpin;
      s.anim.update(dt);
      if (!this.noFx) s.fx.update(dt);
      // frame character: keep it a bit to the right of centre to leave room for the panel
      const h = s.height;
      const dist = (h * 1.15 + 1.1) / Math.tan(THREE.MathUtils.degToRad(15)) * 0.5 * this.zoom * Math.max(1, 1.5 / aspect);
      const offX = 0;
      this.camTarget.set(offX, h * (this.zoom < 0.8 ? 0.62 : 0.42), 0);
      const desired = new THREE.Vector3(offX, h * 0.55 + 0.25, dist);
      this.camPos.x = damp(this.camPos.x, desired.x, 4, dt); this.camPos.y = damp(this.camPos.y, desired.y, 4, dt); this.camPos.z = damp(this.camPos.z, desired.z, 4, dt);
      this.stage.beam.position.set(0, 3.8, 0);
      this.stage.beam.visible = true;
      this.stage.key.target.position.set(0, h * 0.4, 0);
    } else {
      this.stage.beam.visible = false;
      for (const s of this.slots) {
        s.spin += dt * 0.5;
        s.turntable.rotation.y = Math.sin(s.spin * 0.6) * 0.9 + 0.2;
        s.anim.update(dt);
        s.fx.update(dt);
      }
      const dist = 25 * this.zoom * Math.max(1, 1.6 / aspect);
      this.camTarget.set(0, 1.5, -5);
      const desired = new THREE.Vector3(0, 8.5, dist - 5);
      this.camPos.lerp(desired, 1 - Math.exp(-4 * dt));
      this.stage.key.target.position.set(0, 0, -4);
      this.positionLabels();
    }
    this.lookAt.lerp(this.camTarget, 1 - Math.exp(-5 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAt);
    this.particles.update(dt);
    if (this.noPost) { this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.render(this.stage.scene, this.camera); }
    else this.post.render(dt);
  }

  private positionLabels() {
    const v = new THREE.Vector3();
    const w = window.innerWidth, h = window.innerHeight;
    for (const s of this.slots) {
      if (!s.label) continue;
      // name plate sits on the front rim of the figure's own pedestal
      s.pedestal.getWorldPosition(v);
      v.z += 1.25; v.y += 0.05;
      v.project(this.camera);
      s.label.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    }
  }

  get info() { return { current: ROSTER[this.current].id, view: this.view, fps: this.fps, particles: this.particles.count, voxelSize: VOXEL }; }
}
