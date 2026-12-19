// Online protocol (JSON over WebSocket). The server relays inputs between peers, keeps the full input
// log of every room, runs the same deterministic simulation on confirmed inputs to arbitrate desyncs
// and to resynchronise reconnecting players.
import type { Rules } from '../sim/types.ts';

export const NET_VERSION = 1;
/** frames simulated ahead of the last confirmed remote input before the local game waits */
export const MAX_PREDICT = 8;
/** checksum cadence (frames) */
export const HASH_EVERY = 30;
/** seconds a dropped player has to reconnect before being replaced by neutral input */
export const RECONNECT_GRACE = 20;

export interface LobbyPlayer { slot: number; name: string; ci: number; skin: number; ready: boolean; online: boolean }

export type ClientMsg =
  | { t: 'hello'; v: number; name: string; /** simulation fingerprint (shared/simhash.mjs) */ sim?: string }
  | { t: 'create'; rules: Partial<Rules>; max: number; priv: boolean }
  | { t: 'join'; code: string }
  | { t: 'quick' }
  | { t: 'pick'; ci: number; skin: number }
  | { t: 'ready'; on: boolean }
  | { t: 'stage'; stage: string }
  | { t: 'in'; f: number; i: number[] }
  | { t: 'hash'; f: number; h: number }
  | { t: 'ping'; c: number }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'leave' };

export type ServerMsg =
  | { t: 'welcome'; v: number; id: string }
  | { t: 'room'; code: string; slot: number; host: boolean; token: string; players: LobbyPlayer[]; rules: Partial<Rules>; max: number; quick: boolean }
  | { t: 'start'; seed: number; rules: Partial<Rules>; players: { ci: number; skin: number; name: string }[]; slot: number; delay: number }
  | { t: 'in'; p: number; f: number; i: number[] }
  | { t: 'pong'; c: number; s: number }
  | { t: 'peer'; slot: number; status: 'lost' | 'back' | 'left' }
  /** input of `slot` is NEUTRAL from frame `from` onward (player gone) */
  | { t: 'drop'; slot: number; from: number }
  /** authoritative state at frame `f` (encoded with encodeState) + every input of every player since frame 0 */
  | { t: 'sync'; f: number; state: string; inputs: number[][]; seed: number; rules: Partial<Rules>; players: { ci: number; skin: number; name: string }[]; slot: number }
  | { t: 'desync'; f: number }
  | { t: 'end'; winner: number }
  | { t: 'error'; msg: string };

// ------------------------------------------------------------------ exact state transport
const TAG = '\u0000n:';
/** JSON that survives -0, ±Infinity and NaN (they matter for bit-exact hashes) */
export function encodeState(o: unknown): string {
  return JSON.stringify(o, (_k, v) => {
    if (typeof v === 'number') {
      if (Object.is(v, -0)) return TAG + '-0';
      if (!Number.isFinite(v)) return TAG + String(v);
    }
    return v;
  });
}
export function decodeState<T>(s: string): T {
  return JSON.parse(s, (_k, v) => {
    if (typeof v === 'string' && v.startsWith(TAG)) {
      const x = v.slice(TAG.length);
      return x === '-0' ? -0 : x === 'NaN' ? NaN : x === 'Infinity' ? Infinity : -Infinity;
    }
    return v;
  }) as T;
}

/** room codes: 5 letters without ambiguous glyphs */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const isCode = (s: string) => /^[A-HJ-NP-Z]{5}$/.test(s);
