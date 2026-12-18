import type { MoveDesign, MoveId } from './types.ts';

/** Compact move constructor used by the character data files. */
export function mv(name: string, desc: string, startup: number, active: number, endlag: number, dmg: number, angle: number, bkb: number, kbg: number, extra: Partial<MoveDesign> = {}): MoveDesign {
  return { name, desc, startup, active, endlag, dmg, angle, bkb, kbg, ...extra };
}

/** Shared grab-game template, tuned per weight; names/descs per character. */
export function grabKit(w: 'light' | 'mid' | 'heavy', names: { grab: string; pummel: string; f: string; b: string; u: string; d: string }, descs: Partial<Record<'f' | 'b' | 'u' | 'd', string>> = {}): Pick<Record<MoveId, MoveDesign>, 'grab' | 'pummel' | 'fthrow' | 'bthrow' | 'uthrow' | 'dthrow'> {
  const g = w === 'light' ? 6 : w === 'mid' ? 7 : 8;
  const k = w === 'heavy' ? 1.12 : w === 'light' ? 0.9 : 1;
  return {
    grab: mv(names.grab, 'Agarre estándar.', g, 2, 30, 0, 0, 0, 0, { tags: ['grab'] }),
    pummel: mv(names.pummel, 'Golpe rápido al agarrado.', 1, 1, 6, 1.3 * k, 361, 30, 0),
    fthrow: mv(names.f, descs.f ?? 'Lanzamiento hacia delante.', 12, 1, 18, 8 * k, 45, 55, 70),
    bthrow: mv(names.b, descs.b ?? 'Lanzamiento hacia atrás, el que más mata.', 14, 1, 20, 10 * k, 135, 60, 78),
    uthrow: mv(names.u, descs.u ?? 'Lanzamiento vertical para malabares.', 12, 1, 22, 7 * k, 90, 65, 72),
    dthrow: mv(names.d, descs.d ?? 'Lanzamiento al suelo para iniciar combos.', 16, 1, 18, 6 * k, 75, 70, 40),
  };
}
