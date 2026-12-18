/**
 * Authoring kit shared by every character file: eyes, mouths, limbs and move helpers.
 * Everything here is pure data/geometry — no rendering.
 */
import { Vox } from '../voxel/builder.ts';
import { glow, gloss, shade, mat, Kind } from '../voxel/material.ts';
import type { MoveDesign, MoveId, PartDef, Vec3 } from './types.ts';
import { PaintLike } from '../voxel/paint.ts';

export { P } from '../voxel/paint.ts';
export { glow, hot, metal, glass, glassGlow, gloss, shade, mix, mat, Kind } from '../voxel/material.ts';
export { Vox } from '../voxel/builder.ts';

export const INK = 0x1b1226; // outline / pupil ink (never pure black)

export interface EyeOpts {
  w: number; // half width
  h: number; // half height
  iris: number;
  iris2?: number; // lower iris colour (gradient)
  pupil?: number;
  sclera?: number | null; // white ring; null = all iris (cute bead eye)
  glowIris?: boolean; // iris emits
  angry?: number; // slant: >0 brows down toward centre (for left eye pass sign)
  depth?: number;
}

/**
 * Big chibi eye facing +z. Pivot is the eye centre on the face surface.
 * Layers: ink outline → sclera → iris gradient → pupil → two specular highlights (glowing).
 */
export function eye(o: EyeOpts) {
  return (v: Vox) => {
    const { w, h } = o;
    const depth = o.depth ?? 3;
    const iris2 = o.iris2 ?? shade(o.iris, 1.35);
    const pupil = o.pupil ?? INK;
    const irisK = (c: number) => (o.glowIris ? glow(c) : gloss(c));
    const sclera = o.sclera === undefined ? 0xf7f3ff : o.sclera;
    const W = Math.ceil(w), H = Math.ceil(h);
    for (let y = -H; y <= H; y++) for (let x = -W; x <= W; x++) {
      const e = (x / (w + 0.45)) ** 2 + (y / (h + 0.45)) ** 2;
      if (e > 1) continue;
      // angry slant cuts the top inner corner
      if (o.angry && y > h - 1 - (x * o.angry) / w * 1.5) continue;
      let c: number;
      const edge = e > 0.62;
      const ix = sclera === null ? x : x * 1.25, iy = sclera === null ? y : y * 1.1;
      const ie = (ix / (w + 0.3)) ** 2 + (iy / (h + 0.3)) ** 2;
      if (edge && sclera === null) c = gloss(INK);
      else if (sclera !== null && ie > 0.55) c = edge && y > 0 ? gloss(INK) : gloss(sclera);
      else {
        const pe = (x / Math.max(1, w * 0.42)) ** 2 + ((y + 0.3) / Math.max(1, h * 0.45)) ** 2;
        c = pe <= 1 ? gloss(pupil) : irisK(y < 0 ? iris2 : o.iris);
      }
      // highlights
      const hx = -Math.round(w * 0.35), hy = Math.round(h * 0.4);
      if ((x === hx || x === hx - 1) && (y === hy || y === hy - 1)) c = glow(0xffffff);
      if (x === Math.round(w * 0.45) && y === -Math.round(h * 0.45)) c = glow(0xfff6e0);
      v.set(x, y, 0, c);
      for (let z = 1; z < depth; z++) v.set(x, y, -z, gloss(INK));
    }
  };
}

/** Eye part pair helper (mirrored left/right). Left = +x (character's left). */
export function eyes(parent: string, x: number, y: number, z: number, o: EyeOpts, rotY = 0.18): PartDef[] {
  return [
    { name: 'eyeL', parent, at: [x, y, z], rot: [0, rotY, 0], build: eye({ ...o, angry: o.angry }), tags: ['eye', 'blink'] },
    { name: 'eyeR', parent, at: [-x, y, z], rot: [0, -rotY, 0], build: eye({ ...o, angry: o.angry ? -o.angry : undefined }), tags: ['eye', 'blink'] },
  ];
}

/** Simple voxel mouth decal shapes drawn on the head front surface. */
export function mouth(v: Vox, kind: 'smile' | 'grin' | 'fang' | 'o' | 'flat' | 'smirk' | 'beak', x: number, y: number, z: number, col = INK, inner = 0xd9425f) {
  const put = (dx: number, dy: number, c = col) => v.set(x + dx, y + dy, z, c);
  switch (kind) {
    case 'smile': put(-2, 1); put(-1, 0); put(0, 0); put(1, 0); put(2, 1); break;
    case 'grin':
      for (let i = -3; i <= 3; i++) put(i, 1);
      for (let i = -2; i <= 2; i++) put(i, 0, inner);
      put(-3, 1); put(3, 1); for (let i = -2; i <= 2; i++) put(i, -1);
      put(-1, 1, 0xffffff); put(1, 1, 0xffffff);
      break;
    case 'fang': put(-2, 1); put(-1, 0); put(0, 0); put(1, 0); put(2, 1); put(1, -1, 0xffffff); break;
    case 'o': put(0, 0, inner); put(-1, 0); put(1, 0); put(0, 1); put(0, -1); break;
    case 'flat': put(-1, 0); put(0, 0); put(1, 0); break;
    case 'smirk': put(-2, 0); put(-1, 0); put(0, 0); put(1, 1); put(2, 1); break;
    case 'beak': break;
  }
}

/** Cheeks blush (two soft pink voxels pairs). */
export function blush(v: Vox, x: number, y: number, z: number, c = 0xff8fb1) {
  v.sym(() => { v.set(x, y, z, c); v.set(x + 1, y, z, c); });
}

/** Tapered limb segment hanging down from the pivot (−y). */
export function limb(v: Vox, len: number, r0: number, r1: number, p: PaintLike, dir: Vec3 = [0, -1, 0]) {
  v.tube(0, 0, 0, dir[0] * len, dir[1] * len, dir[2] * len, r0, r1, p);
}

/** Rounded mitten hand / fist centred at (0,-off,0). */
export function fist(v: Vox, r: number, p: PaintLike, off = 0) {
  v.rbox(0, -off, 0, r, r, r, 2.6, p);
}

// ---------------------------------------------------------------- moves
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
