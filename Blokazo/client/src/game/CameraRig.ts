// Dynamic fight camera: frames every active fighter with margins, clamped to the stage's camera box,
// critically damped, with trauma-based shake and punch-in zooms.
import * as THREE from 'three';
import type { StageGeo } from '@shared/sim/stage.ts';

export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 1200);
  private pos = new THREE.Vector3(0, 3, 30);
  private look = new THREE.Vector3(0, 2, 0);
  get target() { return this.look; }
  trauma = 0;
  /** accessibility: camera shake multiplier */
  shakeMul = 1;
  /** stage-event camera roll (radians), eased */
  roll = 0; private rollNow = 0;
  shakeDir = new THREE.Vector2();
  punch = 0; // extra zoom-in (0..1)
  punchAt = new THREE.Vector3();
  private t = 0;

  constructor(readonly stage: StageGeo) {}

  update(dt: number, targets: { x: number; y: number }[], aspect: number) {
    this.t += dt;
    this.cam.aspect = aspect;
    const c = this.stage.cam;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of targets) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + 2); }
    if (!targets.length) { x0 = -4; x1 = 4; y0 = 0; y1 = 4; }
    x0 = Math.max(c.l, x0 - 3.2); x1 = Math.min(c.r, x1 + 3.2); y0 = Math.max(c.b, y0 - 1.6); y1 = Math.min(c.t, y1 + 1.8);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const fovY = THREE.MathUtils.degToRad(this.cam.fov);
    const needH = Math.max(y1 - y0, (x1 - x0) / aspect, 7.5);
    let dist = needH / 2 / Math.tan(fovY / 2) * 1.08;
    dist = Math.min(dist, 64);
    const goalLook = new THREE.Vector3(cx, cy, 0);
    if (this.punch > 0.001) { goalLook.lerp(this.punchAt, this.punch * 0.6); dist *= 1 - this.punch * 0.35; }
    const goalPos = new THREE.Vector3(cx * 0.94, cy + dist * 0.11, dist);
    const k = 1 - Math.exp(-dt * 3.2);
    this.pos.lerp(goalPos, k); this.look.lerp(goalLook, k);
    this.punch = Math.max(0, this.punch - dt * 2.2);
    // shake (directional, decaying trauma²)
    const s = this.trauma * this.trauma;
    const n = (f: number, o: number) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    const sx = (n(37, 0) * 0.25 + this.shakeDir.x * n(53, 2)) * s * 0.45;
    const sy = (n(41, 5) * 0.25 + this.shakeDir.y * n(59, 7)) * s * 0.45;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.cam.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z);
    this.cam.lookAt(this.look.x + sx * 0.6, this.look.y + sy * 0.6, this.look.z);
    this.rollNow += (this.roll - this.rollNow) * (1 - Math.exp(-dt * 1.5));
    this.cam.rotation.z += sx * 0.012 + this.rollNow;
    this.cam.updateProjectionMatrix();
  }
  shake(amount: number, dx = 0, dy = 0) {
    this.trauma = Math.min(1, this.trauma + amount * this.shakeMul);
    this.shakeDir.set(dx, dy);
  }
  snap() { this.pos.set(0, 4, 28); this.look.set(0, 2, 0); }
}
