import { norm } from './material.ts';
import { Paint, PaintLike, toPaint } from './paint.ts';

export type Mode = 'add' | 'sub' | 'paint' | 'under';
const OFF = 512;
const key = (x: number, y: number, z: number) => (x + OFF) + (y + OFF) * 1024 + (z + OFF) * 1048576;
export const unkey = (k: number): [number, number, number] => {
  const x = (k % 1024) - OFF;
  const y = (Math.floor(k / 1024) % 1024) - OFF;
  const z = Math.floor(k / 1048576) - OFF;
  return [x, y, z];
};

/**
 * Sparse voxel volume with SDF-style shape brushes.
 * Coordinates are integer voxel centres in part-local space (pivot at 0,0,0).
 * Modes: add (overwrite), sub (carve), paint (recolour existing only), under (fill empty only).
 * `sym()` mirrors every brush across x=0 so models stay symmetrical.
 */
export class Vox {
  readonly map = new Map<number, number>();
  private flipping = false;

  get size() { return this.map.size; }
  get(x: number, y: number, z: number) { return this.map.get(key(x, y, z)) ?? 0; }
  has(x: number, y: number, z: number) { return this.map.has(key(x, y, z)); }

  /** Set one voxel (respects sym()). */
  set(x: number, y: number, z: number, p: PaintLike, mode: Mode = 'add') {
    this.fill(x, y, z, x, y, z, () => true, p, mode);
    return this;
  }

  /** Run brushes, then run them again mirrored across x=0 (paint is evaluated in authoring space). */
  sym(fn: () => void) {
    fn();
    if (this.flipping) return;
    this.flipping = true;
    try { fn(); } finally { this.flipping = false; }
  }

  /** Generic fill over a bounding box with an inside() predicate (in unflipped coordinates). */
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
    inside: (x: number, y: number, z: number) => boolean, p: PaintLike, mode: Mode = 'add') {
    const paint = toPaint(p);
    const flip = this.flipping;
    const ax0 = Math.floor(Math.min(x0, x1)), ax1 = Math.ceil(Math.max(x0, x1));
    for (let z = Math.floor(Math.min(z0, z1)); z <= Math.ceil(Math.max(z0, z1)); z++)
      for (let y = Math.floor(Math.min(y0, y1)); y <= Math.ceil(Math.max(y0, y1)); y++)
        for (let x = ax0; x <= ax1; x++) {
          if (!inside(x, y, z)) continue;
          const wx = flip ? -x : x;
          const k = key(wx, y, z);
          if (mode === 'sub') { this.map.delete(k); continue; }
          const exists = this.map.has(k);
          if (mode === 'paint' && !exists) continue;
          if (mode === 'under' && exists) continue;
          // paint is always evaluated in unflipped (authoring) space so patterns mirror too
          this.map.set(k, norm(paint(x, y, z)));
        }
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, p: PaintLike, mode: Mode = 'add') {
    this.fill(x0, y0, z0, x1, y1, z1, () => true, p, mode);
    return this;
  }

  /** Ellipsoid centred at (cx,cy,cz) with radii. */
  ell(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, p: PaintLike, mode: Mode = 'add') {
    this.fill(cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz, (x, y, z) => {
      const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
      return a * a + b * b + c * c <= 1.0;
    }, p, mode);
    return this;
  }

  sph(cx: number, cy: number, cz: number, r: number, p: PaintLike, mode: Mode = 'add') {
    return this.ell(cx, cy, cz, r, r, r, p, mode);
  }

  /** Superellipsoid-ish rounded box: exponent n (2=ellipsoid, 4+=boxier). */
  rbox(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n: number, p: PaintLike, mode: Mode = 'add') {
    this.fill(cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz, (x, y, z) => {
      const a = Math.abs((x - cx) / rx), b = Math.abs((y - cy) / ry), c = Math.abs((z - cz) / rz);
      return Math.pow(a, n) + Math.pow(b, n) + Math.pow(c, n) <= 1.0;
    }, p, mode);
    return this;
  }

  /** Tapered capsule from A (radius r0) to B (radius r1). Great for limbs, horns, tails. */
  tube(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number, p: PaintLike, mode: Mode = 'add') {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len2 = dx * dx + dy * dy + dz * dz || 1;
    const rm = Math.max(r0, r1);
    this.fill(Math.min(ax, bx) - rm, Math.min(ay, by) - rm, Math.min(az, bz) - rm,
      Math.max(ax, bx) + rm, Math.max(ay, by) + rm, Math.max(az, bz) + rm, (x, y, z) => {
        let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2;
        t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t - x, py = ay + dy * t - y, pz = az + dz * t - z;
        const r = r0 + (r1 - r0) * t;
        return px * px + py * py + pz * pz <= r * r;
      }, p, mode);
    return this;
  }

  /** Cylinder along an axis; r can differ per cross axis. */
  cyl(axis: 'x' | 'y' | 'z', cx: number, cy: number, cz: number, r: number, h0: number, h1: number, p: PaintLike, mode: Mode = 'add', r2 = r) {
    if (axis === 'y') this.fill(cx - r, h0, cz - r2, cx + r, h1, cz + r2, (x, _y, z) => ((x - cx) / r) ** 2 + ((z - cz) / r2) ** 2 <= 1, p, mode);
    else if (axis === 'x') this.fill(h0, cy - r, cz - r2, h1, cy + r, cz + r2, (_x, y, z) => ((y - cy) / r) ** 2 + ((z - cz) / r2) ** 2 <= 1, p, mode);
    else this.fill(cx - r, cy - r2, h0, cx + r, cy + r2, h1, (x, y) => ((x - cx) / r) ** 2 + ((y - cy) / r2) ** 2 <= 1, p, mode);
    return this;
  }

  /** Cone/tapered cylinder along +y from y0 (radius r0) to y1 (radius r1). */
  cone(cx: number, cz: number, y0: number, y1: number, r0: number, r1: number, p: PaintLike, mode: Mode = 'add') {
    const rm = Math.max(r0, r1);
    this.fill(cx - rm, Math.min(y0, y1), cz - rm, cx + rm, Math.max(y0, y1), cz + rm, (x, y, z) => {
      const t = (y - y0) / (y1 - y0 || 1);
      const r = r0 + (r1 - r0) * t;
      return (x - cx) ** 2 + (z - cz) ** 2 <= r * r;
    }, p, mode);
    return this;
  }

  /** Torus around an axis (rings, halos, belts). */
  torus(axis: 'x' | 'y' | 'z', cx: number, cy: number, cz: number, R: number, r: number, p: PaintLike, mode: Mode = 'add') {
    const e = R + r;
    this.fill(cx - e, cy - e, cz - e, cx + e, cy + e, cz + e, (x, y, z) => {
      const X = x - cx, Y = y - cy, Z = z - cz;
      let a: number, b: number;
      if (axis === 'y') { a = Math.hypot(X, Z) - R; b = Y; }
      else if (axis === 'x') { a = Math.hypot(Y, Z) - R; b = X; }
      else { a = Math.hypot(X, Y) - R; b = Z; }
      return a * a + b * b <= r * r;
    }, p, mode);
    return this;
  }

  /** Recolour the outer skin of existing voxels inside a region (useful for decals). */
  decal(inside: (x: number, y: number, z: number) => boolean, p: PaintLike, bb: [number, number, number, number, number, number]) {
    this.fill(bb[0], bb[1], bb[2], bb[3], bb[4], bb[5], inside, p, 'paint');
    return this;
  }

  /** Recolour every voxel whose position passes `pred` (no shape limits). */
  repaint(pred: (x: number, y: number, z: number, m: number) => boolean, p: PaintLike) {
    const paint = toPaint(p);
    for (const [k, m] of this.map) {
      const [x, y, z] = unkey(k);
      if (pred(x, y, z, m)) this.map.set(k, norm(paint(x, y, z)));
    }
    return this;
  }

  /** Recolour only surface voxels (with at least one empty neighbour). */
  skin(p: PaintLike, pred: (x: number, y: number, z: number) => boolean = () => true) {
    const paint = toPaint(p);
    const updates: [number, number][] = [];
    for (const [k] of this.map) {
      const [x, y, z] = unkey(k);
      if (!pred(x, y, z)) continue;
      if (!this.has(x + 1, y, z) || !this.has(x - 1, y, z) || !this.has(x, y + 1, z) || !this.has(x, y - 1, z) || !this.has(x, y, z + 1) || !this.has(x, y, z - 1))
        updates.push([k, norm(paint(x, y, z))]);
    }
    for (const [k, v] of updates) this.map.set(k, v);
    return this;
  }

  /** Copy another volume into this one with an offset. */
  stamp(o: Vox, dx: number, dy: number, dz: number) {
    for (const [k, m] of o.map) {
      const [x, y, z] = unkey(k);
      this.map.set(key(x + dx, y + dy, z + dz), m);
    }
    return this;
  }

  /** Map every voxel value (skins / recolours). */
  remap(fn: (m: number, x: number, y: number, z: number) => number) {
    for (const [k, m] of this.map) {
      const [x, y, z] = unkey(k);
      this.map.set(k, norm(fn(m, x, y, z)));
    }
    return this;
  }

  bounds(): [number, number, number, number, number, number] {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const k of this.map.keys()) {
      const [x, y, z] = unkey(k);
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z;
      if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
    }
    return [x0, y0, z0, x1, y1, z1];
  }
}
