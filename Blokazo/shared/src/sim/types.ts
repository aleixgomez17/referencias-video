// Simulation state. Everything here is plain numbers/arrays so a snapshot is a deep copy and the
// whole match can be hashed, rolled back and replayed bit-for-bit.

export const S = {
  IDLE: 0, WALK: 1, DASH: 2, RUN: 3, BRAKE: 4, TURN: 5, CROUCH: 6, JUMPSQUAT: 7, AIR: 8, LAND: 9,
  HELPLESS: 10, SHIELD: 11, SHIELDDROP: 12, SPOTDODGE: 13, ROLL: 14, AIRDODGE: 15,
  LEDGE: 16, LEDGEUP: 17, LEDGEROLL: 18, LEDGEATK: 19,
  ATTACK: 20, HITSTUN: 21, KNOCKDOWN: 22, GETUP: 23, TECH: 24, SHIELDBREAK: 25, DIZZY: 26,
  GRAB: 27, GRABBED: 28, THROW: 29, PARRIED: 30, DEAD: 31, RESPAWN: 32, OUT: 33, FROZEN: 34, ENTRANCE: 35, TAUNT: 36, SLEEP: 37,
} as const;
export const STATE_NAMES = Object.fromEntries(Object.entries(S).map(([k, v]) => [v, k])) as Record<number, string>;

export interface Fighter {
  slot: number;
  ci: number; // roster index
  team: number;
  skin: number;
  cpu: number; // 0 = human, 1..9 bot level
  x: number; y: number; vx: number; vy: number;
  /** launch velocity (decays separately from gravity/drift) */
  kx: number; ky: number;
  face: number;
  st: number;
  t: number;
  /** -1 airborne, solid index, or 100 + platform index */
  gnd: number;
  jumps: number;
  adUsed: number;
  ff: number;
  coyote: number;
  dropT: number;
  ledge: number; ledgeGrabs: number; ledgeCD: number;
  inv: number; // invincible frames (respawn, ledge)
  intang: number; // intangible frames (dodges)
  armor: number; // super armor frames
  dmg: number;
  stocks: number;
  hitstun: number;
  hitlag: number;
  shakeX: number; shakeY: number;
  tumble: number;
  shield: number;
  shieldStun: number;
  move: number; // MOVE_IDS index or -1
  mf: number; // move frame
  charge: number; // smash charge frames
  hitMask: number; // victims already hit by the current move (bit per slot)
  hitCount: number; // multihit counter
  jab: number;
  sspecUsed: number;
  uspecUsed: number;
  meter: number;
  respawnT: number;
  stale: number[];
  buf: number[]; // [jump, attack, special, shield, grab, super] buffered frames left
  smashDir: number; // buffered smash direction (0 none, 1 fwd, 2 up, 3 down)
  prevIn: number;
  nxT: number; nyT: number;
  techT: number;
  grabbing: number; grabbedBy: number; grabT: number; mash: number;
  floatT: number;
  status: number; statusT: number; // frozen / poison / sleep / slow
  passive: number[];
  /** scratch values of the current state (dodge direction, roll direction, no-gravity flag) */
  aux: number[];
  invis: number;
  combo: number; comboT: number;
  lastHitBy: number;
  /** passive state (meaning per character, see hooks.ts) */
  pv: number[];
  /** status marks: frost stacks, ink, poison, slow (frames) */
  marks: number[];
  /** movement speed multiplier from passives/statuses (set each frame by hooks) */
  spd: number;
  /** items: held item id (-1), hammer / star / coin-magnet timers, rainbow shards collected */
  item: number; hammer: number; star: number; coinT: number; frags: number;
  // stats for results
  kos: number; falls: number; dealt: number; taken: number; hits: number; parries: number;
}

export interface Projectile {
  id: number;
  owner: number;
  kind: number; // index into projectile kinds of the owner character (move-defined)
  move: number;
  x: number; y: number; vx: number; vy: number;
  g: number;
  r: number;
  life: number;
  dmg: number; angle: number; bkb: number; kbg: number;
  hits: number; hitMask: number; hitCD: number;
  flags: number;
  t: number;
  /** behaviour scratch (bounces left / orbit angle) and payload (potion type) */
  a: number; b: number;
  face: number;
}

export interface Item {
  id: number;
  kind: number;
  x: number; y: number; vx: number; vy: number;
  holder: number; // -1 free
  life: number;
  state: number;
  hp: number;
  t: number;
}

export interface Rules {
  stocks: number;
  /** seconds; 0 = no time limit */
  time: number;
  items: number; // 0 none .. 3 high
  events: boolean;
  stage: string;
  teams: boolean;
  friendlyFire: boolean;
  handicap?: number[];
  /** coin modes (enables the Coin Magnet) and reward modes (enables Rainbow Shards) */
  coins?: boolean; rewards?: boolean;
}

export interface Match {
  frame: number;
  rng: number;
  rules: Rules;
  fighters: Fighter[];
  projectiles: Projectile[];
  items: Item[];
  nextId: number;
  /** stage event state (F6) */
  ev: number[];
  over: number; // 0 running, >0 frames since game end
  winner: number; // slot or team, -1 none/draw
  suddenDeath: number;
  timeLeft: number; // frames
  freeze: number; // global freeze (super cinematic, KO flash)
  superBy: number;
}

/** Transient presentation events produced by a step (not part of the hashed state). */
export type SimEvent =
  | { k: 'hit'; a: number; v: number; x: number; y: number; dmg: number; kb: number; angle: number; move: number; shield: boolean; parry: boolean; clank?: boolean }
  | { k: 'ko'; v: number; x: number; y: number; by: number; dir: number }
  | { k: 'land'; v: number; x: number; y: number; hard: boolean }
  | { k: 'jump'; v: number; x: number; y: number; air: boolean }
  | { k: 'dash'; v: number; x: number; y: number; dir: number }
  | { k: 'move'; v: number; move: number }
  | { k: 'shieldbreak'; v: number; x: number; y: number }
  | { k: 'ledge'; v: number; x: number; y: number }
  | { k: 'tech'; v: number; x: number; y: number }
  | { k: 'proj'; v: number; id: number; x: number; y: number; spawn: boolean }
  | { k: 'super'; v: number; phase: number }
  | { k: 'item'; v: number; id: number; kind: number; what: string }
  | { k: 'respawn'; v: number }
  | { k: 'event'; name: string }
  | { k: 'fx'; v: number; name: string; x: number; y: number; x2?: number; y2?: number; r?: number }
  | { k: 'end'; winner: number };
