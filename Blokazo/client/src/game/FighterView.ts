// Visual representation of one simulated fighter: model, facing, interpolation and animation.
import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import { phys } from '@shared/sim/phys.ts';
import type { Fighter } from '@shared/sim/types.ts';
import { loadFighter, type FighterModel } from '../art/fighter.ts';
import { ART } from '../art/characters/index.ts';
import { Animator } from '../anim/Animator.ts';

export class FighterView {
  readonly holder = new THREE.Group();
  readonly turn = new THREE.Group();
  model!: FighterModel;
  anim!: Animator;
  scale = 1;
  prev = { x: 0, y: 0 };
  cur = { x: 0, y: 0 };
  face = 1;
  private faceVis = 1;
  ready = false;

  constructor(readonly slot: number, readonly ci: number) {
    this.holder.add(this.turn);
  }
  async load(skin = 0) {
    const c = ROSTER[this.ci];
    this.model = await loadFighter(c.id, c);
    this.model.setSkin(c.skins[skin]);
    const art = ART[c.id];
    this.scale = (phys(this.ci).h * 1.1) / art.prop.height;
    this.model.root.scale.setScalar(this.scale);
    this.turn.add(this.model.root);
    this.anim = new Animator(this.model, c, art, this.ci);
    this.ready = true;
  }
  /** called after each sim step */
  capture(f: Fighter) {
    this.prev.x = this.cur.x; this.prev.y = this.cur.y;
    this.cur.x = f.x; this.cur.y = f.y;
    this.face = f.face;
  }
  teleport(f: Fighter) { this.prev.x = this.cur.x = f.x; this.prev.y = this.cur.y = f.y; }
  render(f: Fighter, alpha: number, dt: number, frame: number, opp: Fighter | null = null) {
    if (!this.ready) return;
    const x = this.prev.x + (this.cur.x - this.prev.x) * alpha;
    const y = this.prev.y + (this.cur.y - this.prev.y) * alpha;
    this.holder.position.set(x, y, 0);
    // smooth turn toward facing (3/4 toward camera)
    this.faceVis += (f.face - this.faceVis) * (1 - Math.exp(-dt * 22));
    this.turn.rotation.y = this.faceVis * (Math.PI / 2 - 0.42);
    this.anim.update(f, dt, { alpha, frame, opp });
  }
}
