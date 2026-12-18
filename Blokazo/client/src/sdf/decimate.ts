// Quadric-error mesh decimation (Garland–Heckbert) with half-edge collapses: surviving vertices keep
// their exact SDF position, normal, zone and skin attributes, so nothing needs re-interpolation.
// Collapses that flip faces are rejected; zone borders and skinning seams are penalised.
import type { MeshData } from './mesher.ts';

class Heap {
  cost: number[] = []; a: number[] = []; b: number[] = []; sa: number[] = []; sb: number[] = [];
  get size() { return this.cost.length; }
  push(c: number, a: number, b: number, sa: number, sb: number) {
    const H = this; let i = H.cost.length;
    H.cost.push(c); H.a.push(a); H.b.push(b); H.sa.push(sa); H.sb.push(sb);
    while (i > 0) { const p = (i - 1) >> 1; if (H.cost[p] <= H.cost[i]) break; this.swap(i, p); i = p; }
  }
  private swap(i: number, j: number) {
    for (const arr of [this.cost, this.a, this.b, this.sa, this.sb]) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  }
  pop(out: number[]) {
    const H = this; const n = H.cost.length - 1;
    out[0] = H.cost[0]; out[1] = H.a[0]; out[2] = H.b[0]; out[3] = H.sa[0]; out[4] = H.sb[0];
    this.swap(0, n);
    H.cost.pop(); H.a.pop(); H.b.pop(); H.sa.pop(); H.sb.pop();
    let i = 0; const m = H.cost.length;
    for (;;) {
      const l = 2 * i + 1, r = l + 1; let s = i;
      if (l < m && H.cost[l] < H.cost[s]) s = l;
      if (r < m && H.cost[r] < H.cost[s]) s = r;
      if (s === i) break; this.swap(i, s); i = s;
    }
  }
}

export function decimate(m: MeshData, targetTris: number): MeshData {
  const P = m.positions, nv = P.length / 3;
  const T = Int32Array.from(m.indices); const nt = T.length / 3;
  if (nt <= targetTris) return m;
  const Q = new Float64Array(nv * 10);
  const vf: number[][] = Array.from({ length: nv }, () => []);
  const alive = new Uint8Array(nt).fill(1);
  const stamp = new Int32Array(nv);
  const dead = new Uint8Array(nv);
  const fn = (t: number, out: number[]) => {
    const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
  };
  const n3 = [0, 0, 0];
  for (let t = 0; t < nt; t++) {
    for (let k = 0; k < 3; k++) vf[T[t * 3 + k]].push(t);
    fn(t, n3);
    const l = Math.hypot(n3[0], n3[1], n3[2]); if (l < 1e-14) continue;
    const a = n3[0] / l, b = n3[1] / l, c = n3[2] / l, i0 = T[t * 3] * 3;
    const d = -(a * P[i0] + b * P[i0 + 1] + c * P[i0 + 2]);
    const w = l * 0.5;
    const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let k = 0; k < 3; k++) { const o = T[t * 3 + k] * 10; for (let j = 0; j < 10; j++) Q[o + j] += q[j] * w; }
  }
  // attribute keys: zone border vertices and dominant bone
  const S = m.surf, border = new Uint8Array(nv), bone = new Int32Array(nv);
  for (let i = 0; i < nv; i++) {
    const t = S[i * 4 + 2];
    border[i] = S[i * 4] !== S[i * 4 + 1] && t > 0.02 && t < 0.98 ? 1 : 0;
    bone[i] = m.skinIndex[i * 4];
  }
  const qerr = (o: number, o2: number, x: number, y: number, z: number) => {
    const q = (j: number) => Q[o + j] + Q[o2 + j];
    return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
  };
  const cost = (a: number, b: number) => { // collapse a → b
    let c = Math.max(0, qerr(a * 10, b * 10, P[b * 3], P[b * 3 + 1], P[b * 3 + 2]));
    const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
    const l2 = dx * dx + dy * dy + dz * dz;
    if (border[a] && !border[b]) c += l2 * 0.05 + 1e-7;
    if (border[a] && border[b]) c += l2 * 0.004;
    if (bone[a] !== bone[b]) c += l2 * 0.002;
    return c + l2 * 1e-4; // mild preference for short edges keeps triangles regular
  };
  const heap = new Heap();
  const pushEdge = (a: number, b: number) => {
    const c1 = cost(a, b), c2 = cost(b, a);
    if (c1 <= c2) heap.push(c1, a, b, stamp[a], stamp[b]); else heap.push(c2, b, a, stamp[b], stamp[a]);
  };
  const seenE = new Set<number>();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    let a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3];
    if (a > b) { const x = a; a = b; b = x; }
    const key = a * nv + b;
    if (!seenE.has(key)) { seenE.add(key); pushEdge(a, b); }
  }
  let faces = nt;
  const top = [0, 0, 0, 0, 0];
  const nOld = [0, 0, 0], nNew = [0, 0, 0];
  while (faces > targetTris && heap.size) {
    heap.pop(top);
    const a = top[1], b = top[2];
    if (dead[a] || dead[b] || stamp[a] !== top[3] || stamp[b] !== top[4]) continue;
    // validate: no face flips; and the link condition (shared neighbours ≤ 2)
    let ok = true;
    for (const f of vf[a]) {
      if (!alive[f]) continue;
      const i0 = T[f * 3], i1 = T[f * 3 + 1], i2 = T[f * 3 + 2];
      if (i0 === b || i1 === b || i2 === b) continue;
      fn(f, nOld);
      for (let k = 0; k < 3; k++) if (T[f * 3 + k] === a) T[f * 3 + k] = b;
      fn(f, nNew);
      T[f * 3] = i0; T[f * 3 + 1] = i1; T[f * 3 + 2] = i2;
      const lo = Math.hypot(nOld[0], nOld[1], nOld[2]), ln = Math.hypot(nNew[0], nNew[1], nNew[2]);
      if (ln < 1e-14 || (nOld[0] * nNew[0] + nOld[1] * nNew[1] + nOld[2] * nNew[2]) / (lo * ln + 1e-20) < 0.25) { ok = false; break; }
    }
    if (ok) {
      // link condition
      const na = new Set<number>(), nb = new Set<number>();
      for (const f of vf[a]) if (alive[f]) for (let k = 0; k < 3; k++) na.add(T[f * 3 + k]);
      for (const f of vf[b]) if (alive[f]) for (let k = 0; k < 3; k++) nb.add(T[f * 3 + k]);
      let shared = 0; for (const x of na) if (x !== a && x !== b && nb.has(x)) shared++;
      if (shared > 2) ok = false;
    }
    if (!ok) continue;
    // collapse
    for (const f of vf[a]) {
      if (!alive[f]) continue;
      const has = T[f * 3] === b || T[f * 3 + 1] === b || T[f * 3 + 2] === b;
      if (has) { alive[f] = 0; faces--; continue; }
      for (let k = 0; k < 3; k++) if (T[f * 3 + k] === a) T[f * 3 + k] = b;
      vf[b].push(f);
    }
    dead[a] = 1; vf[a] = [];
    for (let j = 0; j < 10; j++) Q[b * 10 + j] += Q[a * 10 + j];
    vf[b] = vf[b].filter((f) => alive[f]);
    stamp[b]++;
    const nbs = new Set<number>();
    for (const f of vf[b]) for (let k = 0; k < 3; k++) { const x = T[f * 3 + k]; if (x !== b) nbs.add(x); }
    for (const x of nbs) pushEdge(b, x);
  }
  // compact
  const remap = new Int32Array(nv).fill(-1);
  let cnt = 0;
  const idx: number[] = [];
  for (let t = 0; t < nt; t++) {
    if (!alive[t]) continue;
    for (let k = 0; k < 3; k++) { const x = T[t * 3 + k]; if (remap[x] < 0) remap[x] = cnt++; idx.push(remap[x]); }
  }
  const pick = <A extends Float32Array | Uint16Array>(src: A, w: number, Ctor: new (n: number) => A): A => {
    const out = new Ctor(cnt * w);
    for (let i = 0; i < nv; i++) if (remap[i] >= 0) for (let j = 0; j < w; j++) out[remap[i] * w + j] = src[i * w + j];
    return out;
  };
  return {
    positions: pick(m.positions, 3, Float32Array), normals: pick(m.normals, 3, Float32Array), surf: pick(m.surf, 4, Float32Array),
    edge: pick(m.edge, 1, Float32Array), skinIndex: pick(m.skinIndex, 4, Uint16Array), skinWeight: pick(m.skinWeight, 4, Float32Array),
    indices: new Uint32Array(idx),
  };
}

/**
 * Make every triangle carry one consistent zone pair (the shader reads the pair as a flat varying):
 * each triangle picks the two zones with most weight among its vertices; vertices shared by
 * triangles with different pairs are duplicated and their blend factor re-expressed per pair.
 */
export function zonePairs(m: MeshData): MeshData {
  const nv0 = m.positions.length / 3, T = m.indices, S = m.surf;
  const out: number[] = []; // source vertex per output vertex
  const pairOut: number[] = []; // [lo, hi, t] per output vertex
  const map = new Map<number, number>(); // (src * 4096 + lo * 64 + hi) → out index
  const idx = new Uint32Array(T.length);
  const w = new Map<number, number>();
  const zw = (v: number, z: number) => { const lo = S[v * 4], hi = S[v * 4 + 1], t = S[v * 4 + 2]; return (lo === z ? 1 - t : 0) + (hi === z ? t : 0); };
  for (let f = 0; f < T.length; f += 3) {
    w.clear();
    for (let k = 0; k < 3; k++) {
      const v = T[f + k], lo = S[v * 4], hi = S[v * 4 + 1], t = S[v * 4 + 2];
      w.set(lo, (w.get(lo) ?? 0) + 1 - t + 1e-3);
      if (hi !== lo) w.set(hi, (w.get(hi) ?? 0) + t + 1e-3);
    }
    const ranked = [...w.entries()].sort((a, b) => b[1] - a[1]);
    let A = ranked[0][0], B = ranked[1]?.[0] ?? A;
    if (A > B) { const x = A; A = B; B = x; }
    for (let k = 0; k < 3; k++) {
      const v = T[f + k];
      const key = v * 4096 + A * 64 + B;
      let o = map.get(key);
      if (o === undefined) {
        o = out.length; map.set(key, o); out.push(v);
        const wa = zw(v, A), wb = zw(v, B);
        pairOut.push(A, B, A === B ? 0 : wa + wb > 1e-6 ? wb / (wa + wb) : 0);
      }
      idx[f + k] = o;
    }
  }
  const n = out.length;
  const pick = <A extends Float32Array | Uint16Array>(src: A, c: number, Ctor: new (n: number) => A): A => {
    const r = new Ctor(n * c);
    for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) r[i * c + j] = src[out[i] * c + j];
    return r;
  };
  const surf = pick(m.surf, 4, Float32Array);
  for (let i = 0; i < n; i++) { surf[i * 4] = pairOut[i * 3]; surf[i * 4 + 1] = pairOut[i * 3 + 1]; surf[i * 4 + 2] = pairOut[i * 3 + 2]; }
  void nv0;
  return {
    positions: pick(m.positions, 3, Float32Array), normals: pick(m.normals, 3, Float32Array), surf, edge: pick(m.edge, 1, Float32Array),
    skinIndex: pick(m.skinIndex, 4, Uint16Array), skinWeight: pick(m.skinWeight, 4, Float32Array), indices: idx,
  };
}
