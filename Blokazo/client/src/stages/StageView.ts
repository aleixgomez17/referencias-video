// Sculpted stage renderer: builds the stage art (sky, parallax layers, islands, props, fluids),
// owns the stage lighting/environment/fog/grade and the ambient particle emitters.
import * as THREE from 'three';
import type { StageGeo } from '@shared/sim/stage.ts';
import { makeEnvironment, makeLightRig, type LightRig } from '../render/lighting.ts';
import type { Post } from '../render/post.ts';
import { Particles } from '../fx/Particles.ts';
import { skyDome, type Ambient } from './kit.ts';
import { Builder, type StageArt } from './builder.ts';
import { STAGE_ART } from './defs.ts';
import { HazardView } from './Hazards.ts';
import type { CameraRig } from '../game/CameraRig.ts';
import type { Match, SimEvent } from '@shared/sim/types.ts';

const rr = (a: [number, number]) => a[0] + Math.random() * (a[1] - a[0]);

export class StageView {
  readonly group = new THREE.Group();
  readonly art: StageArt;
  readonly rig: LightRig;
  readonly particles = new Particles(3072);
  private b: Builder;
  private sky: THREE.Mesh;
  private timeU: { value: number }[] = [];
  private acc: number[] = [];
  private t = 0;
  private lastFrame = 0;
  readonly hazards: HazardView;

  constructor(readonly geo: StageGeo, private renderer: THREE.WebGLRenderer, cam: CameraRig, host?: HTMLElement) {
    const id = geo.id.replace(':torneo', '');
    this.art = STAGE_ART[id] ?? STAGE_ART.forja;
    this.b = new Builder(geo);
    this.art.build(this.b);
    this.b.slabPlats(new THREE.MeshStandardMaterial({ color: 0x555060, roughness: 0.6 }));
    this.group.add(this.b.group);
    this.sky = skyDome(this.art.sky);
    this.group.add(this.sky);
    this.group.add(this.particles.group);
    this.particles.group.renderOrder = 4;
    const L = this.art.light;
    this.rig = makeLightRig({ key: L.key, keyI: L.keyI, fill: L.fill, rim: L.rim, area: 14, shadowSize: 2048 });
    this.rig.key.position.set(...(L.keyPos ?? [6, 14, 10]));
    this.rig.fill.intensity = L.fillI ?? 0.9;
    this.rig.rim.intensity = L.rimI ?? 3.2;
    if (L.rim2 !== undefined) this.rig.rim2.color.set(L.rim2);
    this.rig.rim2.intensity = L.rim2I ?? 1.8;
    this.rig.hemi.color.set(L.sky ?? 0x3a4466); this.rig.hemi.groundColor.set(L.ground ?? 0x120e0c); this.rig.hemi.intensity = L.hemiI ?? 0.35;
    this.group.add(this.rig.group);
    this.hazards = new HazardView(geo, this.particles, this.rig, cam, host);
    this.group.add(this.hazards.group);
    // collect animated time uniforms once
    this.group.traverse((o) => {
      const mats = ([] as THREE.Material[]).concat(((o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined) ?? []);
      for (const m of mats) {
        const u = (m.userData?.uniforms ?? (m as THREE.ShaderMaterial).uniforms) as Record<string, { value: unknown }> | undefined;
        const tu = u?.uTime ?? u?.uT;
        if (tu && typeof tu.value === 'number' && !this.timeU.includes(tu as { value: number })) this.timeU.push(tu as { value: number });
      }
    });
    this.acc = this.art.ambient.map(() => 0);
    this.update(0, 0, null, null);
  }

  onEvents(ev: SimEvent[]) { this.hazards.onEvents(ev); }
  dispose() { this.hazards.dispose(); }

  /** Apply fog/environment/background to the scene and the grade/bloom to the post chain. */
  applyTo(scene: THREE.Scene, post: Post | null) {
    const a = this.art;
    scene.background = new THREE.Color(a.sky.horizon);
    scene.fog = new THREE.Fog(a.fog[0], a.fog[1], a.fog[2]);
    scene.environment = makeEnvironment(this.renderer, a.env);
    scene.environmentIntensity = a.envI ?? 0.7;
    if (post) {
      post.grade.set(a.grade);
      if (a.bloom !== undefined) post.bloom.intensity = a.bloom;
    }
  }

  /** Pre-warm the ambient particles so the first frame is not empty. */
  prewarm(target: THREE.Vector3) {
    for (let i = 0; i < 300; i++) { this.emit(1 / 30, target); this.particles.update(1 / 30); }
  }

  update(frame: number, dt: number, target: THREE.Vector3 | null, m: Match | null) {
    this.t += dt;
    this.b.updatePlats(frame);
    for (const u of this.timeU) u.value = this.t;
    for (const f of this.b.tickers) f(this.t, dt, frame);
    if (target && dt > 0) this.emit(dt, target);
    if (m && target) this.hazards.update(m, dt, target);
    this.particles.update(dt);
    this.lastFrame = frame;
  }

  private emit(dt: number, target: THREE.Vector3) {
    this.art.ambient.forEach((a: Ambient, i) => {
      this.acc[i] += a.rate * dt;
      while (this.acc[i] >= 1) {
        this.acc[i] -= 1;
        const cols = Array.isArray(a.color) ? a.color : [a.color];
        const life = rr(a.life);
        // spawn uniformly; prewarm by aging a random fraction is approximated by spawning across the box
        this.particles.spawn({
          x: target.x + (Math.random() * 2 - 1) * a.box.x, y: rr(a.box.y), z: rr(a.box.z),
          vx: rr(a.vel.x), vy: rr(a.vel.y), vz: a.vel.z ? rr(a.vel.z) : 0,
          color: cols[(Math.random() * cols.length) | 0], hdr: a.hdr ?? 1, size: rr(a.size), life,
          kind: a.kind, g: a.g ?? 0, drag: a.drag ?? 0, spin: a.spin ? (Math.random() * 2 - 1) * a.spin : 0, rot: Math.random() * 6.28,
          alpha: a.alpha ?? 1, grow: a.grow ?? 1, stretch: a.stretch ?? 0.04,
        });
      }
    });
  }
  get frame() { return this.lastFrame; }
}
