/**
 * Voxel material packing.
 * A voxel value is a 32-bit number: bits 0-23 sRGB colour, bits 24-26 material kind, bit 28 "present".
 * A plain hex colour (< 2^24) is accepted anywhere and means MATTE.
 */
export const enum Kind {
  MATTE = 0, // painted figurine plastic
  METAL = 1, // metallic, reflective (armour, tools)
  GLOW = 2, // emissive (bloom)
  HOT = 3, // strongly emissive (magma, stars, neon cores)
  GLASS = 4, // translucent (ice, jelly)
  GLASSGLOW = 5, // translucent + emissive (bioluminescence, stained glass)
  GLOSS = 6, // shiny lacquer, non-metal (candy, bowling ball, eyes)
}

export const PRESENT = 1 << 28;
export type Mat = number;

export function mat(color: number, kind: Kind = Kind.MATTE): Mat {
  return ((color & 0xffffff) | ((kind & 7) << 24) | PRESENT) >>> 0;
}
export const glow = (c: number) => mat(c, Kind.GLOW);
export const hot = (c: number) => mat(c, Kind.HOT);
export const metal = (c: number) => mat(c, Kind.METAL);
export const glass = (c: number) => mat(c, Kind.GLASS);
export const glassGlow = (c: number) => mat(c, Kind.GLASSGLOW);
export const gloss = (c: number) => mat(c, Kind.GLOSS);

/** Normalise any colour/mat into a packed Mat. */
export function norm(v: number): Mat {
  return v >= PRESENT ? v >>> 0 : mat(v, Kind.MATTE);
}
export const colorOf = (m: Mat) => m & 0xffffff;
export const kindOf = (m: Mat) => ((m >>> 24) & 7) as Kind;
export const isTranslucent = (k: Kind) => k === Kind.GLASS || k === Kind.GLASSGLOW;

/** Per-kind shading parameters: [emissive, metalness, roughness]. */
export const KIND_PARAMS: Record<number, [number, number, number]> = {
  [Kind.MATTE]: [0, 0, 0.62],
  [Kind.METAL]: [0, 0.85, 0.32],
  [Kind.GLOW]: [1.15, 0, 0.5],
  [Kind.HOT]: [2.3, 0, 0.5],
  [Kind.GLASS]: [0.05, 0.1, 0.12],
  [Kind.GLASSGLOW]: [1.0, 0, 0.2],
  [Kind.GLOSS]: [0, 0.05, 0.18],
};

// ---------- colour helpers (sRGB hex) ----------
export function rgb(c: number): [number, number, number] {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}
export function hex(r: number, g: number, b: number): number {
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (cl(r) << 16) | (cl(g) << 8) | cl(b);
}
/** Multiply brightness (f<1 darkens, f>1 lightens towards white). */
export function shade(c: number, f: number): number {
  const [r, g, b] = rgb(c);
  if (f <= 1) return hex(r * f, g * f, b * f);
  const t = Math.min(1, f - 1);
  return hex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t);
}
export function mix(a: number, b: number, t: number): number {
  const A = rgb(a), B = rgb(b);
  return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
/** Keep the material kind of `m` but swap the colour through `fn`. */
export function mapColor(m: Mat, fn: (c: number) => number): Mat {
  return mat(fn(colorOf(m)), kindOf(m));
}

export function rgbToHsl(c: number): [number, number, number] {
  let [r, g, b] = rgb(c);
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslToHex(h: number, s: number, l: number): number {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/** sRGB 0-255 channel to linear 0-1. */
export function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
