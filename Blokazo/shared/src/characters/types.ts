// Gameplay + presentation data of a fighter. Pure data: no rendering code lives here
// (the sculpted 3D model of each fighter is in client/src/art/characters/<id>.ts).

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
  /** palette remap applied to the fighter's material zones */
  recolor?: RecolorRule[];
  /** element swap of hit sparks / trails (épico+) */
  element?: string;
  /** permanent aura colour (legendario+) */
  aura?: number;
}

export type MoveId =
  | 'jab1' | 'jab2' | 'jab3' | 'ftilt' | 'utilt' | 'dtilt' | 'dash'
  | 'fsmash' | 'usmash' | 'dsmash'
  | 'nair' | 'fair' | 'bair' | 'uair' | 'dair'
  | 'nspec' | 'sspec' | 'uspec' | 'dspec' | 'super'
  | 'grab' | 'pummel' | 'fthrow' | 'bthrow' | 'uthrow' | 'dthrow';

export const MOVE_IDS: MoveId[] = ['jab1', 'jab2', 'jab3', 'ftilt', 'utilt', 'dtilt', 'dash', 'fsmash', 'usmash', 'dsmash',
  'nair', 'fair', 'bair', 'uair', 'dair', 'nspec', 'sspec', 'uspec', 'dspec', 'super', 'grab', 'pummel', 'fthrow', 'bthrow', 'uthrow', 'dthrow'];

export interface MoveDesign {
  name: string;
  desc: string;
  startup: number;
  active: number;
  endlag: number;
  dmg: number;
  /** launch angle in degrees (361 = auto) */
  angle: number;
  bkb: number;
  kbg: number;
  /** landing lag for aerials */
  ll?: number;
  /** behaviour tags: multihit, projectile, armor, counter, spike, charge, recovery, teleport, minion, turret, zone, wall, bounce, trap, status... */
  tags?: string[];
}

export interface Stats {
  weight: number; // 60 (feather) .. 135 (super heavy); reference 100
  walk: number;
  run: number;
  dashInitial: number;
  air: number;
  airAccel: number;
  gravity: number;
  fall: number;
  fastFall: number;
  jumps: number; // total jumps including ground jump
  jumpH: number; // full hop height (m)
  hopH: number; // short hop height (m)
  jumpsquat: number; // frames
  traction: number;
  glide?: boolean;
  float?: boolean;
}
export interface Ratings { power: number; speed: number; defense: number; range: number; recovery: number; difficulty: number }

export type WeaponKind = 'hammer' | 'katana' | 'staff' | 'fists' | 'daggers' | 'blades' | 'axe' | 'anchor' | 'rapier' | 'claws' | 'tome' | 'tendrils' | 'spear' | 'lance' | 'wrench' | 'kicks';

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
  /** 6 key colours of the design (base, secondary, accent…) */
  palette: number[];
  /** rim-light / team accent colour */
  rim: number;
  /** element of hit sparks and trails */
  element: string;
  trail: number;
  /** physical body used by the simulation (hurtbox) and the art (scale) */
  body: { height: number; width: number; weapon: WeaponKind; float?: boolean };
  stats: Stats;
  ratings: Ratings;
  passive: { name: string; desc: string };
  moves: Record<MoveId, MoveDesign>;
  skins: SkinDef[];
  voice: { pitch: number; timbre: 'grave' | 'agudo' | 'metal' | 'suave' | 'ruido' | 'burbuja'; sfx: string };
  quotes: { intro: string; victory: string[]; defeat: string };
  animNotes: string;
}
