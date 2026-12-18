import { fbm, hash3, vnoise } from '../math/noise.ts';
import { Mat, norm, shade, mix, mapColor, colorOf, kindOf, mat } from './material.ts';

/**
 * A Paint decides the material of a voxel from its part-local integer position.
 * Paints are pure functions so models bake identically everywhere.
 * Return value: hex colour (matte) or packed Mat (see material.ts).
 */
export type Paint = (x: number, y: number, z: number) => number;
export type PaintLike = Paint | number;

export const toPaint = (p: PaintLike): Paint => (typeof p === 'number' ? () => p : p);

/** Keep material kind of base, darken/lighten colour. */
const tint = (m: number, f: number) => mapColor(norm(m), (c) => shade(c, f));

export const P = {
  solid: (c: number): Paint => () => c,

  /** Organic 3-tone noise: base with darker/lighter blotches (painted-figurine look). */
  tones(base: number, scale = 3.5, amount = 0.12, seed = 1): Paint {
    return (x, y, z) => {
      const n = fbm(x / scale, y / scale, z / scale, seed);
      if (n < 0.36) return tint(base, 1 - amount);
      if (n > 0.66) return tint(base, 1 + amount * 0.6);
      return base;
    };
  },

  /** Random single-voxel speckles. */
  speckle(base: PaintLike, spot: PaintLike, density = 0.08, seed = 3): Paint {
    const b = toPaint(base), s = toPaint(spot);
    return (x, y, z) => (hash3(x, y, z, seed) < density ? s(x, y, z) : b(x, y, z));
  },

  /** Blotchy spots (mushroom cap, cow-like). */
  spots(base: PaintLike, spot: PaintLike, scale = 3, threshold = 0.72, seed = 5): Paint {
    const b = toPaint(base), s = toPaint(spot);
    return (x, y, z) => (vnoise(x / scale, y / scale, z / scale, seed) > threshold ? s(x, y, z) : b(x, y, z));
  },

  /** Ridged noise veins (magma cracks, marble, circuits). */
  veins(base: PaintLike, vein: PaintLike, scale = 5, width = 0.06, seed = 9): Paint {
    const b = toPaint(base), v = toPaint(vein);
    return (x, y, z) => (Math.abs(fbm(x / scale, y / scale, z / scale, seed) - 0.5) < width ? v(x, y, z) : b(x, y, z));
  },

  /** Quantised gradient along an axis between colours. */
  grad(axis: 'x' | 'y' | 'z', from: number, to: number, colors: number[]): Paint {
    return (x, y, z) => {
      const v = axis === 'x' ? x : axis === 'y' ? y : z;
      const t = Math.max(0, Math.min(0.9999, (v - from) / (to - from)));
      return colors[Math.floor(t * colors.length)];
    };
  },

  stripes(axis: 'x' | 'y' | 'z', period: number, a: PaintLike, b: PaintLike, width = 1, offset = 0): Paint {
    const A = toPaint(a), B = toPaint(b);
    return (x, y, z) => {
      const v = (axis === 'x' ? x : axis === 'y' ? y : z) + offset;
      return ((v % period) + period) % period < width ? B(x, y, z) : A(x, y, z);
    };
  },

  checker(size: number, a: PaintLike, b: PaintLike): Paint {
    const A = toPaint(a), B = toPaint(b);
    return (x, y, z) => ((Math.floor(x / size) + Math.floor(y / size) + Math.floor(z / size)) & 1 ? B(x, y, z) : A(x, y, z));
  },

  /** Offset-row scale pattern: darker outlines on cell borders (reptiles, fish, armour). */
  scales(base: PaintLike, edge: PaintLike, cell = 3, axisA: 'x' | 'z' = 'x'): Paint {
    const B = toPaint(base), E = toPaint(edge);
    return (x, y, z) => {
      const a = axisA === 'x' ? x + z : z + x;
      const row = Math.floor(y / cell);
      const u = (((a + (row & 1) * (cell / 2)) % cell) + cell) % cell;
      const v = ((y % cell) + cell) % cell;
      return u === 0 || v === 0 ? E(x, y, z) : B(x, y, z);
    };
  },

  /** Stitch/seam line along a plane. */
  seam(base: PaintLike, stitch: PaintLike, axis: 'x' | 'y' | 'z', at: number, every = 2): Paint {
    const B = toPaint(base), S = toPaint(stitch);
    return (x, y, z) => {
      const v = axis === 'x' ? x : axis === 'y' ? y : z;
      const along = axis === 'y' ? x + z : y;
      return v === at && ((along % every) + every) % every === 0 ? S(x, y, z) : B(x, y, z);
    };
  },

  /** Radial bands from a centre (target rings, tree rings, speaker cones). */
  rings(cx: number, cy: number, cz: number, period: number, a: PaintLike, b: PaintLike): Paint {
    const A = toPaint(a), B = toPaint(b);
    return (x, y, z) => {
      const d = Math.hypot(x - cx, y - cy, z - cz);
      return Math.floor(d / period) & 1 ? B(x, y, z) : A(x, y, z);
    };
  },

  /** Pick a paint by predicate. */
  when(pred: (x: number, y: number, z: number) => boolean, yes: PaintLike, no: PaintLike): Paint {
    const Y = toPaint(yes), N = toPaint(no);
    return (x, y, z) => (pred(x, y, z) ? Y(x, y, z) : N(x, y, z));
  },

  /** Layered paint: first returns null-ish (-1) to fall through. */
  layers(...ps: ((x: number, y: number, z: number) => number)[]): Paint {
    return (x, y, z) => {
      for (const p of ps) {
        const v = p(x, y, z);
        if (v >= 0) return v;
      }
      return 0xff00ff;
    };
  },

  /** Darken lower part (fake occlusion / dirt) */
  dirtBelow(p: PaintLike, y0: number, f = 0.8): Paint {
    const P0 = toPaint(p);
    return (x, y, z) => (y < y0 ? tint(P0(x, y, z), f) : P0(x, y, z));
  },

  /** Mix colours by noise continuously (quantised into n steps). */
  blend(a: number, b: number, scale = 4, steps = 4, seed = 11): Paint {
    return (x, y, z) => {
      const t = Math.floor(fbm(x / scale, y / scale, z / scale, seed) * steps) / (steps - 1);
      return mix(a, b, Math.min(1, t));
    };
  },
};

export function withKind(p: PaintLike, kindFrom: number): Paint {
  const P0 = toPaint(p);
  return (x, y, z) => mat(colorOf(norm(P0(x, y, z))), kindOf(norm(kindFrom)));
}

export type { Mat };
