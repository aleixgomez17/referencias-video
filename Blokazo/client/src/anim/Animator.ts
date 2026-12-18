// Placeholder combat animator (F1): guard stance with breathing; replaced by the clip system in F2.
import type { CharacterDef } from '@shared/characters/types.ts';
import type { Fighter } from '@shared/sim/types.ts';
import type { ArtDef } from '../art/types.ts';
import type { FighterModel } from '../art/fighter.ts';
import { applyPose, breathe, stancePose } from './pose.ts';

export class Animator {
  time = 0;
  constructor(readonly model: FighterModel, readonly char: CharacterDef, readonly art: ArtDef) {}
  update(f: Fighter, dt: number, _frame: number) {
    this.time += dt;
    const p = breathe(stancePose(this.art.style, this.art.prop.armAngle), this.time, 1, this.art.style?.weight);
    applyPose(this.model, p, this.art.prop.height / 1.8);
    this.model.update(dt);
    void f;
  }
}
