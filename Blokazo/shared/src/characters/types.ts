import type { Vox } from '../voxel/builder.ts';

export type Vec3 = [number, number, number];

/** Secondary-motion spring for a part (capes, tails, ears, antennae). */
export interface SpringDef {
  /** stiffness (higher = snappier) */
  k: number;
  /** damping ratio-ish (0.1 wobbly .. 1 dead) */
  d: number;
  /** how much positional inertia turns into rotation (radians per voxel/frame^2-ish) */
  amt?: number;
  /** rotation clamp in radians */
  max?: number;
}

export interface PartDef {
  name: string;
  parent?: string;
  /** pivot position in parent pivot space (voxel units) */
  at: Vec3;
  /** rest rotation (radians, XYZ) */
  rot?: Vec3;
  build: (v: Vox) => void;
  spring?: SpringDef;
  /** tags used by the animator: eye, blink, mouth, wingL... */
  tags?: string[];
}

export interface ModelDef {
  /** voxel size multiplier on top of the global VOXEL size (1 = default) */
  scale?: number;
  /** height of the hips above ground in voxels (pelvis pivot) */
  hip: number;
  parts: PartDef[];
  /** named attachment points for particles/hitboxes: part + local offset */
  sockets?: Record<string, { part: string; at: Vec3 }>;
}

export type IdleStyle = 'stand' | 'hover' | 'bounce' | 'slither' | 'float';

/** Procedural idle personality, consumed by the client animator. */
export interface IdleDef {
  style: IdleStyle;
  /** breaths per second */
  breathRate: number;
  /** torso scale amplitude */
  breath: number;
  /** vertical bob amplitude (voxels) */
  bob: number;
  /** side sway amplitude (radians) */
  sway: number;
  /** resting arm spread (radians) */
  armSpread?: number;
  /** how often (seconds) a personal gesture plays */
  gestureEvery?: number;
  /** named personal gesture implemented by the animator library */
  gesture?: string;
  /** per-part continuous extras: part name -> [axis, amplitude, speed, phase] */
  loops?: { part: string; axis: 'x' | 'y' | 'z'; amp: number; speed: number; phase?: number; pos?: boolean }[];
  /** blink interval seconds */
  blinkEvery?: number;
}

export type FxKind = 'embers' | 'snow' | 'sparkles' | 'dust' | 'bubbles' | 'pixels' | 'notes' | 'spores' | 'stars' | 'smoke' | 'petals' | 'leaves' | 'sparks' | 'steam' | 'motes' | 'crumbs' | 'drips' | 'rain' | 'glitter';

export interface FxDef {
  socket: string;
  kind: FxKind;
  color: number;
  color2?: number;
  rate: number; // particles per second
  size?: number;
  speed?: number;
  spread?: number;
  life?: number;
  gravity?: number;
}

export type Rarity = 'comun' | 'raro' | 'epico' | 'legendario' | 'mitico';

export interface RecolorRule {
  /** hue range [from,to] in degrees of colours to affect (wraps); omit = all */
  hue?: [number, number];
  /** minimum saturation to affect (skip greys) */
  minSat?: number;
  /** shift hue by */
  shift?: number;
  /** set hue to */
  setHue?: number;
  sat?: number; // multiply saturation
  light?: number; // multiply lightness
}

export interface SkinDef {
  id: string;
  name: string;
  rarity: Rarity;
  desc: string;
  recolor?: RecolorRule[];
  /** element swap / aura etc for epic+ (implemented in F8) */
  element?: string;
  aura?: number;
  /** accessory add-ons per part (F8) */
  addons?: { part: string; build: (v: Vox) => void }[];
}

export type MoveId =
  | 'jab1' | 'jab2' | 'jab3' | 'ftilt' | 'utilt' | 'dtilt' | 'dash'
  | 'fsmash' | 'usmash' | 'dsmash'
  | 'nair' | 'fair' | 'bair' | 'uair' | 'dair'
  | 'nspec' | 'sspec' | 'uspec' | 'dspec' | 'super'
  | 'grab' | 'pummel' | 'fthrow' | 'bthrow' | 'uthrow' | 'dthrow';

/**
 * Design frame data (F0). Hitbox geometry is attached in F1+.
 * startup = first active frame; total = startup + active + endlag - 1.
 */
export interface MoveDesign {
  name: string;
  desc: string;
  startup: number;
  active: number;
  endlag: number;
  dmg: number;
  /** launch angle in degrees (361 = sakurai-style auto) */
  angle: number;
  bkb: number;
  kbg: number;
  /** landing lag for aerials */
  ll?: number;
  /** free-form tags: multihit, projectile, armor, counter, spike, charge, command-grab... */
  tags?: string[];
}

export interface Stats {
  weight: number; // 60 (feather) .. 135 (super heavy); reference 100
  walk: number; // units/frame
  run: number;
  dashInitial: number;
  air: number; // max air speed
  airAccel: number;
  gravity: number;
  fall: number;
  fastFall: number;
  jumps: number; // total jumps including ground jump
  jumpH: number; // full hop height (units)
  hopH: number; // short hop height
  jumpsquat: number; // frames
  traction: number;
  glide?: boolean;
  float?: boolean;
}

export interface Ratings { power: number; speed: number; defense: number; range: number; recovery: number; difficulty: number }

export interface CharacterDef {
  id: string;
  num: number;
  name: string;
  epithet: string;
  archetype: string;
  weightClass: 'pluma' | 'ligero' | 'medio' | 'pesado' | 'superpesado';
  bio: string;
  personality: string;
  silhouette: string;
  palette: number[];
  rim: number;
  /** element of hit sparks and trails */
  element: string;
  trail: number;
  stats: Stats;
  ratings: Ratings;
  passive: { name: string; desc: string };
  moves: Record<MoveId, MoveDesign>;
  model: ModelDef;
  idle: IdleDef;
  fx: FxDef[];
  skins: SkinDef[];
  voice: { pitch: number; timbre: 'grave' | 'agudo' | 'metal' | 'suave' | 'ruido' | 'burbuja'; sfx: string };
  quotes: { intro: string; victory: string[]; defeat: string };
  animNotes: string;
}
