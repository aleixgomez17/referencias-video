import { describe, expect, it } from 'vitest';
import { Sculpt } from '../src/sdf/sculpt.ts';
import { meshSDF } from '../src/sdf/mesher.ts';

const mk = (fn: (s: Sculpt) => void) => { const s = new Sculpt((n) => (n === 'b' ? 1 : 0), (z) => (z === 'z1' ? 1 : 0)); fn(s); return s.prims; };

function windingAgreement(m: ReturnType<typeof meshSDF>) {
  let ok = 0, tot = 0;
  const P = m.positions, N = m.normals, I = m.indices;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const d = nx * (N[a] + N[b] + N[c]) + ny * (N[a + 1] + N[b + 1] + N[c + 1]) + nz * (N[a + 2] + N[b + 2] + N[c + 2]);
    tot++; if (d > 0) ok++;
  }
  return ok / tot;
}

describe('sdf mesher', () => {
  it('meshes a sphere onto its exact surface with outward winding', () => {
    const m = meshSDF(mk((s) => s.sph('a', [0, 0, 0], 0.3, 'z0')), { cell: 0.02 });
    expect(m.indices.length).toBeGreaterThan(1000);
    for (let i = 0; i < m.positions.length; i += 3) expect(Math.abs(Math.hypot(m.positions[i], m.positions[i + 1], m.positions[i + 2]) - 0.3)).toBeLessThan(0.002);
    expect(windingAgreement(m)).toBeGreaterThan(0.99);
  });
  it('blends zones and bones between two primitives', () => {
    const m = meshSDF(mk((s) => { s.cap('a', [-0.4, 0, 0], [0, 0, 0], 0.1, 0.1, 'z0'); s.cap('b', [0, 0, 0], [0.4, 0, 0], 0.1, 0.1, 'z1'); }), { cell: 0.015 });
    let left = 0, right = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      const x = m.positions[v * 3];
      const wb = m.skinIndex[v * 4] === 1 ? m.skinWeight[v * 4] : m.skinWeight[v * 4 + 1];
      if (x < -0.3) { left++; expect(m.surf[v * 4 + 2] < 0.5 ? m.surf[v * 4] : m.surf[v * 4 + 1]).toBe(0); expect(wb).toBeLessThan(0.2); }
      if (x > 0.3) { right++; expect(m.surf[v * 4 + 2] < 0.5 ? m.surf[v * 4] : m.surf[v * 4 + 1]).toBe(1); expect(wb).toBeGreaterThan(0.8); }
    }
    expect(left).toBeGreaterThan(10); expect(right).toBeGreaterThan(10);
    expect(windingAgreement(m)).toBeGreaterThan(0.99);
  });
  it('carves with smooth subtraction and rotated boxes', () => {
    const m = meshSDF(mk((s) => { s.box('a', [0, 0, 0], [0.2, 0.2, 0.2], 0.03, 'z0', { rot: [0, 45, 0] }); s.sph('a', [0, 0.2, 0], 0.12, 'z1', { op: 'sub', k: 0.02 }); }), { cell: 0.012 });
    expect(windingAgreement(m)).toBeGreaterThan(0.98);
    let maxY = -1; for (let i = 1; i < m.positions.length; i += 3) maxY = Math.max(maxY, m.positions[i]);
    expect(maxY).toBeLessThan(0.205);
  });
});
