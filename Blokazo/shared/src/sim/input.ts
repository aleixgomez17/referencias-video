// One player's input for one simulation frame, packed into a single 32-bit integer so it can be
// stored in replays, sent over the network and compared cheaply.
//   bits 0-7  stick X + 127 (0..254)    bits 8-15  stick Y + 127
//   bit 16+   buttons (see BTN)
export const BTN = {
  JUMP: 1 << 16,
  ATTACK: 1 << 17,
  SPECIAL: 1 << 18,
  SHIELD: 1 << 19,
  GRAB: 1 << 20,
  SUPER: 1 << 21,
  /** strong attack: C-stick / keyboard "smash" modifier — attack uses the smash version in the stick direction */
  SMASH: 1 << 22,
  TAUNT: 1 << 23,
  PAUSE: 1 << 24,
} as const;

export const NEUTRAL = (127) | (127 << 8);

export function encodeInput(x: number, y: number, buttons: number): number {
  const ix = Math.max(-127, Math.min(127, Math.round(x * 127))) + 127;
  const iy = Math.max(-127, Math.min(127, Math.round(y * 127))) + 127;
  return (ix | (iy << 8) | buttons) >>> 0;
}
export const stickX = (i: number) => ((i & 0xff) - 127) / 127;
export const stickY = (i: number) => (((i >>> 8) & 0xff) - 127) / 127;
export const has = (i: number, b: number) => (i & b) !== 0;
