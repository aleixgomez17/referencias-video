import { describe, it, expect } from 'vitest';
import { Recorder, Player, seek, encodeTrack, decodeTrack } from '../src/replay/replay.ts';
import { createMatch, step, hashMatch } from '../src/sim/match.ts';
import { makeBots } from '../src/ai/index.ts';

describe('replays', () => {
  it('RLE track codec round-trips', () => {
    const t = [32639, 32639, 32639, 5, 2 ** 25 + 77, 2 ** 25 + 77, 0, 32639];
    expect(decodeTrack(encodeTrack(t))).toEqual(t);
  });
  it('a recorded 4-CPU match plays back bit-identically and is compact', () => {
    const players = [0, 4, 8, 12].map((ci, i) => ({ ci, skin: i, name: 'P' + i, cpu: 6 }));
    const rules = { stage: 'arrecife', items: 2, stocks: 2 };
    const m = createMatch(players, rules, 77);
    const bots = makeBots(m, 77);
    const rec = new Recorder(77, rules, players);
    for (let f = 0; f < 3600 && !(m.over > 60); f++) { const inp = bots.map((b) => b!.think(m)); rec.push(inp); step(m, inp); }
    const r = rec.finish(m, 'versus');
    const size = JSON.stringify(r).length;
    expect(size).toBeLessThan(40000);
    expect(new Player(r).verify()).toBe(true);
    const mid = seek(r, 1000);
    expect(mid.m.frame).toBe(1000);
    // tampering is detected
    const bad = { ...r, data: [...r.data] }; bad.data[1] = encodeTrack(decodeTrack(r.data[1]).map((x, i) => (i >= 200 && i < 2400 ? x ^ (1 << 17) : x)));
    expect(new Player(bad).verify()).toBe(false);
    expect(hashMatch(m)).toBe(r.hash);
  });
});
