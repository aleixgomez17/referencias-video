// Visuals of the deterministic stage events (shared/src/sim/events.ts): warning banner, rising
// lava/tide volumes, falling hazards with ground markers, the circus cannonball, darkness, wind,
// spores, glitch overlays and the station roll. Purely presentational: reads the match state.
import * as THREE from 'three';
import type { Match, SimEvent } from '@shared/sim/types.ts';
import type { StageGeo } from '@shared/sim/stage.ts';
import { EVENTS, EVP, canonBall, currentEvent, dropState, zoneLevel } from '@shared/sim/events.ts';
import type { Particles } from '../fx/Particles.ts';
import type { LightRig } from '../render/lighting.ts';
import type { CameraRig } from '../game/CameraRig.ts';
import { fluidPlane } from './kit.ts';
import { fallMat } from './stages1.ts';
import { blob, crystals, glow, lathe, merge, place, RoundedBoxGeometry } from './props.ts';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function dropMesh(stage: string): THREE.Object3D {
  const g = new THREE.Group();
  switch (stage) {
    case 'forja': {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x2a2624, metalness: 0.95, roughness: 0.3, emissive: 0x401000, emissiveIntensity: 0.6 });
      const top = new THREE.Shape(); top.moveTo(-0.6, 0); top.lineTo(0.45, 0); top.quadraticCurveTo(0.8, 0.03, 0.95, 0.18); top.lineTo(0.45, 0.26); top.lineTo(-0.6, 0.26); top.closePath();
      const tg = new THREE.ExtrudeGeometry(top, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }); tg.translate(0, 0.45, -0.18);
      g.add(new THREE.Mesh(tg, m), new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.45, 12).translate(0, 0.22, 0), m));
      g.scale.setScalar(1.4); break;
    }
    case 'picos': g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0, 2.4, 7).translate(0, 0.6, 0), new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, emissive: 0x2a6aa0, emissiveIntensity: 0.6 }))); break;
    case 'catedral': g.add(new THREE.Mesh(crystals(5, 3, { r: [0.15, 0.3], h: [0.6, 1.0], spread: 0.3 }), new THREE.MeshPhysicalMaterial({ color: 0xff70c0, emissive: 0xa02a80, emissiveIntensity: 1.2, transparent: true, opacity: 0.85, roughness: 0.1 }))); break;
    case 'dojo': {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14).scale(1, 0.95, 1), new THREE.MeshPhysicalMaterial({ color: 0xff9a8a, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xffd0c0) })));
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6).scale(1.6, 0.3, 0.8), new THREE.MeshStandardMaterial({ color: 0x4a9a3a })); leaf.position.set(0.12, 0.36, 0); g.add(leaf); break;
    }
    case 'servidor': {
      g.add(new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 2, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2bd6).multiplyScalar(2.2), transparent: true, opacity: 0.85 })));
      g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0)), new THREE.LineBasicMaterial({ color: new THREE.Color(0x2bf0ff).multiplyScalar(2) }))); break;
    }
    default: { // meteor
      g.add(new THREE.Mesh(blob(0.5, 9, { amp: 0.4, detail: 3 }), new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.9, emissive: 0xff5a10, emissiveIntensity: 0.5 })));
      const gl = glow(0xff7a30, 2.6, 2); g.add(gl);
    }
  }
  return g;
}

export class HazardView {
  readonly group = new THREE.Group();
  private banner: HTMLDivElement;
  private dark: HTMLDivElement;
  private scan: HTMLDivElement;
  private drop: THREE.Object3D;
  private marker: THREE.Mesh;
  private beam: THREE.Mesh;
  private lava?: THREE.Group;
  private water?: THREE.Group;
  private ball?: THREE.Object3D;
  private reticle?: THREE.Mesh;
  private spot?: THREE.Sprite;
  private base: { key: number; fill: number; hemi: number; rim: number; rim2: number };
  private id: string;
  private t = 0;

  constructor(readonly geo: StageGeo, private particles: Particles, private rig: LightRig, private cam: CameraRig, host: HTMLElement = document.body) {
    this.id = geo.id.replace(':torneo', '');
    const mk = (cls: string) => { const d = document.createElement('div'); d.className = cls; host.appendChild(d); return d; };
    this.banner = mk('ev-banner'); this.dark = mk('ev-dark'); this.scan = mk('ev-scan');
    this.base = { key: rig.key.intensity, fill: rig.fill.intensity, hemi: rig.hemi.intensity, rim: rig.rim.intensity, rim2: rig.rim2.intensity };
    this.drop = dropMesh(this.id); this.drop.visible = false; this.group.add(this.drop);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(2.2), transparent: true, opacity: 0.8, depthWrite: false }));
    this.marker.visible = false; this.group.add(this.marker);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 18, 20, 1, true).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.visible = false; this.group.add(this.beam);
    const w = geo.solids[0].x1 - geo.solids[0].x0;
    if (this.id === 'forja') {
      // lava wall: animated crust on top, upward-flowing molten face in front, heat glow
      this.lava = new THREE.Group();
      const W = geo.solids[0].x1 + 4 - 1.5;
      const top = fluidPlane({ kind: 'lava', y: 0, color: 0x1a0805, color2: 0xff6a18, glow: 1.4, z: 0, size: 20 });
      top.scale.set(W / 20, 1, 7 / 12); top.position.z = -0.2;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(W, 14, 1, 1).translate(0, -7, 0), fallMat(0xff3a08, 0xffc050, -0.35)); face.position.z = 3.3;
      const back = face.clone(); back.position.z = -3.7; back.rotation.y = Math.PI;
      this.lava.add(top, face, back);
      const gl = glow(0xff5a10, W * 1.3, 0.7, 0.7); gl.position.set(0, 0.5, 1); this.lava.add(gl);
      this.lava.userData.w = W;
      this.lava.visible = false; this.group.add(this.lava);
    }
    if (this.id === 'arrecife') {
      this.water = new THREE.Group();
      const vol = new THREE.Mesh(new THREE.BoxGeometry(80, 30, 10).translate(0, -15, 0), new THREE.MeshPhysicalMaterial({ color: 0x1a7aa0, transparent: true, opacity: 0.38, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }));
      const surf = fluidPlane({ kind: 'water', y: 0, color: 0x4ac8e8, color2: 0x9af0ff, z: 0, size: 80 });
      surf.scale.z = 10 / 48; (surf.material as THREE.MeshPhysicalMaterial).opacity = 0.55;
      this.water.add(vol, surf); this.water.position.z = -0.5; this.water.visible = false; this.group.add(this.water);
    }
    if (this.id === 'carpa') {
      const ball = new THREE.Group();
      ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0x1a1a22, metalness: 0.9, roughness: 0.3, clearcoat: 1 })));
      ball.add(glow(0xff8a30, 2.4, 1.2, 0.8));
      this.ball = ball; ball.visible = false; this.group.add(ball);
      this.reticle = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.95, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3040).multiplyScalar(2.5), transparent: true, depthWrite: false }));
      this.reticle.visible = false; this.group.add(this.reticle);
      this.spot = glow(0xfff4d8, 7, 2.2, 0.9); this.spot.visible = false; this.group.add(this.spot);
    }
    void lathe; void merge; void place;
  }

  onEvents(ev: SimEvent[]) {
    for (const e of ev) {
      if (e.k !== 'event' || !e.name.startsWith('warn:')) continue;
      const id = e.name.slice(5);
      const def = EVENTS[this.id]?.find((d) => d.id === id);
      if (!def) continue;
      this.banner.textContent = def.name;
      this.banner.classList.remove('on'); void this.banner.offsetWidth; this.banner.classList.add('on');
    }
  }

  update(m: Match, dt: number, target: THREE.Vector3) {
    this.t += dt;
    const e = currentEvent(m), active = !!e && m.ev[EVP.PHASE] === 2, id = active ? e!.id : '';
    const warnK = e && m.ev[EVP.PHASE] === 1 ? 1 - m.ev[EVP.T] / 180 : 0;
    // falling hazard
    const d = dropState(m);
    this.drop.visible = !!d && !d.warn; this.marker.visible = !!d; this.beam.visible = !!d && d.warn;
    if (d) {
      const gy = m.ev[EVP.B] / 100;
      this.marker.position.set(d.x, gy + 0.03, 0);
      const pulse = 0.6 + 0.4 * Math.sin(this.t * 18);
      (this.marker.material as THREE.MeshBasicMaterial).opacity = d.warn ? pulse : 0.9;
      this.marker.scale.setScalar(d.warn ? 1.4 - d.t * 0.5 : 0.9);
      this.beam.position.set(d.x, gy, 0);
      if (!d.warn) {
        this.drop.position.set(d.x, d.y - (this.id === 'servidor' ? 0.45 : 0), 0);
        this.drop.rotation.set(this.id === 'estacion' ? this.t * 3 : 0, this.t * (this.id === 'servidor' ? 4 : 0.6), 0);
        if (this.id === 'estacion' || this.id === 'forja') this.particles.spawn({ x: d.x + rnd(-0.3, 0.3), y: d.y + 0.4, z: rnd(-0.3, 0.3), vy: rnd(1, 3), color: 0xff7a30, hdr: 3, size: rnd(0.15, 0.3), life: rnd(0.2, 0.4), kind: 1 });
        if (this.id === 'servidor') this.drop.visible = Math.random() > 0.15;
      }
    }
    // lava & tide
    const lvl = zoneLevel(m);
    if (this.lava) {
      const side = m.ev[EVP.A] || 1, on = id === 'lava';
      this.lava.visible = on;
      if (on) { this.lava.position.set(side * (1.5 + this.lava.userData.w / 2), lvl, 0); if (Math.random() < 0.5) this.particles.spawn({ x: this.lava.position.x + rnd(-4, 4), y: lvl + 0.1, z: rnd(-2, 3), vy: rnd(2, 5), vx: rnd(-1, 1), color: 0xffa040, hdr: 3, size: rnd(0.06, 0.14), life: rnd(0.4, 0.9), kind: 1, g: 6 }); }
      if (warnK > 0 && e?.id === 'lava' && Math.random() < 0.4) this.particles.spawn({ x: side * rnd(2, 9), y: rnd(-3, 0), z: rnd(-1, 3), vy: rnd(2, 4), color: 0xff6a18, hdr: 3, size: rnd(0.08, 0.16), life: 0.6, kind: 1 });
    }
    if (this.water) { const on = id === 'marea'; this.water.visible = on && lvl > -6; if (on) this.water.position.y = lvl; }
    // cannon
    if (this.ball && this.reticle && this.spot) {
      const b = canonBall(m, { stage: this.geo });
      this.ball.visible = !!b;
      if (b) { this.ball.position.set(b.x, b.y, 0); this.particles.spawn({ x: b.x - b.dir * 0.4, y: b.y, z: 0, vx: -b.dir * 2, color: 0xffa040, hdr: 2.5, size: 0.3, life: 0.3, kind: 1, grow: 2 }); this.particles.spawn({ x: b.x - b.dir * 0.5, y: b.y, z: 0, vx: -b.dir, vy: 0.5, color: 0x3a3030, size: 0.4, life: 0.8, kind: 2, alpha: 0.5, grow: 2 }); }
      const aim = id === 'canon' && m.ev[EVP.AGE] < 60;
      this.reticle.visible = aim;
      if (aim) { const f = m.fighters[m.ev[EVP.A]]; if (f) { this.reticle.position.set(f.x, f.y + 1.1, 1); this.reticle.rotation.z = this.t * 3; this.reticle.scale.setScalar(1 + 0.15 * Math.sin(this.t * 20)); } }
      const foco = id === 'foco';
      this.spot.visible = foco;
      if (foco) { const n = m.fighters.length, f = m.fighters[Math.floor(m.ev[EVP.AGE] / 100) % n]; this.spot.position.set(f.x, f.y + 1.1, 1.2); (this.spot.material as THREE.SpriteMaterial).opacity = 0.6 + 0.3 * Math.sin(this.t * 7); }
    }
    // lighting moods
    const dim = id === 'eclipse' ? 0.22 : id === 'foco' ? 0.6 : 1;
    const k = 1 - Math.exp(-dt * 2);
    this.rig.key.intensity += (this.base.key * dim - this.rig.key.intensity) * k;
    this.rig.fill.intensity += (this.base.fill * dim - this.rig.fill.intensity) * k;
    this.rig.hemi.intensity += (this.base.hemi * dim - this.rig.hemi.intensity) * k;
    this.dark.style.opacity = id === 'eclipse' ? '1' : id === 'foco' ? '0.5' : '0';
    this.scan.style.opacity = id === 'gravedad' || id === 'pixeles' ? '1' : '0';
    document.body.classList.toggle('ev-spores', id === 'esporas');
    this.cam.roll = id === 'rotacion' ? Math.sin(Math.min(1, m.ev[EVP.AGE] / 120, m.ev[EVP.T] / 120) * Math.PI / 2) * 0.16 : 0;
    // ambient bursts
    const P = this.particles, tx = target.x;
    const spawnN = (n: number, f: () => void) => { const c = n * dt * 60; for (let i = 0; i < Math.floor(c) + (Math.random() < c % 1 ? 1 : 0); i++) f(); };
    switch (id) {
      case 'ventisca': { const s = m.ev[EVP.A]; spawnN(3, () => P.spawn({ x: tx - s * 22 + rnd(-4, 4), y: rnd(-4, 12), z: rnd(-6, 5), vx: s * rnd(14, 22), vy: rnd(-2, 0), color: 0xffffff, hdr: 1.2, size: rnd(0.04, 0.08), life: 2, kind: 0, stretch: 0.03, alpha: 0.7 })); break; }
      case 'ballena': { const s = m.ev[EVP.A], age = m.ev[EVP.AGE]; if (age > 100 && age < 175) spawnN(4, () => P.spawn({ x: tx - s * 20 + rnd(-3, 3), y: rnd(-3, 8), z: rnd(-4, 4), vx: s * rnd(12, 18), color: 0xa0f0ff, hdr: 1.4, size: rnd(0.05, 0.12), life: 2, kind: 5, alpha: 0.8 })); break; }
      case 'mercurio': spawnN(4, () => P.spawn({ x: tx + rnd(-16, 16), y: rnd(10, 16), z: rnd(-8, 4), vy: -rnd(14, 18), color: 0xe0e8f8, hdr: 1.6, size: 0.035, life: 1.2, kind: 0, stretch: 0.05, alpha: 0.8 })); break;
      case 'floracion': spawnN(2.5, () => P.spawn({ x: tx + rnd(-16, 16), y: rnd(6, 14), z: rnd(-6, 4), vx: rnd(0.5, 1.5), vy: -rnd(0.4, 1), color: [0xffb6cc, 0xffd0dc, 0xff94b4][Math.floor(rnd(0, 3))], size: rnd(0.08, 0.15), life: 6, kind: 3, spin: rnd(-4, 4) })); break;
      case 'esporas': spawnN(3, () => P.spawn({ x: tx + rnd(-14, 14), y: rnd(-4, 9), z: rnd(-4, 1.5), vx: rnd(-0.3, 0.3), vy: rnd(0, 0.4), color: 0x9affc0, hdr: 1.1, size: rnd(0.25, 0.5), life: 4, kind: 2, alpha: 0.22, grow: 1.6 })); break;
      case 'arenas': { const x1 = this.geo.solids[0].x1; spawnN(2, () => { const s = Math.random() < 0.5 ? -1 : 1; P.spawn({ x: s * rnd(x1 - 2.6, x1), y: 0.05, z: rnd(-2, 3), vx: -s * rnd(0.2, 0.8), vy: rnd(0.2, 0.8), color: 0xc8965a, size: rnd(0.1, 0.25), life: 1, kind: 2, alpha: 0.6 }); }); break; }
      case 'gravedad': spawnN(1.5, () => P.spawn({ x: tx + rnd(-12, 12), y: rnd(-2, 10), z: rnd(-3, 3), vy: rnd(1, 3), color: Math.random() < 0.5 ? 0xff2bd6 : 0x2bf0ff, hdr: 2.5, size: rnd(0.08, 0.16), life: 1, kind: 3 })); break;
      case 'meteoros': case 'rotacion': break;
    }
  }

  dispose() { this.banner.remove(); this.dark.remove(); this.scan.remove(); document.body.classList.remove('ev-spores'); }
}
