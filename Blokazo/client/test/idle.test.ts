import { describe, expect, it } from 'vitest';
import { GESTURES } from '../src/anim/idle.ts';
import { ROSTER } from '@shared/characters/index.ts';
import { ease } from '../src/anim/easing.ts';

describe('idle data', () => {
  it('every character gesture exists in the gesture library', () => {
    for (const c of ROSTER) if (c.idle.gesture) expect(GESTURES[c.idle.gesture], `${c.id}: ${c.idle.gesture}`).toBeDefined();
  });
  it('easing curves start at 0 and end at 1', () => {
    for (const [name, f] of Object.entries(ease)) {
      expect(Math.abs(f(0)), name).toBeLessThan(1e-6);
      expect(Math.abs(f(1) - 1), name).toBeLessThan(1e-3);
    }
  });
});
