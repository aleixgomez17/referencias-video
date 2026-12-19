import { describe, it, expect } from 'vitest';
import { Rollback, encodeState, decodeState, HASH_EVERY } from '../src/net/index.ts';
import { createMatch, step, hashMatch } from '../src/sim/match.ts';
import { makeBots } from '../src/ai/index.ts';
import type { Match } from '../src/sim/types.ts';

// a fake network: per-message latency with jitter, in-order delivery per link (like a WebSocket)
class Link {
  q: { at: number; fn: () => void }[] = [];
  last = 0;
  constructor(public lat: number, public jit: number, public rnd: () => number) {}
  send(now: number, fn: () => void) { const at = Math.max(this.last, now + this.lat + Math.floor(this.rnd() * this.jit)); this.last = at; this.q.push({ at, fn }); }
  pump(now: number) { while (this.q.length && this.q[0].at <= now) this.q.shift()!.fn(); }
}
const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };

function session(players: number, lat: number, jit: number, frames: number, seed = 3) {
  const setup = Array.from({ length: players }, (_, i) => ({ ci: (i * 7 + 2) % 20 }));
  const rules = { stage: 'templo', items: 2 } as const;
  const peers = setup.map((_, i) => {
    const m = createMatch(setup.map((p) => ({ ...p, cpu: 0 })), rules, seed);
    const bot = makeBots(createMatch(setup.map((p) => ({ ...p, cpu: 7 })), rules, seed), seed + i)[i]!;
    const rb = new Rollback(m, i, 2);
    rb.setRtt(2 * (lat + jit / 2) * 1000 / 60); rb.setRtt(2 * (lat + jit / 2) * 1000 / 60);
    return { m, rb, bot, hashes: new Map<number, number>() };
  });
  const r = rng(seed);
  const links = peers.map(() => peers.map(() => new Link(lat, jit, r)));
  let ticks = 0;
  for (let now = 0; ticks < frames * 3 && peers.some((p) => p.m.frame < frames); now++, ticks++) {
    for (const a of links) for (const l of a) l.pump(now);
    peers.forEach((p, i) => {
      if (p.m.frame >= frames) return;
      if (p.rb.shouldSkip()) return;
      const inp = p.bot.think(p.m);
      p.rb.advance(inp, (f, arr) => peers.forEach((q, j) => { if (j !== i) links[i][j].send(now, () => q.rb.remote(i, f, arr)); }));
      for (const h of p.rb.hashes()) p.hashes.set(h.f, h.h);
    });
  }
  // flush the network and settle the last frames
  for (let now = 1e6; now < 1e6 + 200; now++) { for (const a of links) for (const l of a) l.pump(now); }
  for (const p of peers) { p.rb.rollback(); for (const h of p.rb.hashes()) p.hashes.set(h.f, h.h); }
  return peers;
}

describe('rollback netcode', () => {
  it('two peers with 60 ms latency + jitter stay bit-identical to an offline replay', () => {
    const peers = session(2, 4, 3, 900);
    const [a, b] = peers;
    expect(a.rb.stats.rollbacks).toBeGreaterThan(0);
    expect(a.rb.stats.maxDepth).toBeLessThanOrEqual(10);
    const ia = a.rb.confirmedInputs(), ib = b.rb.confirmedInputs();
    expect(ia).toEqual(ib);
    // offline replay from the confirmed inputs
    const m = createMatch([{ ci: 2 }, { ci: 9 }], { stage: 'templo', items: 2 }, 3);
    const offline = new Map<number, number>();
    for (let f = 0; f < ia[0].length; f++) { if (f % HASH_EVERY === 0 && f > 0) offline.set(f, hashMatch(m)); step(m, [ia[0][f], ia[1][f]]); }
    let checked = 0;
    for (const [f, h] of a.hashes) { expect(b.hashes.get(f)).toBe(h); if (offline.has(f)) { expect(offline.get(f)).toBe(h); checked++; } }
    expect(checked).toBeGreaterThan(20);
    expect(hashMatch(a.m)).toBe(hashMatch(b.m));
  });

  it('four peers with high jitter converge', () => {
    const peers = session(4, 6, 8, 600, 11);
    for (const p of peers) expect(p.m.frame).toBe(600);
    const h0 = hashMatch(peers[0].m);
    for (const p of peers) expect(hashMatch(p.m)).toBe(h0);
    for (const p of peers) for (const [f, h] of peers[0].hashes) if (p.hashes.has(f)) expect(p.hashes.get(f)).toBe(h);
  });

  it('never predicts further than MAX_PREDICT frames', () => {
    const m = createMatch([{ ci: 0 }, { ci: 1 }], {}, 1);
    const rb = new Rollback(m, 0, 2);
    let n = 0;
    while (rb.advance(32639) !== null && n < 100) n++;
    expect(m.frame).toBeLessThanOrEqual(9);
    rb.remote(1, 0, new Array(20).fill(32639));
    expect(rb.advance(32639)).not.toBeNull();
  });

  it('dropped players become neutral input everywhere', () => {
    const m = createMatch([{ ci: 0 }, { ci: 1 }], {}, 1);
    const rb = new Rollback(m, 0, 1);
    rb.drop(1, 0);
    for (let i = 0; i < 50; i++) expect(rb.advance(32639)).not.toBeNull();
    expect(m.frame).toBe(50);
  });

  it('state transport is exact (-0, Infinity)', () => {
    const m = createMatch([{ ci: 3 }, { ci: 4 }], {}, 9) as Match & { odd?: number[] };
    for (let i = 0; i < 200; i++) step(m, [32639, 32639]);
    m.odd = [-0, Infinity, -Infinity];
    const back = decodeState<typeof m>(encodeState(m));
    expect(hashMatch(back)).toBe(hashMatch(m));
    expect(Object.is(back.odd![0], -0)).toBe(true);
  });
});
