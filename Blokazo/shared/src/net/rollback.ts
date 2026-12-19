// Rollback netcode core (GGPO-style), independent of transport and rendering.
//  - Every peer simulates every frame immediately, predicting missing remote inputs (repeat last).
//  - Local inputs are scheduled `delay` frames ahead (adaptive 1–4 from the measured RTT).
//  - When a remote input arrives that differs from what was predicted, the state is restored to that
//    frame's snapshot and re-simulated up to the present (silently, except for presentation events
//    that did not happen in the mispredicted timeline).
//  - The game never runs more than MAX_PREDICT frames ahead of the slowest peer's confirmed input.
//  - Checksums of fully-confirmed frames are produced every HASH_EVERY frames for desync detection.
//  - Frame-advantage time sync: the peer that runs ahead skips a frame now and then.
import { step, hashMatch } from '../sim/match.ts';
import { NEUTRAL } from '../sim/input.ts';
import type { Match, SimEvent } from '../sim/types.ts';
import { HASH_EVERY, MAX_PREDICT } from './protocol.ts';

const RING = 32;
const clone = <T>(o: T): T => structuredClone(o);

export interface RollbackStats { rollbacks: number; resimFrames: number; maxDepth: number; stalls: number; skips: number }

export class Rollback {
  readonly n: number;
  /** inputs[p][f] — confirmed input of player p for frame f */
  readonly inputs: number[][];
  /** highest frame f such that every input of p up to f is known */
  readonly confirmed: number[];
  /** player p is replaced by neutral input from this frame on */
  readonly dropFrom: number[];
  delay: number;
  maxPredict = MAX_PREDICT;
  stats: RollbackStats = { rollbacks: 0, resimFrames: 0, maxDepth: 0, stalls: 0, skips: 0 };
  /** smoothed frame advantage over the slowest remote peer (positive = we are ahead) */
  advantage = 0;
  private rttFrames = 0;
  private lastSkip = -1e9;
  private snaps: (Match | null)[] = new Array(RING).fill(null);
  private used: number[][] = Array.from({ length: RING }, () => []);
  private evs: string[][] = Array.from({ length: RING }, () => []);
  private dirty = Infinity;
  private localNext: number;
  private lastLocal = NEUTRAL;
  private nextHash: number;
  /** remote inputs received this session, latest frame per player (for time sync) */
  private remoteHead: number[];

  readonly m: Match;
  readonly local: number;

  constructor(m: Match, local: number, delay = 2) {
    this.m = m; this.local = local;
    this.n = m.fighters.length;
    this.inputs = Array.from({ length: this.n }, () => []);
    this.confirmed = new Array(this.n).fill(m.frame - 1);
    this.dropFrom = new Array(this.n).fill(Infinity);
    this.remoteHead = new Array(this.n).fill(m.frame - 1);
    this.delay = delay;
    this.localNext = m.frame;
    this.nextHash = Math.ceil(m.frame / HASH_EVERY) * HASH_EVERY;
    if (this.nextHash === m.frame) this.nextHash += HASH_EVERY;
  }

  /** load already-known inputs (reconnection / server sync): inputs[p] starting at frame `from` */
  seed(from: number, inputs: number[][]) {
    for (let p = 0; p < this.n; p++) {
      const a = inputs[p] ?? [];
      for (let k = 0; k < a.length; k++) this.inputs[p][from + k] = a[k];
      this.bumpConfirmed(p);
      this.remoteHead[p] = Math.max(this.remoteHead[p], from + a.length - 1);
    }
    this.localNext = Math.max(this.m.frame, this.confirmed[this.local] + 1);
    const prev = this.inputs[this.local][this.localNext - 1];
    if (prev !== undefined) this.lastLocal = prev;
  }

  setRtt(ms: number) {
    this.rttFrames = ms / (1000 / 60);
    const ideal = Math.max(1, Math.min(4, Math.round(this.rttFrames / 2 * 0.5)));
    if (ideal > this.delay) this.delay++;
    else if (ideal < this.delay) this.delay--;
  }

  /** schedule the local input; returns the newly confirmed local frames to send (or null) */
  pushLocal(input: number): { f: number; i: number[] } | null {
    const target = this.m.frame + this.delay;
    if (this.localNext > target) return null;
    const from = this.localNext, out: number[] = [];
    while (this.localNext < target) { this.inputs[this.local][this.localNext++] = this.lastLocal; out.push(this.lastLocal); }
    this.inputs[this.local][this.localNext++] = input; out.push(input);
    this.lastLocal = input;
    this.bumpConfirmed(this.local);
    return { f: from, i: out };
  }

  /** inputs of remote player p for frames f, f+1, … */
  remote(p: number, f: number, arr: number[]) {
    for (let k = 0; k < arr.length; k++) {
      const fr = f + k;
      if (this.inputs[p][fr] !== undefined) continue;
      this.inputs[p][fr] = arr[k];
      if (fr < this.m.frame && fr >= this.m.frame - RING) {
        const u = this.used[fr % RING][p];
        if (u !== arr[k]) this.dirty = Math.min(this.dirty, fr);
      }
    }
    this.remoteHead[p] = Math.max(this.remoteHead[p], f + arr.length - 1);
    this.bumpConfirmed(p);
  }

  /** player p is gone: neutral input from `from` on (agreed by the server for every peer) */
  drop(p: number, from: number) {
    this.dropFrom[p] = from;
    for (let fr = from; fr < this.m.frame; fr++) {
      if (fr >= this.m.frame - RING && this.used[fr % RING][p] !== NEUTRAL) this.dirty = Math.min(this.dirty, fr);
    }
    this.bumpConfirmed(p);
  }

  private bumpConfirmed(p: number) {
    let c = this.confirmed[p];
    while (this.inputs[p][c + 1] !== undefined) c++;
    if (c + 1 >= this.dropFrom[p]) c = Number.MAX_SAFE_INTEGER;
    this.confirmed[p] = c;
  }

  /** slowest confirmed frame among the remote players */
  minRemote(): number {
    let mn = Infinity;
    for (let p = 0; p < this.n; p++) if (p !== this.local && this.dropFrom[p] === Infinity) mn = Math.min(mn, this.confirmed[p]);
    return mn;
  }
  private minAll(): number { let mn = Infinity; for (let p = 0; p < this.n; p++) mn = Math.min(mn, this.confirmed[p]); return mn; }

  canAdvance() { return this.m.frame - this.minRemote() <= this.maxPredict; }

  private inputFor(p: number, f: number): number {
    if (f >= this.dropFrom[p]) return NEUTRAL;
    const v = this.inputs[p][f];
    if (v !== undefined) return v;
    const c = Math.min(this.confirmed[p], f - 1);
    return c >= 0 && this.inputs[p][c] !== undefined ? this.inputs[p][c] : NEUTRAL;
  }

  private stepOnce(): SimEvent[] {
    const f = this.m.frame, slot = f % RING;
    this.snaps[slot] = clone(this.m);
    const inp: number[] = [];
    for (let p = 0; p < this.n; p++) inp.push(this.inputFor(p, f));
    this.used[slot] = inp;
    return step(this.m, inp);
  }

  /** re-simulate from the earliest mispredicted frame; returns presentation events that are new */
  rollback(): SimEvent[] {
    if (this.dirty === Infinity) return [];
    const from = this.dirty, to = this.m.frame;
    this.dirty = Infinity;
    const snap = this.snaps[from % RING];
    if (!snap || snap.frame !== from) throw new Error(`rollback: no snapshot for frame ${from}`);
    Object.assign(this.m, clone(snap));
    const fresh: SimEvent[] = [];
    while (this.m.frame < to) {
      const f = this.m.frame, before = this.evs[f % RING];
      const ev = this.stepOnce();
      const keys = ev.map((e) => JSON.stringify(e));
      keys.forEach((k, j) => { if (!before.includes(k)) fresh.push(ev[j]); });
      this.evs[f % RING] = keys;
    }
    this.stats.rollbacks++;
    this.stats.resimFrames += to - from;
    this.stats.maxDepth = Math.max(this.stats.maxDepth, to - from);
    return fresh;
  }

  /** time sync: true when this peer should wait one frame to let the others catch up */
  shouldSkip(): boolean {
    let head = Infinity;
    for (let p = 0; p < this.n; p++) if (p !== this.local && this.dropFrom[p] === Infinity) head = Math.min(head, this.remoteHead[p]);
    if (head === Infinity) return false;
    const mine = this.localNext - 1;
    const adv = mine - head - this.rttFrames / 2;
    this.advantage += (adv - this.advantage) * 0.05;
    if (this.advantage > 1.5 && this.m.frame - this.lastSkip >= 8) { this.lastSkip = this.m.frame; this.stats.skips++; return true; }
    return false;
  }

  /**
   * Advance one frame with the local input. Returns the presentation events (rollback corrections
   * first) or null when the game must wait for remote inputs. `send` receives local input batches.
   */
  advance(localInput: number, send?: (f: number, i: number[]) => void): SimEvent[] | null {
    const fixes = this.rollback();
    if (!this.canAdvance()) { this.stats.stalls++; return fixes.length ? fixes : null; }
    const out = this.pushLocal(localInput);
    if (out && send) send(out.f, out.i);
    const f = this.m.frame;
    const ev = this.stepOnce();
    this.evs[f % RING] = ev.map((e) => JSON.stringify(e));
    return fixes.length ? fixes.concat(ev) : ev;
  }

  /** checksums of frames whose inputs are all confirmed: [{f, h}] (state at the start of frame f) */
  hashes(): { f: number; h: number }[] {
    const out: { f: number; h: number }[] = [];
    if (this.dirty !== Infinity) return out;
    const settled = this.minAll() + 1;
    while (this.nextHash <= settled && this.nextHash <= this.m.frame) {
      const f = this.nextHash;
      const s = f === this.m.frame ? this.m : this.snaps[f % RING];
      if (s && s.frame === f) out.push({ f, h: hashMatch(s) });
      this.nextHash += HASH_EVERY;
    }
    return out;
  }

  /** the confirmed inputs as a replay track (prefix where every player is known) */
  confirmedInputs(): number[][] {
    const end = this.minAll();
    return this.inputs.map((a, p) => { const r: number[] = []; for (let f = 0; f <= end; f++) r.push(f >= this.dropFrom[p] ? NEUTRAL : a[f] ?? NEUTRAL); return r; });
  }
}
