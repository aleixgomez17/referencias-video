// Training overlay: hitboxes (red), grab boxes (violet), hurtboxes (yellow capsules; blue when
// intangible / invincible), projectiles (orange), ledge points and the camera bounds. Toggle: F2.
import * as THREE from 'three';
import { activeHitboxes, hurtbox } from '@shared/sim/combat.ts';
import { ledgePos } from '@shared/sim/fighter.ts';
import type { Match } from '@shared/sim/types.ts';
import type { StageGeo } from '@shared/sim/stage.ts';

const SEG = 24;
export class DebugView {
  readonly group = new THREE.Group();
  private geo = new THREE.BufferGeometry();
  private pos = new Float32Array(6 * SEG * 200);
  private col = new Float32Array(6 * SEG * 200);
  private n = 0;
  visible = false;
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false });
    const lines = new THREE.LineSegments(this.geo, mat);
    lines.renderOrder = 999; lines.frustumCulled = false;
    this.group.add(lines);
    this.group.visible = false;
  }
  toggle(on = !this.visible) { this.visible = on; this.group.visible = on; }
  private seg(x0: number, y0: number, x1: number, y1: number, c: THREE.Color) {
    if (this.n * 6 + 6 > this.pos.length) return;
    const i = this.n * 6;
    this.pos.set([x0, y0, 0, x1, y1, 0], i);
    this.col.set([c.r, c.g, c.b, c.r, c.g, c.b], i);
    this.n++;
  }
  private circle(x: number, y: number, r: number, c: THREE.Color, from = 0, to = Math.PI * 2) {
    for (let k = 0; k < SEG; k++) {
      const a0 = from + ((to - from) * k) / SEG, a1 = from + ((to - from) * (k + 1)) / SEG;
      this.seg(x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, c);
    }
  }
  update(m: Match, stage: StageGeo) {
    if (!this.visible) return;
    this.n = 0;
    const RED = new THREE.Color(2.2, 0.15, 0.1), GRAB = new THREE.Color(1.4, 0.3, 2.2), HURT = new THREE.Color(1.6, 1.4, 0.2), INT = new THREE.Color(0.3, 0.8, 2.2), PROJ = new THREE.Color(2.2, 0.9, 0.1), LEDGE = new THREE.Color(0.2, 2, 0.6);
    for (const f of m.fighters) {
      if (f.stocks <= 0 && f.st >= 31) continue;
      const h = hurtbox(f);
      const c = f.intang || f.inv ? INT : HURT;
      this.circle(h.x, h.y1, h.r, c, 0, Math.PI);
      this.circle(h.x, h.y0, h.r, c, Math.PI, Math.PI * 2);
      this.seg(h.x - h.r, h.y0, h.x - h.r, h.y1, c);
      this.seg(h.x + h.r, h.y0, h.x + h.r, h.y1, c);
      for (const b of activeHitboxes(f)) this.circle(b.x, b.y, b.r, b.grab ? GRAB : RED);
    }
    for (const p of m.projectiles) this.circle(p.x, p.y, p.r, PROJ);
    for (let i = 0; i < stage.solids.length * 2; i++) {
      const s = stage.solids[i >> 1];
      if (!((i & 1) ? s.ledgeR : s.ledgeL)) continue;
      const [lx, ly] = ledgePos(stage, i);
      this.circle(lx, ly, 0.12, LEDGE);
    }
    this.geo.setDrawRange(0, this.n * 2);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
