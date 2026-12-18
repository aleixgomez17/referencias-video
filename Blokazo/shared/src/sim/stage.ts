// Stage geometry used by the simulation (visuals live in the client). Units: u, y up, main floor at y = 0.
export interface Solid { x0: number; x1: number; top: number; bottom: number; ledgeL: boolean; ledgeR: boolean }
export interface Plat { x0: number; x1: number; y: number; /** moving platforms: amplitude/period/phase */ mx?: number; my?: number; period?: number; phase?: number }
export interface StageGeo {
  id: string;
  name: string;
  solids: Solid[];
  plats: Plat[];
  blast: { l: number; r: number; t: number; b: number };
  spawns: [number, number][];
  /** camera limits */
  cam: { l: number; r: number; t: number; b: number };
  /** physics modifiers */
  gravity?: number;
  slippery?: number;
}

const main = (w: number, depth = 3, ledge = true): Solid => ({ x0: -w / 2, x1: w / 2, top: 0, bottom: -depth, ledgeL: ledge, ledgeR: ledge });
const blast = (w: number, t = 15, b = -9, side = 9) => ({ l: -w / 2 - side, r: w / 2 + side, t, b });
const cam = (w: number) => ({ l: -w / 2 - 5, r: w / 2 + 5, t: 11, b: -6 });
const spawns4 = (w: number): [number, number][] => [[-w * 0.3, 0], [w * 0.3, 0], [-w * 0.12, 0], [w * 0.12, 0]];

export const STAGES: StageGeo[] = [
  { id: 'forja', name: 'Forja del Volcán', solids: [main(17, 4)], plats: [{ x0: -6.2, x1: -2.4, y: 3.1 }, { x0: 2.4, x1: 6.2, y: 3.1 }], blast: blast(17), spawns: spawns4(17), cam: cam(17) },
  { id: 'picos', name: 'Picos de Escarcha', solids: [main(16, 5)], plats: [{ x0: -1.9, x1: 1.9, y: 4.0 }], blast: blast(16), spawns: spawns4(16), cam: cam(16), slippery: 0.5 },
  { id: 'templo', name: 'Templo del Sol', solids: [main(18, 6), { x0: -4.5, x1: 4.5, top: 1.4, bottom: 0, ledgeL: false, ledgeR: false }], plats: [{ x0: -1.8, x1: 1.8, y: 4.6 }], blast: blast(18), spawns: [[-6.5, 0], [6.5, 0], [-2.5, 1.4], [2.5, 1.4]], cam: cam(18) },
  { id: 'catedral', name: 'Catedral de Mercurio', solids: [main(16, 4)], plats: [{ x0: -6, x1: -2.6, y: 3.2, my: 0.8, period: 360, phase: 0 }, { x0: 2.6, x1: 6, y: 3.2, my: 0.8, period: 360, phase: 180 }], blast: blast(16), spawns: spawns4(16), cam: cam(16) },
  { id: 'dojo', name: 'Dojo del Bonsái', solids: [main(17, 3)], plats: [{ x0: -6.4, x1: -2.8, y: 2.8 }, { x0: 2.8, x1: 6.4, y: 2.8 }, { x0: -1.8, x1: 1.8, y: 5.4 }], blast: blast(17), spawns: spawns4(17), cam: cam(17) },
  { id: 'arrecife', name: 'Arrecife Abisal', solids: [main(15, 3)], plats: [{ x0: -5.6, x1: -2.2, y: 2.9 }, { x0: 2.2, x1: 5.6, y: 2.9 }, { x0: -1.6, x1: 1.6, y: 5.2, mx: 2.5, period: 480, phase: 0 }], blast: blast(15), spawns: spawns4(15), cam: cam(15) },
  { id: 'servidor', name: 'Servidor Corrupto', solids: [main(16, 2.5)], plats: [{ x0: -7, x1: -3.6, y: 3.0 }, { x0: 3.6, x1: 7, y: 3.0 }, { x0: -1.7, x1: 1.7, y: 3.0 }], blast: blast(16), spawns: spawns4(16), cam: cam(16) },
  { id: 'carpa', name: 'Gran Carpa', solids: [main(17, 3)], plats: [{ x0: -2.2, x1: 2.2, y: 3.4, mx: 4.5, period: 600, phase: 90 }], blast: blast(17), spawns: spawns4(17), cam: cam(17) },
  { id: 'bosque', name: 'Bosque Champiñón', solids: [main(16, 3)], plats: [{ x0: -6.8, x1: -3.6, y: 2.4 }, { x0: 3.6, x1: 6.8, y: 2.4 }, { x0: -1.6, x1: 1.6, y: 4.6 }], blast: blast(16), spawns: spawns4(16), cam: cam(16) },
  { id: 'estacion', name: 'Estación Orbital Cometa', solids: [main(18, 2)], plats: [{ x0: -6.5, x1: -3.2, y: 3.2 }, { x0: 3.2, x1: 6.5, y: 3.2 }, { x0: -1.7, x1: 1.7, y: 6.0 }], blast: blast(18, 17), spawns: spawns4(18), cam: cam(18), gravity: 0.82 },
];

/** Tournament variant: same footprint as the stage's main solid, flat, no platforms, no events. */
export function tournament(g: StageGeo): StageGeo {
  const w = 16;
  return { ...g, id: g.id + ':torneo', solids: [main(w, 3)], plats: [], blast: blast(w), spawns: spawns4(w), cam: cam(w), gravity: undefined, slippery: undefined };
}
export function stageById(id: string): StageGeo {
  const base = STAGES.find((s) => s.id === id.replace(':torneo', '')) ?? STAGES[0];
  return id.endsWith(':torneo') ? tournament(base) : base;
}

/** Position of platform i at frame f (moving platforms). Pure function of the frame number. */
export function platAt(p: Plat, frame: number): { x0: number; x1: number; y: number; dx: number; dy: number } {
  if (!p.period) return { x0: p.x0, x1: p.x1, y: p.y, dx: 0, dy: 0 };
  const ph = ((frame % p.period) / p.period) * 360 + (p.phase ?? 0);
  const s = tri(ph), s1 = tri(ph + 360 / p.period);
  const ox = (p.mx ?? 0) * s, oy = (p.my ?? 0) * s;
  return { x0: p.x0 + ox, x1: p.x1 + ox, y: p.y + oy, dx: (p.mx ?? 0) * (s1 - s), dy: (p.my ?? 0) * (s1 - s) };
}
/** smooth triangle wave in [-1,1] built from polynomials only (deterministic) */
function tri(deg: number) {
  const t = (((deg % 360) + 360) % 360) / 360; // 0..1
  const u = t < 0.5 ? t * 2 : 2 - t * 2; // 0..1..0
  const s = u * u * (3 - 2 * u); // smoothstep
  return s * 2 - 1;
}
