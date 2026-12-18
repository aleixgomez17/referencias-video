// SDF → triangle mesh. Dense distance grid (narrow-band per primitive bounds), surface nets
// vertices projected onto the analytic surface with Newton steps, one relaxation + reprojection
// pass, analytic normals, and per-vertex attributes computed from the SDF itself:
//   surf = (zoneA, zoneB, blend, ao)   edge = convexity (edge wear)   skin = 4 bones + weights.
import { applyOp, compile, type CPrim, type PrimRec } from './sculpt.ts';

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  surf: Float32Array;
  edge: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  indices: Uint32Array;
}

export interface MeshOptions {
  cell: number;
  /** skinning falloff (m); 0 = all vertices to the first primitive's bone (rigid parts) */
  skinSigma?: number;
  relax?: boolean;
}

class Field {
  prims: CPrim[];
  buckets = new Map<number, number[]>();
  bs = 0.08;
  constructor(recs: PrimRec[]) {
    this.prims = recs.map(compile);
    const bs = this.bs;
    const global: number[] = [];
    this.prims.forEach((p, i) => {
      if (p.bb[0] < -1e8) { global.push(i); return; }
      const x0 = Math.floor(p.bb[0] / bs), y0 = Math.floor(p.bb[1] / bs), z0 = Math.floor(p.bb[2] / bs);
      const x1 = Math.floor(p.bb[3] / bs), y1 = Math.floor(p.bb[4] / bs), z1 = Math.floor(p.bb[5] / bs);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const key = this.key(x, y, z);
        let b = this.buckets.get(key);
        if (!b) { b = []; this.buckets.set(key, b); }
        b.push(i);
      }
    });
    if (global.length) for (const [k, b] of this.buckets) { this.buckets.set(k, [...b, ...global].sort((a, c) => a - c)); }
  }
  key(x: number, y: number, z: number) { return ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512); }
  near(x: number, y: number, z: number) { return this.buckets.get(this.key(Math.floor(x / this.bs), Math.floor(y / this.bs), Math.floor(z / this.bs))) ?? EMPTY; }
  at(x: number, y: number, z: number) {
    const list = this.near(x, y, z);
    let acc = 1e3;
    for (let i = 0; i < list.length; i++) {
      const p = this.prims[list[i]];
      if (p.op === 3) continue;
      const bb = p.bb;
      if (p.op !== 2 && (x < bb[0] || y < bb[1] || z < bb[2] || x > bb[3] || y > bb[4] || z > bb[5])) continue;
      acc = applyOp(acc, p, p.d(x, y, z));
    }
    return acc;
  }
  grad(x: number, y: number, z: number, out: number[]) {
    const e = 0.0007;
    const a = this.at(x + e, y - e, z - e), b = this.at(x - e, y - e, z + e), c = this.at(x - e, y + e, z - e), d = this.at(x + e, y + e, z + e);
    out[0] = a - b - c + d; out[1] = -a - b + c + d; out[2] = -a + b - c + d;
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l; out[1] /= l; out[2] /= l;
  }
}
const EMPTY: number[] = [];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function meshSDF(recs: PrimRec[], opt: MeshOptions): MeshData {
  const F = new Field(recs);
  const h = opt.cell;
  // bounds from additive prims
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of F.prims) if (p.op === 0) for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bb[i]); bb[i + 3] = Math.max(bb[i + 3], p.bb[i + 3]); }
  const ox = bb[0] - 2 * h, oy = bb[1] - 2 * h, oz = bb[2] - 2 * h;
  const nx = Math.ceil((bb[3] - bb[0]) / h) + 5, ny = Math.ceil((bb[4] - bb[1]) / h) + 5, nz = Math.ceil((bb[5] - bb[2]) / h) + 5;
  const sxy = nx * ny;
  const grid = new Float32Array(nx * ny * nz).fill(1e3);
  // narrow band: apply each primitive inside its bounds, in order
  for (const p of F.prims) {
    if (p.op === 3) continue;
    const full = p.op === 2;
    const i0 = full ? 0 : Math.max(0, Math.floor((p.bb[0] - ox) / h)), i1 = full ? nx - 1 : Math.min(nx - 1, Math.ceil((p.bb[3] - ox) / h));
    const j0 = full ? 0 : Math.max(0, Math.floor((p.bb[1] - oy) / h)), j1 = full ? ny - 1 : Math.min(ny - 1, Math.ceil((p.bb[4] - oy) / h));
    const k0 = full ? 0 : Math.max(0, Math.floor((p.bb[2] - oz) / h)), k1 = full ? nz - 1 : Math.min(nz - 1, Math.ceil((p.bb[5] - oz) / h));
    for (let k = k0; k <= k1; k++) {
      const z = oz + k * h;
      for (let j = j0; j <= j1; j++) {
        const y = oy + j * h;
        let idx = i0 + j * nx + k * sxy;
        for (let i = i0; i <= i1; i++, idx++) {
          grid[idx] = applyOp(grid[idx], p, p.d(ox + i * h, y, z));
        }
      }
    }
  }
  // ---- surface nets vertices
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const corner = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1];
  const cofs = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const base = i + j * nx + k * sxy;
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = grid[base + corner[c]]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      px += cofs[a][0] + (cofs[b][0] - cofs[a][0]) * t;
      py += cofs[a][1] + (cofs[b][1] - cofs[a][1]) * t;
      pz += cofs[a][2] + (cofs[b][2] - cofs[a][2]) * t;
      n++;
    }
    cellVert[base] = pos.length / 3;
    pos.push(ox + (i + px / n) * h, oy + (j + py / n) * h, oz + (k + pz / n) * h);
  }
  // ---- quads
  const tris: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) { const t = b; b = d; d = t; }
    // split along the shorter diagonal
    const dac = dist2(pos, a, c), dbd = dist2(pos, b, d);
    if (dac <= dbd) tris.push(a, b, c, a, c, d); else tris.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const base = i + j * nx + k * sxy;
    const in0 = grid[base] < 0;
    // edge along x: (i,j,k)-(i+1,j,k); cells sharing it: (i, j-1..j, k-1..k)
    if (in0 !== grid[base + 1] < 0) quad(cellVert[base - nx - sxy], cellVert[base - sxy], cellVert[base], cellVert[base - nx], !in0);
    if (in0 !== grid[base + nx] < 0) quad(cellVert[base - 1 - sxy], cellVert[base - 1], cellVert[base], cellVert[base - sxy], !in0);
    if (in0 !== grid[base + sxy] < 0) quad(cellVert[base - 1 - nx], cellVert[base - nx], cellVert[base], cellVert[base - 1], !in0);
  }
  const nv = pos.length / 3;
  const P = new Float32Array(pos);
  // ---- project onto analytic surface, relax, reproject
  const g = [0, 0, 0];
  const project = (iters: number) => {
    for (let vi = 0; vi < nv; vi++) {
      let x = P[vi * 3], y = P[vi * 3 + 1], z = P[vi * 3 + 2];
      for (let it = 0; it < iters; it++) {
        const d = F.at(x, y, z);
        if (Math.abs(d) < 1e-5) break;
        F.grad(x, y, z, g);
        const s = Math.max(-h, Math.min(h, d));
        x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
      }
      P[vi * 3] = x; P[vi * 3 + 1] = y; P[vi * 3 + 2] = z;
    }
  };
  project(3);
  const adj = adjacency(nv, tris);
  if (opt.relax !== false) {
    const Q = new Float32Array(P);
    for (let vi = 0; vi < nv; vi++) {
      const nb = adj[vi]; if (!nb.length) continue;
      let ax = 0, ay = 0, az = 0;
      for (const o of nb) { ax += Q[o * 3]; ay += Q[o * 3 + 1]; az += Q[o * 3 + 2]; }
      P[vi * 3] = Q[vi * 3] * 0.5 + (ax / nb.length) * 0.5;
      P[vi * 3 + 1] = Q[vi * 3 + 1] * 0.5 + (ay / nb.length) * 0.5;
      P[vi * 3 + 2] = Q[vi * 3 + 2] * 0.5 + (az / nb.length) * 0.5;
    }
    project(3);
  }
  // ---- attributes
  const N = new Float32Array(nv * 3), surf = new Float32Array(nv * 4), edge = new Float32Array(nv);
  const skinI = new Uint16Array(nv * 4), skinW = new Float32Array(nv * 4);
  const sigma = opt.skinSigma ?? 0.03;
  const boneW = new Map<number, number>();
  const zoneD = new Map<number, number>();
  const dist: number[] = [];
  const kb = h * 1.3;
  const zLo = new Int32Array(nv), zHi = new Int32Array(nv), tHi = new Float32Array(nv);
  const AO_D = [0.012, 0.03, 0.06, 0.11], AO_W = [0.9, 0.55, 0.32, 0.18];
  for (let vi = 0; vi < nv; vi++) {
    const x = P[vi * 3], y = P[vi * 3 + 1], z = P[vi * 3 + 2];
    F.grad(x, y, z, g);
    const gx = g[0], gy = g[1], gz = g[2];
    N[vi * 3] = gx; N[vi * 3 + 1] = gy; N[vi * 3 + 2] = gz;
    // ambient occlusion from the distance field
    let occ = 0;
    for (let s = 0; s < 4; s++) { const dd = AO_D[s]; occ += Math.max(0, dd - F.at(x + gx * dd, y + gy * dd, z + gz * dd)) / dd * AO_W[s]; }
    const ao = Math.max(0.08, Math.min(1, 1 - occ * 0.55));
    // convexity (edge wear): from inside, how close the other faces are
    const de = 0.014;
    const conv = Math.max(0, Math.min(1, (de - Math.abs(F.at(x - gx * de, y - gy * de, z - gz * de))) / de * 1.6));
    edge[vi] = conv;
    // zones and bones from the primitives near this vertex
    const list = F.near(x, y, z);
    zoneD.clear();
    boneW.clear();
    let dmin = 1e9;
    dist.length = 0;
    for (let li = 0; li < list.length; li++) {
      const p = F.prims[list[li]];
      const d = p.d(x, y, z);
      dist.push(d);
      if (p.op === 0 && d < dmin) dmin = d;
    }
    let paintZone = -1, paintW = 0;
    for (let li = 0; li < list.length; li++) {
      const p = F.prims[list[li]];
      const d = dist[li];
      if (p.op === 3) { const w = clamp01(0.5 - d / (2 * kb)); if (w > 0) { paintZone = p.zone; paintW = w; } continue; }
      if (p.op === 2) continue;
      const sc = Math.abs(d);
      if (sc < (zoneD.get(p.zone) ?? 1e9)) zoneD.set(p.zone, sc);
      if (p.op === 0 && sigma > 0) {
        const w = Math.exp(-Math.max(0, d - dmin) / sigma);
        boneW.set(p.bone, (boneW.get(p.bone) ?? 0) + w);
      }
    }
    let z1 = 0, z2 = -1, a1 = 1e9, a2 = 1e9;
    for (const [zn, dd] of zoneD) { if (dd < a1) { z2 = z1; a2 = a1; z1 = zn; a1 = dd; } else if (dd < a2) { z2 = zn; a2 = dd; } }
    let other = -1, wOther = 0;
    if (paintZone >= 0 && paintZone !== z1) { other = paintZone; wOther = paintW; }
    else if (z2 >= 0) { wOther = clamp01(0.5 + (a1 - a2) / (2 * kb)); if (wOther > 0) other = z2; }
    if (other < 0) { zLo[vi] = z1; zHi[vi] = z1; tHi[vi] = 0; }
    else if (other > z1) { zLo[vi] = z1; zHi[vi] = other; tHi[vi] = wOther; }
    else { zLo[vi] = other; zHi[vi] = z1; tHi[vi] = 1 - wOther; }
    surf[vi * 4 + 3] = ao;
    // top-4 bones
    if (sigma > 0 && boneW.size) {
      const arr = [...boneW.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      let tot = 0; for (const [, w] of arr) tot += w;
      for (let s = 0; s < 4; s++) { skinI[vi * 4 + s] = arr[s]?.[0] ?? 0; skinW[vi * 4 + s] = arr[s] ? arr[s][1] / tot : 0; }
    } else { skinI[vi * 4] = F.prims[0]?.bone ?? 0; skinW[vi * 4] = 1; }
  }
  // vertices inside a single zone adopt a neighbouring border pair so the 0.5 contour
  // of the interpolated weight draws a smooth boundary through the triangles
  const fLo = Int32Array.from(zLo), fHi = Int32Array.from(zHi), fT = Float32Array.from(tHi);
  for (let vi = 0; vi < nv; vi++) {
    if (zLo[vi] !== zHi[vi]) continue;
    const z = zLo[vi];
    for (const o of adj[vi]) {
      if (zLo[o] === zHi[o]) continue;
      if (zLo[o] === z) { fLo[vi] = z; fHi[vi] = zHi[o]; fT[vi] = 0; break; }
      if (zHi[o] === z) { fLo[vi] = zLo[o]; fHi[vi] = z; fT[vi] = 1; break; }
    }
  }
  for (let vi = 0; vi < nv; vi++) { surf[vi * 4] = fLo[vi]; surf[vi * 4 + 1] = fHi[vi]; surf[vi * 4 + 2] = fT[vi]; }
  if (sigma > 0) smoothWeights(nv, adj, skinI, skinW, 2);
  return { positions: P, normals: N, surf, edge, skinIndex: skinI, skinWeight: skinW, indices: new Uint32Array(tris) };
}

function dist2(p: number[], a: number, b: number) {
  const dx = p[a * 3] - p[b * 3], dy = p[a * 3 + 1] - p[b * 3 + 1], dz = p[a * 3 + 2] - p[b * 3 + 2];
  return dx * dx + dy * dy + dz * dz;
}

function adjacency(nv: number, tris: number[]) {
  const adj: number[][] = Array.from({ length: nv }, () => []);
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t], b = tris[t + 1], c = tris[t + 2];
    if (!adj[a].includes(b)) adj[a].push(b); if (!adj[a].includes(c)) adj[a].push(c);
    if (!adj[b].includes(a)) adj[b].push(a); if (!adj[b].includes(c)) adj[b].push(c);
    if (!adj[c].includes(a)) adj[c].push(a); if (!adj[c].includes(b)) adj[c].push(b);
  }
  return adj;
}

/** Laplacian smoothing of skin weights over the mesh, keeping the 4 strongest bones. */
function smoothWeights(nv: number, adj: number[][], I: Uint16Array, W: Float32Array, iters: number) {
  for (let it = 0; it < iters; it++) {
    const nextI = new Uint16Array(I.length), nextW = new Float32Array(W.length);
    const acc = new Map<number, number>();
    for (let v = 0; v < nv; v++) {
      acc.clear();
      const add = (o: number, f: number) => { for (let s = 0; s < 4; s++) { const w = W[o * 4 + s]; if (w > 0) acc.set(I[o * 4 + s], (acc.get(I[o * 4 + s]) ?? 0) + w * f); } };
      add(v, 1);
      const nb = adj[v]; const f = nb.length ? 1 / nb.length : 0;
      for (const o of nb) add(o, f);
      const arr = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      let tot = 0; for (const [, w] of arr) tot += w;
      for (let s = 0; s < 4; s++) { nextI[v * 4 + s] = arr[s]?.[0] ?? 0; nextW[v * 4 + s] = arr[s] ? arr[s][1] / tot : 0; }
    }
    I.set(nextI); W.set(nextW);
  }
}
