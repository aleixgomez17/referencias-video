import { Vox, unkey } from './builder.ts';
import { KIND_PARAMS, Kind, PRESENT, colorOf, isTranslucent, kindOf, srgbToLinear } from './material.ts';

/** Geometry buffers for one material group (opaque or translucent). */
export interface MeshBuffers {
  positions: Float32Array; // voxel units
  normals: Float32Array;
  colors: Float32Array; // linear rgb, AO baked in
  mats: Float32Array; // [emissive, metalness, roughness]
  indices: Uint32Array;
  quads: number;
}
export interface MeshResult { opaque: MeshBuffers; translucent: MeshBuffers; voxels: number }

const AO_CURVE = [0.48, 0.66, 0.84, 1.0];

class Acc {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; i: number[] = []; quads = 0;
  build(): MeshBuffers {
    return {
      positions: new Float32Array(this.p), normals: new Float32Array(this.n), colors: new Float32Array(this.c),
      mats: new Float32Array(this.m), indices: new Uint32Array(this.i), quads: this.quads,
    };
  }
}

/**
 * Greedy mesher with per-vertex ambient occlusion and material separation.
 * Faces merge only when material is identical and AO is uniform across the quad,
 * so flat painted areas collapse into large quads while AO gradients stay correct.
 */
export function meshVox(vox: Vox): MeshResult {
  const opaque = new Acc(), trans = new Acc();
  if (vox.size === 0) return { opaque: opaque.build(), translucent: trans.build(), voxels: 0 };
  const [bx0, by0, bz0, bx1, by1, bz1] = vox.bounds();
  const ox = bx0 - 1, oy = by0 - 1, oz = bz0 - 1;
  const D = [bx1 - bx0 + 3, by1 - by0 + 3, bz1 - bz0 + 3];
  const vol = new Uint32Array(D[0] * D[1] * D[2]);
  const idx = (x: number, y: number, z: number) => x + D[0] * (y + D[1] * z);
  for (const [k, m] of vox.map) {
    const [x, y, z] = unkey(k);
    vol[idx(x - ox, y - oy, z - oz)] = m;
  }
  const at = (c: number[]) => {
    if (c[0] < 0 || c[1] < 0 || c[2] < 0 || c[0] >= D[0] || c[1] >= D[1] || c[2] >= D[2]) return 0;
    return vol[idx(c[0], c[1], c[2])];
  };
  const solid = (m: number) => m !== 0 && !isTranslucent(kindOf(m));

  const pos = [0, 0, 0], nb = [0, 0, 0], q = [0, 0, 0];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const W = D[u], H = D[v];
    const matMask = new Uint32Array(W * H);
    const aoMask = new Uint8Array(W * H);
    for (const s of [1, -1]) {
      for (let i = 0; i < D[a]; i++) {
        // build mask
        matMask.fill(0);
        for (let jv = 0; jv < H; jv++) for (let ju = 0; ju < W; ju++) {
          pos[a] = i; pos[u] = ju; pos[v] = jv;
          const m = at(pos);
          if (!m) continue;
          nb[0] = pos[0]; nb[1] = pos[1]; nb[2] = pos[2]; nb[a] += s;
          const n = at(nb);
          const translucent = isTranslucent(kindOf(m));
          const visible = translucent ? n === 0 : (n === 0 || isTranslucent(kindOf(n)));
          if (!visible) continue;
          // AO from the layer in front of the face
          let ao = 0;
          for (let c = 0; c < 4; c++) {
            const du = c === 1 || c === 2 ? 1 : -1;
            const dv = c >= 2 ? 1 : -1;
            q[0] = nb[0]; q[1] = nb[1]; q[2] = nb[2];
            q[u] += du; const s1 = solid(at(q)) ? 1 : 0;
            q[u] -= du; q[v] += dv; const s2 = solid(at(q)) ? 1 : 0;
            q[u] += du; const cc = solid(at(q)) ? 1 : 0;
            const val = s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
            ao |= val << (c * 2);
          }
          matMask[ju + jv * W] = m;
          aoMask[ju + jv * W] = ao;
        }
        // greedy merge
        for (let jv = 0; jv < H; jv++) for (let ju = 0; ju < W;) {
          const m = matMask[ju + jv * W];
          if (!m) { ju++; continue; }
          const ao = aoMask[ju + jv * W];
          const uniform = (ao & 3) === ((ao >> 2) & 3) && (ao & 3) === ((ao >> 4) & 3) && (ao & 3) === ((ao >> 6) & 3);
          let w = 1, h = 1;
          if (uniform) {
            while (ju + w < W && matMask[ju + w + jv * W] === m && aoMask[ju + w + jv * W] === ao) w++;
            outer: while (jv + h < H) {
              for (let k = 0; k < w; k++) {
                const id = ju + k + (jv + h) * W;
                if (matMask[id] !== m || aoMask[id] !== ao) break outer;
              }
              h++;
            }
          }
          for (let hh = 0; hh < h; hh++) for (let k = 0; k < w; k++) matMask[ju + k + (jv + hh) * W] = 0;
          emit(translucentOf(m) ? trans : opaque, a, u, v, s, i, ju, jv, w, h, m, ao);
          ju += w;
        }
      }
    }
  }

  function translucentOf(m: number) { return isTranslucent(kindOf(m)); }

  function emit(acc: Acc, a: number, u: number, v: number, s: number, i: number, ju: number, jv: number, w: number, h: number, m: number, ao: number) {
    const base = acc.p.length / 3;
    const col = colorOf(m);
    const r = srgbToLinear((col >> 16) & 255), g = srgbToLinear((col >> 8) & 255), b = srgbToLinear(col & 255);
    const kp = KIND_PARAMS[kindOf(m)];
    const corners: [number, number][] = [[0, 0], [w, 0], [w, h], [0, h]];
    const plane = i + (s > 0 ? 0.5 : -0.5);
    for (let c = 0; c < 4; c++) {
      const p = [0, 0, 0];
      p[a] = plane + oxyz(a);
      p[u] = ju + corners[c][0] - 0.5 + oxyz(u);
      p[v] = jv + corners[c][1] - 0.5 + oxyz(v);
      acc.p.push(p[0], p[1], p[2]);
      const nn = [0, 0, 0]; nn[a] = s;
      acc.n.push(nn[0], nn[1], nn[2]);
      const aoc = AO_CURVE[(ao >> (c * 2)) & 3];
      acc.c.push(r * aoc, g * aoc, b * aoc);
      acc.m.push(kp[0], kp[1], kp[2]);
    }
    const a0 = ao & 3, a1 = (ao >> 2) & 3, a2 = (ao >> 4) & 3, a3 = (ao >> 6) & 3;
    const flip = a0 + a2 < a1 + a3;
    let tris = flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
    if (s < 0) tris = [tris[0], tris[2], tris[1], tris[3], tris[5], tris[4]];
    for (const t of tris) acc.i.push(base + t);
    acc.quads++;
  }
  function oxyz(axis: number) { return axis === 0 ? ox : axis === 1 ? oy : oz; }

  return { opaque: opaque.build(), translucent: trans.build(), voxels: vox.size };
}

export { PRESENT, Kind };
