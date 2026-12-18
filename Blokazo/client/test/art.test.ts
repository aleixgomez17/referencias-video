import { describe, expect, it } from 'vitest';
import { ROSTER } from '../../shared/src/characters/index.ts';
import { ART } from '../src/art/characters/index.ts';
import { bakeArt, recordArt } from '../src/art/bake.ts';
import { MAX_ZONES } from '../src/art/material.ts';

describe('art roster', () => {
  it('every playable character has a sculpt', () => {
    for (const c of ROSTER) expect(ART[c.id], c.id).toBeTruthy();
    expect(Object.keys(ART).length).toBe(ROSTER.length);
  });
  it('heroic proportions and zone limits', () => {
    for (const a of Object.values(ART)) {
      const head = a.prop.head ?? 0.18;
      expect(head, a.id).toBeGreaterThanOrEqual(1 / 6.8);
      expect(head, a.id).toBeLessThanOrEqual(1 / 5);
      expect(Object.keys(a.zones).length, a.id).toBeLessThanOrEqual(MAX_ZONES);
    }
  });
  it('every sculpt records against valid bones and zones', () => {
    for (const a of Object.values(ART)) {
      const { s, sk } = recordArt(a);
      expect(s.prims.length, a.id).toBeGreaterThan(40);
      for (const p of s.prims) {
        expect(p.bone, a.id).toBeGreaterThanOrEqual(0);
        expect(p.bone, a.id).toBeLessThan(sk.bones.length);
        expect(p.zone, a.id).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('bake', () => {
  it('bakes a character into watertight-ish skinned pieces within budget', () => {
    const b = bakeArt(ART.glitch);
    const body = b.pieces.find((p) => p.def.name === 'body')!;
    expect(body).toBeTruthy();
    const tris = body.data.indices.length / 3;
    expect(tris).toBeGreaterThan(5000);
    expect(tris).toBeLessThanOrEqual(36000);
    // skin weights normalised
    const w = body.data.skinWeight;
    for (let i = 0; i < w.length; i += 4 * 97) expect(w[i] + w[i + 1] + w[i + 2] + w[i + 3]).toBeCloseTo(1, 2);
  }, 30000);
});
