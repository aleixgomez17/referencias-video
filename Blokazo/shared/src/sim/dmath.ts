// Deterministic math for the simulation. Only + - * / and sqrt (IEEE-exact in every JS engine):
// Math.sin/cos/atan2 may differ in the last bits between browsers, which would desync rollback.

const PI = 3.141592653589793;
function sinRad(x: number): number {
  // reduce to [-PI, PI]
  x = x - Math.floor((x + PI) / (2 * PI)) * 2 * PI;
  // reflect to [-PI/2, PI/2]
  if (x > PI / 2) x = PI - x;
  else if (x < -PI / 2) x = -PI - x;
  const x2 = x * x;
  return x * (1 - x2 / 6 * (1 - x2 / 20 * (1 - x2 / 42 * (1 - x2 / 72 * (1 - x2 / 110 * (1 - x2 / 156 * (1 - x2 / 210)))))));
}
export const dsin = (deg: number) => sinRad((deg * PI) / 180);
export const dcos = (deg: number) => sinRad(((deg + 90) * PI) / 180);

/** Deterministic atan2 in degrees [0, 360) (polynomial, max error ~0.01°). */
export function datan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x), ay = Math.abs(y);
  const a = Math.min(ax, ay) / Math.max(ax, ay), s = a * a;
  let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
  if (ay > ax) r = 1.57079637 - r;
  if (x < 0) r = PI - r;
  if (y < 0) r = -r;
  const d = (r * 180) / PI;
  return d < 0 ? d + 360 : d;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const approach = (v: number, target: number, step: number) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
export const sign = (v: number) => (v < 0 ? -1 : 1);

/** Mulberry32 step on an explicit state (so the RNG lives inside the snapshot). Returns [value, nextState]. */
export function rngNext(state: number): [number, number] {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}
