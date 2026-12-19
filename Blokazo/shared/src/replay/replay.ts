// Replays: the deterministic simulation only needs seed + rules + roster + every input.
// Inputs are stored run-length encoded as varints and packed into base64 (a 3-minute 4-player match
// is typically a few KB). Replays verify themselves with the final state hash.
import { createMatch, step, hashMatch } from '../sim/match.ts';
import type { Match, Rules } from '../sim/types.ts';

export const REPLAY_VERSION = 1;

export interface ReplayPlayer { ci: number; skin: number; team?: number; name: string; cpu?: number }
export interface Replay {
  v: number;
  /** game build tag: replays from another sim version may not play back identically */
  build: string;
  date: number;
  seed: number;
  rules: Partial<Rules>;
  players: ReplayPlayer[];
  frames: number;
  /** per player, RLE+varint+base64 */
  data: string[];
  winner: number;
  /** hashMatch of the final state (playback check) */
  hash: number;
  mode?: string;
}

/** build id of the simulation: the source fingerprint baked into the client (shared/simhash.mjs) */
export const simBuild = () => 'bf-' + ((globalThis as { __BF_SIM__?: string }).__BF_SIM__ ?? 'dev');

// ------------------------------------------------------------------ codec
function b64(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.slice(i, i + 0x8000));
  return btoa(s);
}
function unb64(s: string): number[] { const bin = atob(s); const o: number[] = new Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }
function varint(out: number[], v: number) { v >>>= 0; while (v >= 0x80) { out.push((v & 0x7f) | 0x80); v = Math.floor(v / 128); } out.push(v); }

export function encodeTrack(track: number[]): string {
  const out: number[] = [];
  for (let i = 0; i < track.length;) {
    let j = i + 1;
    while (j < track.length && track[j] === track[i]) j++;
    varint(out, track[i]); varint(out, j - i);
    i = j;
  }
  return b64(out);
}
export function decodeTrack(s: string): number[] {
  const b = unb64(s), out: number[] = [];
  let p = 0;
  const read = () => { let v = 0, mul = 1, x: number; do { x = b[p++]; v += (x & 0x7f) * mul; mul *= 128; } while (x & 0x80); return v; };
  while (p < b.length) { const v = read(), n = read(); for (let k = 0; k < n; k++) out.push(v); }
  return out;
}

// ------------------------------------------------------------------ recording
export class Recorder {
  readonly tracks: number[][];
  readonly seed: number;
  readonly rules: Partial<Rules>;
  readonly players: ReplayPlayer[];
  constructor(seed: number, rules: Partial<Rules>, players: ReplayPlayer[]) { this.seed = seed; this.rules = rules; this.players = players; this.tracks = players.map(() => []); }
  push(inputs: number[]) { for (let p = 0; p < this.tracks.length; p++) this.tracks[p].push(inputs[p] ?? 0); }
  finish(m: Match, mode?: string): Replay {
    return {
      v: REPLAY_VERSION, build: simBuild(), date: Date.now(), seed: this.seed, rules: this.rules, players: this.players,
      frames: this.tracks[0]?.length ?? 0, data: this.tracks.map(encodeTrack), winner: m.winner, hash: hashMatch(m), mode,
    };
  }
}

// ------------------------------------------------------------------ playback
export class Player {
  readonly m: Match;
  readonly tracks: number[][];
  readonly r: Replay;
  constructor(r: Replay) {
    this.r = r;
    this.m = createMatch(r.players.map((p) => ({ ci: p.ci, skin: p.skin, team: p.team, cpu: p.cpu })), r.rules, r.seed);
    this.tracks = r.data.map(decodeTrack);
  }
  get done() { return this.m.frame >= this.r.frames; }
  inputsAt(f: number) { return this.tracks.map((t) => t[f] ?? 0); }
  /** one frame; returns the inputs used */
  step() { const inp = this.inputsAt(this.m.frame); return { inp, ev: step(this.m, inp) }; }
  /** fast-forward headless to the end and check the final hash */
  verify(): boolean { while (!this.done) this.step(); return hashMatch(this.m) === this.r.hash; }
}

/** a fresh match at frame `f` of the replay (seeking backwards = re-simulate from 0, ~10 µs/frame) */
export function seek(r: Replay, f: number): Player {
  const p = new Player(r);
  while (p.m.frame < f && !p.done) p.step();
  return p;
}
