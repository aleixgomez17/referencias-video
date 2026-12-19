// Item visuals: procedural toy-like models for the 10 items, held/thrown/placed states, the hammer
// swing and the star's rainbow aura. Reads the match state each frame.
import * as THREE from 'three';
import type { Match } from '@shared/sim/types.ts';
import { IK, IS } from '@shared/sim/items.ts';
import type { FighterView } from '../game/FighterView.ts';
import type { Particles } from './Particles.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15, ...o });
const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const V = (x: number, y: number) => new THREE.Vector2(x, y);

function label(text: string, fg: string, bg: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, 128, 128);
  x.fillStyle = fg; x.font = 'bold 96px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function star5(r0: number, r1: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? r1 : r0; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath(); return s;
}

export function itemModel(kind: number): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case IK.BOMBA: {
      g.add(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 3, 0.12), phys({ color: 0x1c1e2c, metalness: 0.3 })));
      const band = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.12, 0.66, 2, 0.04), glowMat(0xff3a2a, 2.2)); g.add(band);
      const fuse = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12, Math.PI), phys({ color: 0xd8c8a0 })); fuse.position.y = 0.36; fuse.rotation.y = Math.PI / 2; g.add(fuse);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMat(0xffd040, 4)); spark.position.set(0, 0.45, 0.12); spark.name = 'spark'; g.add(spark);
      break;
    }
    case IK.MARTILLO: {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 10).translate(0, 0.45, 0), phys({ color: 0xffd23a }));
      const head = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.34, 0.34, 3, 0.1), phys({ color: 0xff3a4a })); head.position.y = 0.95;
      const caps: THREE.Mesh[] = [];
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 18).rotateZ(Math.PI / 2), phys({ color: 0x3a8aff })); c.position.set(s * 0.33, 0.95, 0); caps.push(c); }
      g.add(handle, head, ...caps); g.position.y = -0.1;
      break;
    }
    case IK.BATIDO: {
      g.add(new THREE.Mesh(new THREE.LatheGeometry([V(0.0, 0), V(0.16, 0), V(0.2, 0.05), V(0.25, 0.55), V(0.27, 0.6), V(0, 0.6)], 24), phys({ color: 0xff8ac0, transmission: 0, opacity: 1 })));
      const cream = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 12).scale(1, 0.6, 1), phys({ color: 0xfff4f0, roughness: 0.6, clearcoat: 0 })); cream.position.y = 0.64; g.add(cream);
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), phys({ color: 0xe0102a })); cherry.position.y = 0.8; g.add(cherry);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), phys({ color: 0x40d0ff })); straw.position.set(0.08, 0.85, 0); straw.rotation.z = -0.3; g.add(straw);
      break;
    }
    case IK.MUELLE: {
      const pts: THREE.Vector3[] = []; for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2 * 5; pts.push(new THREE.Vector3(Math.cos(a) * 0.22, 0.06 + (i / 80) * 0.42, Math.sin(a) * 0.22)); }
      const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.03, 6), phys({ color: 0xc8d0dc, metalness: 1, roughness: 0.25 })); coil.name = 'coil'; g.add(coil);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.07, 24), phys({ color: 0x2a3040 })); base.position.y = 0.035; g.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 24), phys({ color: 0xff4a3a })); top.position.y = 0.5; top.name = 'top'; g.add(top);
      break;
    }
    case IK.ESTRELLA: {
      const s = new THREE.Mesh(new THREE.ExtrudeGeometry(star5(0.42, 0.19), { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }).translate(0, 0, -0.05), phys({ color: 0x18141c, metalness: 0.2, roughness: 0.2, iridescence: 1, iridescenceIOR: 1.8, emissive: 0xffc040, emissiveIntensity: 0.6 }));
      s.position.y = 0.45; s.name = 'spin'; g.add(s);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), glowMat(0xffe080, 3)); hole.position.set(0, 0.45, 0.1); g.add(hole);
      break;
    }
    case IK.CUBO: {
      const t = label('?', '#fff6c8', '#7a2ad8');
      const c = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.6, 0.6, 3, 0.08), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 1, emissive: 0x6a2ac8, emissiveIntensity: 0.6, emissiveMap: t }));
      c.position.y = 0.32; c.name = 'spin'; g.add(c);
      break;
    }
    case IK.ESFERA: {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xc080ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, emissive: 0x5a20a0, emissiveIntensity: 0.8 }));
      shell.position.y = 0.55; g.add(shell);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), glowMat(0xffc0ff, 3)); core.position.y = 0.55; core.name = 'spin'; g.add(core);
      break;
    }
    case IK.PATO: {
      const y = phys({ color: 0xffd21a, roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14).scale(1.25, 0.85, 1), y); body.position.y = 0.26; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12), y); head.position.set(0.18, 0.56, 0); g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 12).rotateZ(-Math.PI / 2).scale(1, 0.6, 1), phys({ color: 0xff7a1a })); beak.position.set(0.4, 0.53, 0); g.add(beak);
      for (const z of [-0.1, 0.1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), phys({ color: 0x101010 })); e.position.set(0.3, 0.62, z); g.add(e); }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 10).rotateZ(Math.PI / 2.6), y); tail.position.set(-0.38, 0.38, 0); g.add(tail);
      break;
    }
    case IK.IMAN: {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.09, 12, 24, Math.PI), phys({ color: 0xe02a3a })); arc.position.y = 0.45; g.add(arc);
      for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 14), phys({ color: 0xe8eef6, metalness: 1, roughness: 0.2 })); tip.position.set(s * 0.25, 0.35, 0); g.add(tip); }
      break;
    }
    default: { // rainbow shard
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0).scale(0.6, 1.3, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, iridescence: 1, iridescenceIOR: 2, clearcoat: 1, emissive: 0x8040ff, emissiveIntensity: 0.6 }));
      m.position.y = 0.45; m.name = 'spin'; g.add(m);
    }
  }
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; } });
  return g;
}

export class ItemView {
  readonly group = new THREE.Group();
  private live = new Map<number, THREE.Group>();
  private hammers = new Map<number, THREE.Group>();
  private t = 0;
  constructor(private particles: Particles) {}

  update(m: Match, dt: number, views: FighterView[]) {
    this.t += dt;
    const seen = new Set<number>();
    for (const it of m.items) {
      seen.add(it.id);
      let g = this.live.get(it.id);
      if (!g) { g = itemModel(it.kind); g.userData.kind = it.kind; g.scale.setScalar(0.01); this.live.set(it.id, g); this.group.add(g); }
      if (g.userData.kind !== it.kind) { this.group.remove(g); g = itemModel(it.kind); g.userData.kind = it.kind; this.live.set(it.id, g); this.group.add(g); }
      const v = it.state === IS.HELD ? views[it.holder] : null;
      if (v) {
        const f = m.fighters[it.holder];
        g.position.set(v.holder.position.x + f.face * 0.5, v.holder.position.y + 0.95, 0.35);
        g.rotation.set(0, 0, -f.face * 0.3);
      } else {
        g.position.lerp(new THREE.Vector3(it.x, it.y, 0), 0.6);
        g.rotation.z = it.state === IS.THROWN ? g.rotation.z - dt * 14 * Math.sign(it.vx || 1) : g.rotation.z * 0.8;
      }
      const s = g.scale.x + (1.25 - g.scale.x) * Math.min(1, dt * 10);
      g.scale.setScalar(s);
      const spin = g.getObjectByName('spin'); if (spin) spin.rotation.y += dt * 2;
      const spark = g.getObjectByName('spark'); if (spark) { spark.scale.setScalar(0.7 + Math.random() * 0.8); if (Math.random() < 0.5) this.particles.spawn({ x: g.position.x, y: g.position.y + 0.45, z: 0.1, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, color: 0xffc040, hdr: 3, size: 0.04, life: 0.25, kind: 0, g: 6 }); }
      if (it.kind === IK.MUELLE && it.state === IS.PLACED) { const k = Math.max(0, 1 - it.t / 12); const top = g.getObjectByName('top'), coil = g.getObjectByName('coil'); if (top && coil) { const sq = 1 - 0.35 * Math.sin(k * Math.PI); coil.scale.y = sq; top.position.y = 0.06 + 0.44 * sq; } }
      if (it.kind === IK.ESFERA) g.scale.setScalar(s * (1 + 0.06 * Math.sin(this.t * 5)) * (it.t < 8 ? 1.15 : 1));
      // free items: glint & blink before despawn
      g.visible = !(it.state !== IS.HELD && it.life < 120 && Math.floor(this.t * 12) % 2 === 0);
      if (it.state === IS.FREE && Math.random() < dt * 2) this.particles.spawn({ x: it.x + (Math.random() - 0.5) * 0.6, y: it.y + 0.3 + Math.random() * 0.5, z: 0.4, color: 0xfff4c0, hdr: 2.5, size: 0.14, life: 0.4, kind: 4 });
    }
    for (const [id, g] of this.live) if (!seen.has(id)) {
      this.group.remove(g); this.live.delete(id);
      for (let i = 0; i < 10; i++) this.particles.spawn({ x: g.position.x, y: g.position.y + 0.3, z: 0.3, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 3, color: 0xffffff, hdr: 2, size: 0.1, life: 0.35, kind: 4 });
    }
    // hammer swings and star auras
    for (const f of m.fighters) {
      const v = views[f.slot];
      let h = this.hammers.get(f.slot);
      if (f.hammer > 0 && v) {
        if (!h) { h = itemModel(IK.MARTILLO); h.scale.setScalar(1.3); this.hammers.set(f.slot, h); this.group.add(h); }
        const c = f.hammer % 26;
        // wind-up (0–8) behind the head, slam (9–14) forward, recover
        const a = c < 9 ? -0.6 + (c / 9) * -1.2 : c < 15 ? -1.8 + ((c - 9) / 6) * 3.4 : 1.6 - ((c - 15) / 11) * 2.2;
        h.position.set(v.holder.position.x - f.face * 0.1, v.holder.position.y + 0.9, 0.4);
        h.rotation.set(0, 0, -f.face * a);
        h.visible = true;
      } else if (h) h.visible = false;
      if (f.star > 0 && v && Math.random() < 0.8) {
        const hue = (this.t * 2 + Math.random()) % 1;
        this.particles.spawn({ x: v.holder.position.x + (Math.random() - 0.5) * 1.2, y: v.holder.position.y + Math.random() * 2, z: 0.6, vy: 1, color: new THREE.Color().setHSL(hue, 1, 0.6), hdr: 2.5, size: 0.14, life: 0.5, kind: 4, spin: 4 });
      }
    }
  }
}
