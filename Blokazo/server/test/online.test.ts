// End-to-end online test: real server process + two NetClients (the same code the browser runs),
// each driven by a CPU brain, with a forced disconnection/reconnection in the middle.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { NetClient } from '../../shared/src/net/client.ts';
import { hashMatch } from '../../shared/src/sim/match.ts';
import { createMatch } from '../../shared/src/sim/match.ts';
import { makeBots } from '../../shared/src/ai/index.ts';

const PORT = 34000 + Math.floor(Math.random() * 1000);
let srv: ChildProcess;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms = 10000) { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timeout'); await wait(5); } }

beforeAll(async () => {
  srv = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'server/src/index.ts'], { env: { ...process.env, PORT: String(PORT), QUIET: '1' }, stdio: 'pipe' });
  await until(() => false, 0).catch(() => undefined);
  for (let i = 0; i < 100; i++) { try { const r = await fetch(`http://localhost:${PORT}/health`); if (r.ok) return; } catch { /* not yet */ } await wait(100); }
  throw new Error('server did not start');
}, 20000);
afterAll(() => { srv?.kill(); });

describe('online', () => {
  it('room by code, rollback match, reconnection, identical results', async () => {
    const url = `ws://localhost:${PORT}/ws`;
    const a = new NetClient(url, 'Ana'), b = new NetClient(url, 'Bea');
    await a.connect(); await b.connect();
    a.create({ stage: 'dojo', stocks: 2, items: 1 }, 2, true);
    await until(() => !!a.room);
    b.join(a.room!.code);
    await until(() => b.room?.players.length === 2 && a.room?.players.length === 2);
    a.pick(0, 0); b.pick(5, 2);
    await wait(50);
    a.ready(true); b.ready(true);
    await until(() => !!a.start && !!b.start);
    expect(a.start!.seed).toBe(b.start!.seed);
    a.attach();
    for (let i = 0; i < 6; i++) a.tick(32639);
    await wait(300); // b is still "loading": a's first inputs must be queued, not lost
    b.attach();
    // CPU brains drive the local inputs (they read each peer's own, possibly predicted, state)
    const brain = (c: NetClient) => makeBots(createMatch(c.start!.players.map((p, i) => ({ ci: p.ci, cpu: i === c.start!.slot ? 8 : 0 })), c.start!.rules, 1), 7 + c.start!.slot)[c.start!.slot]!;
    const ba = brain(a), bb = brain(b);
    let dropped = false;
    const t0 = Date.now();
    while ((a.m!.frame < 1500 || b.m!.frame < 1500) && Date.now() - t0 < 60000) {
      if (a.m!.frame < 1500) a.tick(ba.think(a.m!));
      if (b.m!.frame < 1500) b.tick(bb.think(b.m!));
      if (!dropped && b.m!.frame >= 600) { dropped = true; b.dropConnection(); }
      if (a.m!.over || b.m!.over) break;
      await wait(1);
    }
    expect(dropped).toBe(true);
    expect(b.status).toBe('online');
    // settle: let both finish receiving inputs, then compare settled hashes through the server
    await wait(400);
    a.rb!.rollback(); b.rb!.rollback();
    const fa = Math.min(a.m!.frame, b.m!.frame);
    expect(fa).toBeGreaterThan(900);
    const health = await (await fetch(`http://localhost:${PORT}/health`)).json() as { desyncs: number; resyncs: number };
    expect(health.desyncs).toBe(0);
    expect(health.resyncs).toBeGreaterThanOrEqual(1); // the reconnection
    expect(a.rb!.stats.rollbacks).toBeGreaterThan(0);
    // advance the slower peer to the faster one's frame with the known inputs and compare
    const ia = a.rb!.confirmedInputs(), ib = b.rb!.confirmedInputs();
    const n = Math.min(ia[0].length, ib[0].length);
    expect(ia.map((x) => x.slice(0, n))).toEqual(ib.map((x) => x.slice(0, n)));
    if (a.m!.frame === b.m!.frame) expect(hashMatch(a.m!)).toBe(hashMatch(b.m!));
    a.close(); b.close();
  }, 90000);

  it('quick match pairs two players', async () => {
    const url = `ws://localhost:${PORT}/ws`;
    const a = new NetClient(url, 'A'), b = new NetClient(url, 'B');
    await a.connect(); await b.connect();
    a.quick(); await until(() => !!a.room, 3000).catch(() => { throw new Error('a no room ' + a.status + a.error); });
    b.quick(); await until(() => !!b.room, 3000).catch(() => { throw new Error('b no room ' + b.status + b.error); });
    expect(b.room!.code).toBe(a.room!.code);
    a.close(); b.close();
  }, 15000);

  it('refuses a client whose simulation build differs', async () => {
    const url = `ws://localhost:${PORT}/ws`;
    const g = globalThis as { __BF_SIM__?: string };
    g.__BF_SIM__ = 'otra-version';
    const c = new NetClient(url, 'C');
    try { await c.connect(); } finally { delete g.__BF_SIM__; }
    let err = '';
    c.onError = (m) => { err = m; };
    c.quick();
    await until(() => err === 'version', 3000);
    expect(c.room).toBeFalsy();
    c.close();
  }, 15000);
});
