import { describe, expect, it } from 'vitest';
import { Vox } from '../src/voxel/builder.ts';
import { meshVox } from '../src/voxel/mesher.ts';
import { colorOf, kindOf, glass, glow, metal, PRESENT, Kind, mat, norm } from '../src/voxel/material.ts';
import { mulberry32 } from '../src/math/noise.ts';

describe('material packing', () => {
  it('packs color and kind and marks presence', () => {
    const m = metal(0x12abef);
    expect(colorOf(m)).toBe(0x12abef);
    expect(kindOf(m)).toBe(Kind.METAL);
    expect(m & PRESENT).toBeTruthy();
    expect(kindOf(norm(0x00ff00))).toBe(Kind.MATTE);
    expect(kindOf(glow(0xffffff))).toBe(Kind.GLOW);
    expect(mat(0, Kind.HOT) & PRESENT).toBeTruthy(); // black is still a voxel
  });
});

describe('Vox builder', () => {
  it('fills an inclusive box', () => {
    const v = new Vox();
    v.box(0, 0, 0, 2, 1, 0, 0xff0000);
    expect(v.size).toBe(3 * 2 * 1);
  });
  it('subtracts and paints only existing voxels', () => {
    const v = new Vox();
    v.box(0, 0, 0, 3, 3, 3, 0xff0000);
    v.box(0, 0, 0, 1, 3, 3, 0, 'sub');
    expect(v.size).toBe(2 * 4 * 4);
    v.box(-5, -5, -5, 5, 5, 5, 0x00ff00, 'paint');
    expect(v.size).toBe(32);
    for (const m of v.map.values()) expect(colorOf(m)).toBe(0x00ff00);
  });
  it('mirrors across x = 0 with sym', () => {
    const v = new Vox();
    v.sym(() => v.set(3, 1, 2, 0xffffff));
    expect(v.size).toBe(2);
    const b = v.bounds();
    expect(b[0]).toBe(-3); expect(b[3]).toBe(3);
  });
  it('builds solid spheres of the expected volume', () => {
    const v = new Vox();
    v.sph(0, 0, 0, 6, 0xffffff);
    const ideal = (4 / 3) * Math.PI * 6 ** 3;
    expect(Math.abs(v.size - ideal) / ideal).toBeLessThan(0.12);
  });
});

describe('greedy mesher', () => {
  it('meshes a single voxel as 6 quads', () => {
    const v = new Vox();
    v.set(0, 0, 0, 0xff0000);
    const r = meshVox(v);
    expect(r.voxels).toBe(1);
    expect(r.opaque.quads).toBe(6);
    expect(r.opaque.indices.length).toBe(36);
    expect(r.translucent.quads).toBe(0);
  });
  it('merges a uniform cube into 6 faces worth of quads and culls interior faces', () => {
    const v = new Vox();
    v.box(0, 0, 0, 3, 3, 3, 0x3366ff);
    const r = meshVox(v);
    // AO splits faces near edges, but never more than one quad per voxel face and never interior faces
    expect(r.opaque.quads).toBeGreaterThanOrEqual(6);
    expect(r.opaque.quads).toBeLessThanOrEqual(6 * 16);
    const verts = r.opaque.positions.length / 3;
    for (let i = 0; i < verts; i++) {
      const [x, y, z] = [r.opaque.positions[i * 3], r.opaque.positions[i * 3 + 1], r.opaque.positions[i * 3 + 2]];
      const onSurface = [x, y, z].some((c) => c === -0.5 || c === 3.5); // voxels are centred on integer coords
      expect(onSurface).toBe(true);
    }
  });
  it('separates translucent voxels into their own buffer', () => {
    const v = new Vox();
    v.set(0, 0, 0, 0xff0000);
    v.set(5, 0, 0, glass(0x00ffff));
    const r = meshVox(v);
    expect(r.opaque.quads).toBe(6);
    expect(r.translucent.quads).toBe(6);
  });
  it('is deterministic', () => {
    const build = () => {
      const v = new Vox();
      const rnd = mulberry32(7);
      for (let i = 0; i < 40; i++) v.sph(Math.floor(rnd() * 20), Math.floor(rnd() * 20), Math.floor(rnd() * 20), 1 + rnd() * 3, (rnd() * 0xffffff) | 0);
      return meshVox(v);
    };
    const a = build(), b = build();
    expect(Array.from(a.opaque.positions)).toEqual(Array.from(b.opaque.positions));
    expect(Array.from(a.opaque.colors)).toEqual(Array.from(b.opaque.colors));
  });
});
