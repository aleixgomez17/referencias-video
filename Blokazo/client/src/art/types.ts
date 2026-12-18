// Art definition of a fighter: skeleton proportions, material zones, the SDF sculpt and
// presentation parameters (eyes, secondary motion, animation style). Pure functions of data so
// the worker can execute them; the mesh cache key hashes their source.
import type { Sculpt } from '../sdf/sculpt.ts';
import type { Proportions, Skel } from './skeleton.ts';
import type { ZoneDef } from './material.ts';
import type { V3 } from '../sdf/sculpt.ts';

export interface EyeDef {
  /** eyeball centre for the character's left eye (mirrored for the right), head-space model coords */
  at?: V3;
  /** eye centre in head fractions (x, y above chin, z forward) — see anatomy.headPts().at */
  hf?: V3;
  /** eyeball radius in metres (default rf × head length) */
  r?: number;
  /** eyeball radius as a fraction of the head length (default 0.07) */
  rf?: number;
  /** iris colour; glow eyes are emissive slits without pupils */
  iris: number;
  style: 'human' | 'glow' | 'beast' | 'insect' | 'none';
  /** iris size relative to the eyeball (0.4-0.75) */
  irisSize?: number;
  /** pupil shape: round or slit */
  pupil?: 'round' | 'slit';
  /** emission strength of the iris */
  glow?: number;
  /** lid colour (skin) */
  lid?: number;
  /** skip the right eye (eyepatch, cyclops) */
  single?: boolean;
  /** inward/up rotation of the gaze in bind pose (deg) */
  gaze?: V3;
}

export interface SpringDef {
  /** chain bone prefix (cape → cape1..capeN) or a single bone name */
  bones: string[];
  stiffness: number;
  damping: number;
  /** gravity pull 0..1 */
  gravity?: number;
}

export interface AnimStyle {
  /** stance width multiplier */
  stance?: number;
  /** overall heaviness 0 (floaty, snappy) .. 1 (massive) */
  weight?: number;
  /** hunched stance 0..1 */
  hunch?: number;
  /** fighting guard: fists up, weapon low, casting, beast */
  guard?: 'brawler' | 'blade' | 'caster' | 'beast' | 'heavy' | 'float';
  /** weapon held in two hands */
  twoHanded?: boolean;
}

export interface ArtDef {
  id: string;
  /** bump when the sculpt changes in a way the hash wouldn't catch */
  v: number;
  prop: Proportions;
  zones: Record<string, ZoneDef>;
  /** add extra bones (tails, capes, tentacles, ears…) */
  rig?: (sk: Skel) => void;
  sculpt: (s: Sculpt, sk: Skel) => void;
  eyes: EyeDef;
  springs?: SpringDef[];
  style?: AnimStyle;
  /** body pieces drawn with an inverted-hull outline (default all skinned pieces) */
  outline?: boolean;
}
