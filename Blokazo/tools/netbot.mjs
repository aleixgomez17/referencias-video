// Online sparring partner: connects to the room server, joins quick match (or a room code), picks a
// fighter, readies up and plays with a CPU brain through the same rollback client the game uses.
//   node --experimental-strip-types tools/netbot.mjs [--url=ws://localhost:2567/ws] [--code=ABCDE] [--char=kometa] [--level=7] [--matches=1]
globalThis.__BF_SIM__ = (await import('../shared/simhash.mjs')).simHash();
const { NetClient } = await import('../shared/src/net/client.ts');
const { makeBots } = await import('../shared/src/ai/index.ts');
const { createMatch } = await import('../shared/src/sim/match.ts');
const { ROSTER } = await import('../shared/src/characters/index.ts');
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const net = new NetClient(opt('url', 'ws://localhost:2567/ws'), opt('name', 'Sparring'));
const ci = Math.max(0, ROSTER.findIndex((c) => c.id === opt('char', 'kometa')));
let left = Number(opt('matches', 1));
await net.connect();
console.log('[netbot] connected');
let picked = false, readyAt = 0;
net.onRoom = (r) => {
  const me = r.players[r.slot];
  if (!picked) { picked = true; net.pick(ci, Number(opt('skin', 3))); return; }
  // ready up once someone else is in the room (again after a rematch or a stage change)
  const others = r.players.some((p) => p.slot !== r.slot);
  if (others && me && !me.ready && me.ci === ci && Date.now() - readyAt > 1000) { readyAt = Date.now(); net.ready(true); }
};
net.onError = (m) => console.log('[netbot] error', m);
net.onStart = (st) => {
  console.log('[netbot] start', st.players.map((p) => ROSTER[p.ci].id).join(' vs '), 'slot', st.slot);
  const m = net.attach();
  const bot = makeBots(createMatch(st.players.map((p, i) => ({ ci: p.ci, cpu: i === st.slot ? Number(opt('level', 7)) : 0 })), st.rules, 1), 9)[st.slot];
  const t = setInterval(() => {
    net.tick(bot.think(m));
    if (m.over > 120 || net.winner > -2) {
      clearInterval(t);
      console.log('[netbot] end, winner', m.winner, 'frame', m.frame, 'rollbacks', net.rb.stats.rollbacks, 'max', net.rb.stats.maxDepth);
      if (--left <= 0) { net.close(); process.exit(0); }
    }
  }, 1000 / 60);
};
if (opt('code', '')) net.join(opt('code', '')); else net.quick();
