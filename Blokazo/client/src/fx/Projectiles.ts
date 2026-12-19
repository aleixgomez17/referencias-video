// Renders the simulation's projectiles, traps, zones and minions. Each `vis` kind has a small
// procedural model (emissive cores + additive glow sprites) coloured by the owner's trail colour,
// interpolated between sim frames and animated (spin, bob, flap, pulse) with particle wakes.
import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import { PDEFS, PF } from '@shared/sim/specials.ts';
import type { Match, Projectile } from '@shared/sim/types.ts';
import type { Particles } from './Particles.ts';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

let glowTex: THREE.Texture | null = null;
function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
function sprite(color: THREE.Color, size: number, hdr = 2.2) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: color.clone().multiplyScalar(hdr), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); s.renderOrder = 10;
  return s;
}
const emissive = (c: THREE.Color, k = 3, base = 0x111111) => new THREE.MeshStandardMaterial({ color: base, emissive: c.clone(), emissiveIntensity: k, roughness: 0.4, metalness: 0.2 });
const metal = (c: number, rough = 0.35) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: rough });
const additive = (c: THREE.Color, o = 0.6) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

const FRESNEL_VERT = /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const FRESNEL_FRAG = /* glsl */ `uniform vec3 uC; uniform float uA; uniform float uT; uniform float uDark; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0); float band = 0.5 + 0.5*sin(vN.y*14.0 - uT*3.0 + vN.x*6.0);
  if (uDark > 0.5) { float a = uA*(0.55 + 0.35*(1.0-f)); gl_FragColor = vec4(uC*f*0.8, a); }
  else { float a = uA*(0.02 + f*0.42 + band*0.03); gl_FragColor = vec4(uC*(0.35+f*1.2)*a, a); } }`;
function fresnelSphere(c: THREE.Color, dark = false) {
  const m = new THREE.ShaderMaterial({ vertexShader: FRESNEL_VERT, fragmentShader: FRESNEL_FRAG, transparent: true, depthWrite: false,
    blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { uC: { value: c.clone() }, uA: { value: dark ? 1 : 0.6 }, uT: { value: 0 }, uDark: { value: dark ? 1 : 0 } } });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); s.renderOrder = dark ? 9 : 11;
  return s;
}

interface PV { obj: THREE.Object3D; spin?: THREE.Object3D; px: number; py: number; cx: number; cy: number; vis: string; seen: number; t: number; color: THREE.Color; r: number; wake: number }

export class ProjectileView {
  readonly group = new THREE.Group();
  private map = new Map<number, PV>();
  private tick = 0;

  constructor(private particles: Particles) {}

  /** after every sim step */
  capture(m: Match) {
    this.tick++;
    for (const p of m.projectiles) {
      let v = this.map.get(p.id);
      if (!v) { v = this.make(p, m); this.map.set(p.id, v); this.group.add(v.obj); }
      v.px = v.cx; v.py = v.cy; v.cx = p.x; v.cy = p.y; v.seen = this.tick;
      if (p.flags & PF.REFLECTED && !(v.obj.userData.refl)) { v.obj.userData.refl = 1; v.color.lerp(new THREE.Color(0xbfe8ff), 0.5); }
    }
    for (const [id, v] of this.map) if (v.seen !== this.tick) { this.group.remove(v.obj); dispose(v.obj); this.map.delete(id); }
  }

  update(dt: number, alpha: number, m: Match) {
    const time = performance.now() / 1000;
    for (const p of m.projectiles) {
      const v = this.map.get(p.id);
      if (!v) continue;
      v.t += dt;
      const x = v.px + (v.cx - v.px) * alpha, y = v.py + (v.cy - v.py) * alpha;
      v.obj.position.set(x, y, 0.3);
      const dir = p.vx !== 0 ? Math.sign(p.vx) : p.face;
      const moving = Math.abs(v.cx - v.px) + Math.abs(v.cy - v.py) > 0.01;
      switch (v.vis) {
        case 'boomerang': case 'scale': v.spin!.rotation.z += dt * 22 * dir; break;
        case 'star': v.spin!.rotation.z += dt * 9; v.spin!.rotation.y += dt * 5; break;
        case 'card': v.spin!.rotation.y += dt * 14; break;
        case 'bomb': case 'cannon': case 'potion': case 'seed': v.spin!.rotation.z -= dt * 8 * dir; break;
        case 'lantern': v.spin!.position.y = Math.sin(time * 3 + p.id) * 0.08; v.spin!.rotation.y += dt * 1.5; break;
        case 'moth': { const w = Math.sin(time * 28) * 0.9; v.spin!.children[0].rotation.y = w; v.spin!.children[1].rotation.y = -w; v.obj.scale.x = dir; break; }
        case 'wave': v.obj.scale.set(dir, 1, 1); v.spin!.scale.setScalar(1 + Math.sin(time * 30) * 0.06); break;
        case 'beam': v.obj.scale.set(dir, 1, 1); break;
        case 'automaton': case 'clone': v.obj.scale.x = dir; v.spin!.position.y = Math.abs(Math.sin(time * 10)) * 0.06; break;
        case 'turret': v.obj.scale.x = p.face; break;
        case 'zone': case 'shade': {
          const k = Math.min(1, v.t * 3) * Math.min(1, p.life / 20);
          v.obj.scale.setScalar(p.r * k);
          (v.spin as THREE.Mesh).rotation.y += dt * 0.6;
          const u = ((v.obj.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms; u.uT.value = time;
          break;
        }
        case 'cloud': case 'raincloud': v.spin!.rotation.y += dt * 0.4; v.obj.scale.setScalar(Math.min(1, v.t * 4) * Math.min(1, p.life / 20)); break;
        case 'drum': v.spin!.scale.y = 1 + Math.max(0, Math.sin(time * 12.6)) * 0.08; break;
        case 'wall': v.obj.scale.set(1, Math.min(1, v.t * 6), 1); break;
      }
      // wakes
      v.wake += dt;
      if (moving && v.wake > 0.02 && !['zone', 'shade', 'puddle', 'spikes', 'hooktrap', 'drum', 'turret', 'wall', 'cloud', 'raincloud'].includes(v.vis)) {
        v.wake = 0;
        this.particles.spawn({ x: x + rnd(-0.05, 0.05), y: y + rnd(-0.05, 0.05), z: 0.3, color: v.color.getHex(), hdr: 2.4, size: v.r * rnd(0.9, 1.5), life: 0.22, kind: 1, grow: 0.4 });
        if (v.vis === 'plasma' || v.vis === 'star') this.particles.spawn({ x, y, z: 0.35, vx: rnd(-1, 1), vy: rnd(-1, 1), color: 0xffffff, hdr: 3, size: 0.06, life: 0.25, kind: 4 });
      }
      if (v.vis === 'raincloud' && Math.random() < dt * 40) {
        this.particles.spawn({ x: x + rnd(-p.r, p.r), y: y - 0.3, z: rnd(-0.2, 0.6), vy: -14, color: 0x9ad8ff, hdr: 2, size: 0.05, life: 0.3, kind: 0, stretch: 0.07 });
        if (Math.random() < 0.08) this.particles.spawn({ x: x + rnd(-p.r, p.r) * 0.6, y: y - 1.2, z: 0.4, color: 0xd8f0ff, hdr: 5, size: 0.3, life: 0.08, kind: 4 });
      }
      if (v.vis === 'cloud' && Math.random() < dt * 25) this.particles.spawn({ x: x + rnd(-p.r, p.r) * 0.7, y: y + rnd(-p.r, p.r) * 0.5, z: 0.2, vy: rnd(0.1, 0.5), color: v.color.getHex(), size: rnd(0.3, 0.6), grow: 1.6, life: 0.8, kind: 2, alpha: 0.35 });
      if (v.vis === 'puddle' && Math.random() < dt * 6) this.particles.spawn({ x: x + rnd(-p.r, p.r) * 0.8, y: y + 0.05, z: 0.3, vy: 0.4, color: 0x8a5cff, hdr: 1.5, size: 0.08, life: 0.6, kind: 1 });
    }
  }

  private make(p: Projectile, m: Match): PV {
    const d = PDEFS[p.kind];
    const ch = ROSTER[m.fighters[p.owner]?.ci ?? 0];
    const color = new THREE.Color(ch.trail);
    const accent = new THREE.Color(ch.palette[2] ?? ch.trail);
    const obj = new THREE.Group();
    const spin = new THREE.Group(); obj.add(spin);
    const r = p.r;
    const add = (o: THREE.Object3D, to: THREE.Object3D = spin) => { to.add(o); return o; };
    switch (d.vis) {
      case 'orb': case 'plasma':
        add(new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.55, 2), emissive(color, 4)));
        add(sprite(color, r * 2.6, d.vis === 'plasma' ? 1.8 : 1.3));
        if (d.vis === 'plasma') for (let i = 0; i < 3; i++) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.02, 6, 32), additive(color, 0.8))); t.rotation.set(rnd(0, 3), rnd(0, 3), 0); }
        break;
      case 'star': {
        const g = new THREE.OctahedronGeometry(r * 0.8, 0); g.scale(1, 1, 0.35);
        add(new THREE.Mesh(g, emissive(color, 3, 0xffffff))); add(sprite(color, r * 2.8, 1.4)); break;
      }
      case 'shard': {
        const g = new THREE.OctahedronGeometry(r, 0); g.scale(1.8, 0.6, 0.6);
        add(new THREE.Mesh(g, emissive(color, 3, 0x222233))); add(sprite(color, r * 2.4, 1.3)); break;
      }
      case 'scale': { const g = new THREE.CircleGeometry(r * 1.1, 6); g.scale(1, 0.7, 1); add(new THREE.Mesh(g, metal(0x8a9a6a, 0.3))); add(sprite(color, r * 3, 1.4)); break; }
      case 'card': add(new THREE.Mesh(new THREE.BoxGeometry(r * 1.4, r * 2, 0.02), emissive(color, 3, 0xffffff))); add(sprite(color, r * 2.6, 1.3)); break;
      case 'spines': { const g = new THREE.ConeGeometry(0.05, r * 3, 6); g.rotateZ(-Math.PI / 2); add(new THREE.Mesh(g, metal(0xd8c89a, 0.5))); obj.rotation.z = Math.atan2(p.vy, p.vx); break; }
      case 'rivet': { const g = new THREE.CylinderGeometry(r * 0.6, r * 0.6, r * 2.4, 8); g.rotateZ(Math.PI / 2); add(new THREE.Mesh(g, metal(0xc8a050))); add(sprite(new THREE.Color(0xffb040), r * 4, 1.5)); break; }
      case 'bomb': case 'cannon': {
        add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 20, 14), metal(d.vis === 'cannon' ? 0x23262b : 0x6a4a2a, 0.45)));
        const fuse = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 8, 6), emissive(new THREE.Color(0xff8a20), 6))); fuse.position.set(0, r * 0.8, 0);
        add(sprite(new THREE.Color(0xff7a20), r * 2.2, 2)); break;
      }
      case 'potion': {
        const body = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.6, roughness: 0.05, thickness: 0.3, emissive: potionColor(p.b, color), emissiveIntensity: 2.2 })));
        const neck = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.3, r * 0.6, 10), metal(0x7a6a50))); neck.position.y = r * 0.8;
        add(sprite(potionColor(p.b, color), r * 3)); void body; break;
      }
      case 'hair': add(new THREE.Mesh(new THREE.BoxGeometry(r * 1.3, r * 1.3, r * 1.3), emissive(color, 2.5, 0x332233))); add(sprite(color, r * 2.4, 1.3)); spin.rotation.set(0.5, 0.6, 0); break;
      case 'seed': { const g = new THREE.SphereGeometry(r * 0.7, 14, 10); g.scale(1, 1.4, 1); add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x7a5a2a, roughness: 0.6 }))); add(sprite(new THREE.Color(0x9adf6a), r * 2.5, 1.2)); break; }
      case 'boomerang': {
        const mat = d.name.includes('Lanza') ? metal(0xd8b04a, 0.25) : new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.5 });
        add(new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, r * 0.25, r * 0.25), mat)); add(new THREE.Mesh(new THREE.BoxGeometry(r * 0.25, r * 2.6, r * 0.25), mat));
        add(sprite(color, r * 4, 1.2)); break;
      }
      case 'wave': {
        const g = new THREE.TorusGeometry(r * 1.1, r * 0.16, 8, 32, Math.PI * 0.9); g.rotateZ(-Math.PI * 0.45);
        add(new THREE.Mesh(g, additive(color, 0.85))); const g2 = g.clone(); g2.scale(0.7, 0.7, 0.7); const w2 = add(new THREE.Mesh(g2, additive(color, 0.5))); w2.position.x = -r * 0.5;
        break;
      }
      case 'beam': { const g = new THREE.CylinderGeometry(r * 0.5, r * 0.5, 2.4, 12, 1, true); g.rotateZ(Math.PI / 2); g.translate(-0.9, 0, 0); add(new THREE.Mesh(g, additive(color, 0.9))); const core = g.clone(); core.scale(1, 0.4, 0.4); add(new THREE.Mesh(core, additive(new THREE.Color(0xffffff), 1))); add(sprite(color, r * 3, 1.8)); break; }
      case 'lantern': {
        add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 16, 12), emissive(color, 3.5, 0xffffff)));
        const cage = add(new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.85, 0), new THREE.MeshStandardMaterial({ color: 0x3a3226, metalness: 0.8, roughness: 0.4, wireframe: true })));
        void cage; add(sprite(color, r * 3.4, 1.6)); break;
      }
      case 'moth': {
        for (const s of [1, -1]) { const g = new THREE.CircleGeometry(r * 0.9, 3); g.translate(r * 0.6 * s, 0, 0); const w = new THREE.Mesh(g, additive(color, 0.9)); spin.add(w); }
        add(sprite(color, r * 2.6, 1.6)); break;
      }
      case 'drum': {
        const body = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 1.3, 24), new THREE.MeshStandardMaterial({ color: 0x5a2a1a, roughness: 0.55 })));
        body.position.y = r * 0.65;
        for (const yy of [0.05, 1.25]) { const rim = add(new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, 0.05, 6, 24), metal(0xc8a050))); rim.rotation.x = Math.PI / 2; rim.position.y = r * yy; }
        const skin = add(new THREE.Mesh(new THREE.CircleGeometry(r * 0.97, 24), emissive(color, 1.4, 0xe8dcc0))); skin.rotation.x = -Math.PI / 2; skin.position.y = r * 1.31;
        break;
      }
      case 'spikes': for (let i = 0; i < 6; i++) { const c = add(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6), metal(0x7a8a5a, 0.4))); c.position.set((i - 2.5) * r * 0.32, 0.22, rnd(-0.2, 0.2)); c.rotation.z = rnd(-0.3, 0.3); } break;
      case 'hooktrap': { const disc = add(new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ color: 0x14101c, roughness: 0.3, transparent: true, opacity: 0.75 }))); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; for (let i = 0; i < 4; i++) { const h = add(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12, Math.PI * 1.2), metal(0x9a8aaa))); h.position.set((i - 1.5) * 0.22, 0.06, 0); h.rotation.x = -Math.PI / 2; } break; }
      case 'puddle': { const g = new THREE.CircleGeometry(r, 28); g.scale(1, 0.55, 1); const pm = add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x0a0614, roughness: 0.05, clearcoat: 1, emissive: 0x2a1050, emissiveIntensity: 0.6 }))); pm.rotation.x = -Math.PI / 2; pm.position.y = 0.015; break; }
      case 'cloud': case 'raincloud': {
        const mat = new THREE.MeshStandardMaterial({ color: d.vis === 'raincloud' ? 0x3a4050 : color.clone().lerp(new THREE.Color(0x404040), 0.4), roughness: 1, transparent: true, opacity: d.vis === 'raincloud' ? 0.92 : 0.6, emissive: d.vis === 'raincloud' ? 0x1a2a40 : color.clone().multiplyScalar(0.3) });
        for (let i = 0; i < 9; i++) { const b = add(new THREE.Mesh(new THREE.SphereGeometry(r * rnd(0.35, 0.55), 14, 10), mat)); b.position.set(rnd(-r, r) * 0.7, rnd(-r, r) * 0.25, rnd(-r, r) * 0.35); }
        break;
      }
      case 'wall': {
        const g = new THREE.BoxGeometry(0.12, r * 2.4, 1.2); g.translate(0, r * 0.6, 0);
        add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xd8dde8, metalness: 1, roughness: 0.04, clearcoat: 1, emissive: color, emissiveIntensity: 0.15 })));
        add(sprite(color, r * 3, 1.0)); break;
      }
      case 'automaton': {
        const body = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, r * 1.0, 14), metal(0xb8893a, 0.35))); body.position.y = 0;
        const head = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 14, 10), metal(0xc89a4a, 0.3))); head.position.y = r * 0.7;
        const eye = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 8, 6), emissive(new THREE.Color(0xff5a20), 8))); eye.position.set(r * 0.3, r * 0.72, 0.05);
        for (const s of [-1, 1]) { const wheel = add(new THREE.Mesh(new THREE.TorusGeometry(r * 0.22, r * 0.07, 6, 14), metal(0x3a3a3a))); wheel.position.set(s * r * 0.3, -r * 0.55, 0.2); }
        const chim = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.08, r * 0.4, 8), metal(0x5a4a3a))); chim.position.set(-r * 0.2, r * 0.95, 0);
        break;
      }
      case 'clone': {
        const g = new THREE.CapsuleGeometry(r * 0.45, r * 1.4, 6, 16);
        add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xffffff, iridescence: 1, iridescenceIOR: 1.8, roughness: 0.1, transmission: 0.5, thickness: 0.5, emissive: color, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 })));
        const hat = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.34, r * 0.55, 16), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.4 }))); hat.position.y = r * 1.3;
        add(sprite(color, r * 3.2, 1.2));
        break;
      }
      case 'turret': {
        const base = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.8, r * 0.5, 12), metal(0x8a6a3a))); base.position.y = r * 0.25;
        const head = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 14, 10), metal(0xc8a050, 0.3))); head.position.y = r * 0.75;
        const barrel = add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.14, r * 0.9, 10), metal(0x3a3a3a))); barrel.rotation.z = -Math.PI / 2; barrel.position.set(r * 0.5, r * 0.8, 0);
        const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 8, 6), emissive(new THREE.Color(0x60ff90), 6))); lamp.position.set(0, r * 1.2, 0);
        break;
      }
      case 'zone': {
        const sh = fresnelSphere(color); obj.add(sh); obj.children.reverse();
        for (let i = 0; i < 3; i++) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(1 - i * 0.18, 0.004, 6, 64), additive(color, 0.22))); t.rotation.x = Math.PI / 2 + i * 0.4; }
        break;
      }
      case 'shade': { const sh = fresnelSphere(new THREE.Color(0x6a3aa0), true); obj.add(sh); obj.children.reverse(); break; }
      case 'explosion': default: break;
    }
    obj.renderOrder = 10;
    return { obj, spin, px: p.x, py: p.y, cx: p.x, cy: p.y, vis: d.vis, seen: this.tick, t: 0, color: d.vis === 'potion' ? potionColor(p.b, color) : color, r, wake: 0 };
    void accent;
  }

  dispose() { for (const v of this.map.values()) dispose(v.obj); this.map.clear(); }
}

export function potionColor(b: number, fallback: THREE.Color) {
  return new THREE.Color([fallback.getHex(), 0x7aff4a, 0x3aaa5a, 0xa080ff, 0xff7ab0, 0xff6a20][b] ?? fallback.getHex());
}
function dispose(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}
