// SDF sculpting: a recorded list of primitives combined in order with smooth CSG.
// The recording is plain data (built inside a worker) and compiled to fast closures.

export type V3 = [number, number, number];
export type Op = 'add' | 'sub' | 'int' | 'paint';

export interface PrimOpts {
  /** smooth blend radius (m) */
  k?: number;
  op?: Op;
  /** euler rotation in degrees (XYZ) applied around the primitive centre */
  rot?: V3;
}

export interface PieceDef {
  name: string; cell: number; rigidBone?: number; transparent?: boolean; outline?: boolean;
  /** rigid piece authored in the bone's local space (origin = bone), attached with this euler rotation (deg) */
  local?: boolean; attachRot?: V3;
  /** triangle budget after decimation */
  budget?: number;
}

export interface PrimRec {
  piece: string;
  t: 'sph' | 'cap' | 'ell' | 'box' | 'tor' | 'cyl' | 'plane' | 'wedge';
  op: Op;
  k: number;
  bone: number;
  zone: number;
  c: V3;
  b?: V3;
  r0: number;
  r1: number;
  size?: V3;
  rot?: V3;
}

/** A compiled primitive: distance function + bounding box (already grown by k). */
export interface CPrim {
  op: 0 | 1 | 2 | 3; // add, sub, int, paint
  k: number;
  bone: number;
  zone: number;
  bb: Float64Array; // minx,miny,minz,maxx,maxy,maxz
  d: (x: number, y: number, z: number) => number;
}

const OPS: Record<Op, 0 | 1 | 2 | 3> = { add: 0, sub: 1, int: 2, paint: 3 };

/** Recording API used by the character art files. Coordinates are model space (m), y up, front = +z, character's left = +x. */
export class Sculpt {
  prims: PrimRec[] = [];
  pieces = new Map<string, PieceDef>();
  private mirror = false;
  private cur = 'body';
  bodyCell = 0.009;
  rigidCell = 0.006;
  constructor(private boneIndex: (name: string) => number, private zoneIndex: (name: string) => number, public defaultK = 0.02) {}

  /** run fn with primitives going to a separately meshed skinned piece (finer cell, e.g. head, hands) */
  piece(name: string, cell: number, fn: () => void, o: { transparent?: boolean } = {}) {
    if (!this.pieces.has(name)) this.pieces.set(name, { name, cell, transparent: o.transparent });
    const prev = this.cur; this.cur = name; fn(); this.cur = prev;
  }
  /** run fn with primitives going to a rigid mesh attached to one bone (weapons, armour plates, jewels) */
  rigid(name: string, bone: string, fn: () => void, o: { cell?: number; transparent?: boolean; local?: boolean; attachRot?: V3; outline?: boolean; budget?: number } = {}) {
    const nm = this.mirror ? flipName(name) : name;
    if (!this.pieces.has(nm)) this.pieces.set(nm, { name: nm, cell: o.cell ?? this.rigidCell, rigidBone: this.boneIndex(this.mirror ? flipName(bone) : bone), transparent: o.transparent, local: o.local, attachRot: o.attachRot, outline: o.outline, budget: o.budget });
    const prev = this.cur; this.cur = nm; fn(); this.cur = prev;
  }
  private push(p: Omit<PrimRec, 'bone' | 'zone' | 'op' | 'k' | 'piece'>, bone: string, zone: string, o: PrimOpts = {}) {
    if (this.cur === 'body' && !this.pieces.has('body')) this.pieces.set('body', { name: 'body', cell: this.bodyCell });
    const rec: PrimRec = { ...p, piece: this.cur, op: o.op ?? 'add', k: o.k ?? this.defaultK, bone: this.boneIndex(this.mirror ? flipName(bone) : bone), zone: this.zoneIndex(zone), rot: o.rot };
    if (this.mirror) {
      rec.c = [-rec.c[0], rec.c[1], rec.c[2]];
      if (rec.b) rec.b = [-rec.b[0], rec.b[1], rec.b[2]];
      if (rec.rot) rec.rot = [rec.rot[0], -rec.rot[1], -rec.rot[2]];
    }
    this.prims.push(rec);
  }
  /** run fn twice: as authored (character's left, +x) and mirrored to the right side (bone names L↔R swapped) */
  sym(fn: () => void) { fn(); this.mirror = !this.mirror; fn(); this.mirror = !this.mirror; }
  /** run fn mirrored only */
  flip(fn: () => void) { this.mirror = !this.mirror; fn(); this.mirror = !this.mirror; }

  sph(bone: string, c: V3, r: number, zone: string, o?: PrimOpts) { this.push({ t: 'sph', c, r0: r, r1: r }, bone, zone, o); }
  /** round cone / capsule from a (radius r0) to b (radius r1) */
  cap(bone: string, a: V3, b: V3, r0: number, r1: number, zone: string, o?: PrimOpts) { this.push({ t: 'cap', c: a, b, r0, r1 }, bone, zone, o); }
  /** ellipsoid with radii */
  ell(bone: string, c: V3, radii: V3, zone: string, o?: PrimOpts) { this.push({ t: 'ell', c, size: radii, r0: 0, r1: 0 }, bone, zone, o); }
  /** rounded box: half extents + corner radius */
  box(bone: string, c: V3, half: V3, round: number, zone: string, o?: PrimOpts) { this.push({ t: 'box', c, size: half, r0: round, r1: 0 }, bone, zone, o); }
  /** torus around local Y axis: ring radius R, tube radius r */
  tor(bone: string, c: V3, R: number, r: number, zone: string, o?: PrimOpts) { this.push({ t: 'tor', c, r0: R, r1: r }, bone, zone, o); }
  /** capped cylinder along local Y: radius, half height, edge rounding */
  cyl(bone: string, c: V3, r: number, halfH: number, round: number, zone: string, o?: PrimOpts) { this.push({ t: 'cyl', c, r0: r, r1: round, size: [r, halfH, round] }, bone, zone, o); }
  /** half-space (inside = behind the plane, against the normal) — use with op 'int' or 'sub' to cut */
  plane(bone: string, point: V3, normal: V3, zone: string, o?: PrimOpts) { this.push({ t: 'plane', c: point, b: normal, r0: 0, r1: 0 }, bone, zone, o); }
  /** blade / wedge: box whose thickness tapers to an edge along +x of local space (half extents, edge thickness ratio) */
  wedge(bone: string, c: V3, half: V3, edge: number, zone: string, o?: PrimOpts) { this.push({ t: 'wedge', c, size: half, r0: edge, r1: 0 }, bone, zone, o); }
}

export function flipName(n: string) {
  const m = /^(.*)([LR])(\d*)$/.exec(n);
  return m ? m[1] + (m[2] === 'L' ? 'R' : 'L') + m[3] : n;
}

// ---------------------------------------------------------------- compile
function rotInv(rot?: V3): number[] | null {
  if (!rot || (rot[0] === 0 && rot[1] === 0 && rot[2] === 0)) return null;
  const [ax, ay, az] = rot.map((d) => (d * Math.PI) / 180);
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  // R = Rx * Ry * Rz (three.js 'XYZ'); inverse = transpose
  const m = [
    cy * cz, -cy * sz, sy,
    cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy,
    sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy,
  ];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

export function compile(p: PrimRec): CPrim {
  const [cx, cy, cz] = p.c;
  const R = rotInv(p.rot);
  const loc = R
    ? (f: (x: number, y: number, z: number) => number) => (x: number, y: number, z: number) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      return f(R[0] * dx + R[1] * dy + R[2] * dz, R[3] * dx + R[4] * dy + R[5] * dz, R[6] * dx + R[7] * dy + R[8] * dz);
    }
    : (f: (x: number, y: number, z: number) => number) => (x: number, y: number, z: number) => f(x - cx, y - cy, z - cz);
  let d: (x: number, y: number, z: number) => number;
  let ext: V3; // local half extent (before rotation) for bb
  switch (p.t) {
    case 'sph': { const r = p.r0; d = (x, y, z) => len3(x - cx, y - cy, z - cz) - r; ext = [r, r, r]; break; }
    case 'cap': {
      // round cone (iq), exact
      const [bx, by, bz] = p.b!; const r1 = p.r0, r2 = p.r1;
      const bax = bx - cx, bay = by - cy, baz = bz - cz;
      const l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / Math.max(l2, 1e-9);
      d = (x, y, z) => {
        const pax = x - cx, pay = y - cy, paz = z - cz;
        const yv = pax * bax + pay * bay + paz * baz;
        const z2 = yv - l2;
        const qx = pax * l2 - bax * yv, qy = pay * l2 - bay * yv, qz = paz * l2 - baz * yv;
        const x2 = qx * qx + qy * qy + qz * qz;
        const y2 = yv * yv * l2, zz = z2 * z2 * l2;
        const k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(z2) * a2 * zz > k) return Math.sqrt(x2 + zz) * il2 - r2;
        if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
        return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
      };
      const m = Math.max(r1, r2);
      const bb = new Float64Array([Math.min(cx, bx) - m, Math.min(cy, by) - m, Math.min(cz, bz) - m, Math.max(cx, bx) + m, Math.max(cy, by) + m, Math.max(cz, bz) + m]);
      return finish(p, d, bb);
    }
    case 'ell': {
      const [rx, ry, rz] = p.size!;
      d = loc((x, y, z) => {
        const k0 = len3(x / rx, y / ry, z / rz);
        const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
        return k0 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
      });
      ext = [rx, ry, rz]; break;
    }
    case 'box': {
      const [hx, hy, hz] = p.size!; const r = Math.min(p.r0, hx, hy, hz);
      d = loc((x, y, z) => {
        const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r, qz = Math.abs(z) - hz + r;
        return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
      });
      ext = [hx, hy, hz]; break;
    }
    case 'wedge': {
      // thickness (z) shrinks linearly from full at -x to edge*hz at +x
      const [hx, hy, hz] = p.size!; const e = p.r0;
      d = loc((x, y, z) => {
        const t = Math.min(Math.max((x + hx) / (2 * hx), 0), 1);
        const th = hz * (1 - t * (1 - e));
        const qx = Math.abs(x) - hx, qy = Math.abs(y) - hy, qz = Math.abs(z) - th;
        return (len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0)) * 0.8;
      });
      ext = [hx, hy, hz]; break;
    }
    case 'tor': {
      const R0 = p.r0, r = p.r1;
      d = loc((x, y, z) => { const q = Math.sqrt(x * x + z * z) - R0; return Math.sqrt(q * q + y * y) - r; });
      ext = [R0 + r, r, R0 + r]; break;
    }
    case 'cyl': {
      const r = p.r0, h = p.size![1], rd = Math.min(p.r1, r, h);
      d = loc((x, y, z) => {
        const dx = Math.sqrt(x * x + z * z) - r + rd, dy = Math.abs(y) - h + rd;
        return Math.min(Math.max(dx, dy), 0) + Math.sqrt(Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2) - rd;
      });
      ext = [r, h, r]; break;
    }
    case 'plane': {
      const [nx, ny, nz] = p.b!; const il = 1 / len3(nx, ny, nz);
      const ux = nx * il, uy = ny * il, uz = nz * il;
      d = (x, y, z) => (x - cx) * ux + (y - cy) * uy + (z - cz) * uz;
      return finish(p, d, new Float64Array([-1e9, -1e9, -1e9, 1e9, 1e9, 1e9]));
    }
  }
  // bb of rotated local box
  let bb: Float64Array;
  if (!R) bb = new Float64Array([cx - ext[0], cy - ext[1], cz - ext[2], cx + ext[0], cy + ext[1], cz + ext[2]]);
  else {
    // world extent = |R| * ext (R maps world->local; forward matrix = transpose)
    const ex = Math.abs(R[0]) * ext[0] + Math.abs(R[3]) * ext[1] + Math.abs(R[6]) * ext[2];
    const ey = Math.abs(R[1]) * ext[0] + Math.abs(R[4]) * ext[1] + Math.abs(R[7]) * ext[2];
    const ez = Math.abs(R[2]) * ext[0] + Math.abs(R[5]) * ext[1] + Math.abs(R[8]) * ext[2];
    bb = new Float64Array([cx - ex, cy - ey, cz - ez, cx + ex, cy + ey, cz + ez]);
  }
  return finish(p, d, bb);
}

function finish(p: PrimRec, d: CPrim['d'], bb: Float64Array): CPrim {
  const g = p.k + 0.004;
  for (let i = 0; i < 3; i++) { bb[i] -= g; bb[i + 3] += g; }
  return { op: OPS[p.op], k: p.k, bone: p.bone, zone: p.zone, bb, d };
}

export function smin(a: number, b: number, k: number) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a: number, b: number, k: number) { return -smin(-a, -b, k); }

/** Apply one primitive's op to an accumulated distance value. */
export function applyOp(acc: number, p: CPrim, d: number) {
  switch (p.op) {
    case 0: return smin(acc, d, p.k);
    case 1: return smax(acc, -d, p.k);
    case 2: return smax(acc, d, p.k);
    default: return acc;
  }
}
