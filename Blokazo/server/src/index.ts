// BRINKFALL online server: rooms (private codes + quick match), input relay for the rollback
// netcode, authoritative re-simulation of confirmed inputs (desync arbiter), reconnection, and
// static hosting of the built client (client/dist) so a single process serves the whole game.
//
//   PORT=2567 node --experimental-strip-types src/index.ts
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { simHash } from '../../shared/simhash.mjs';
import { createMatch, step, hashMatch } from '../../shared/src/sim/match.ts';
import { STAGES } from '../../shared/src/sim/stage.ts';
import { ROSTER } from '../../shared/src/characters/index.ts';
import { NEUTRAL } from '../../shared/src/sim/input.ts';
import type { Match, Rules } from '../../shared/src/sim/types.ts';
import {
  NET_VERSION, HASH_EVERY, RECONNECT_GRACE, CODE_ALPHABET, isCode, encodeState,
  type ClientMsg, type ServerMsg, type LobbyPlayer,
} from '../../shared/src/net/protocol.ts';

const PORT = Number(process.env.PORT ?? 2567);
const SIM = simHash();
const STATIC = resolve(fileURLToPath(import.meta.url), '../../../client/dist');
const log = (...a: unknown[]) => { if (process.env.QUIET !== '1') console.log(new Date().toISOString().slice(11, 19), ...a); };

interface Client { id: string; ws: WebSocket; name: string; room: Room | null; slot: number; alive: boolean; bad?: boolean }
interface Seat { slot: number; name: string; ci: number; skin: number; ready: boolean; token: string; client: Client | null; lostAt: number }
interface Room {
  code: string; quick: boolean; priv: boolean; max: number; rules: Partial<Rules>;
  seats: Seat[]; state: 'lobby' | 'play' | 'done'; seed: number; created: number;
  m: Match | null; inputs: number[][]; dropFrom: number[];
  srvHash: Map<number, number>; pending: { f: number; h: number; c: Client }[]; ended: boolean;
}

const rooms = new Map<string, Room>();
const stats = { connections: 0, matches: 0, desyncs: 0, resyncs: 0 };

// ------------------------------------------------------------------ helpers
const send = (c: Client | null, msg: ServerMsg) => { if (c && c.ws.readyState === c.ws.OPEN) c.ws.send(JSON.stringify(msg)); };
const broadcast = (r: Room, msg: ServerMsg, except?: Client) => { for (const s of r.seats) if (s.client && s.client !== except) send(s.client, msg); };
const lobbyPlayers = (r: Room): LobbyPlayer[] => r.seats.map((s) => ({ slot: s.slot, name: s.name, ci: s.ci, skin: s.skin, ready: s.ready, online: !!s.client }));
const newCode = () => { let c = ''; do { c = Array.from({ length: 5 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(''); } while (rooms.has(c)); return c; };
const cleanName = (s: unknown) => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 16) || 'Jugador';
const validRules = (r: Partial<Rules> | undefined): Partial<Rules> => {
  const o: Partial<Rules> = {};
  const stage = r?.stage && STAGES.some((s) => s.id === r.stage) ? r.stage : 'forja';
  o.stage = stage;
  o.stocks = Math.max(0, Math.min(9, Math.floor(Number(r?.stocks ?? 3)) || 0));
  o.time = Math.max(0, Math.min(20, Math.floor(Number(r?.time ?? 0)) || 0));
  if (o.stocks === 0 && o.time === 0) o.stocks = 3;
  o.items = Math.max(0, Math.min(3, Math.floor(Number(r?.items ?? 0)) || 0));
  o.events = r?.events !== false;
  return o;
};

function roomMsg(r: Room, s: Seat): ServerMsg {
  return { t: 'room', code: r.code, slot: s.slot, host: r.seats[0] === s, token: s.token, players: lobbyPlayers(r), rules: r.rules, max: r.max, quick: r.quick };
}
function refreshLobby(r: Room) { for (const s of r.seats) send(s.client, roomMsg(r, s)); }

function createRoom(quick: boolean, rules: Partial<Rules>, max: number, priv: boolean): Room {
  const r: Room = {
    code: newCode(), quick, priv, max: Math.max(2, Math.min(4, max | 0)), rules: validRules(rules),
    seats: [], state: 'lobby', seed: 0, created: Date.now(), m: null, inputs: [], dropFrom: [], srvHash: new Map(), pending: [], ended: false,
  };
  rooms.set(r.code, r);
  return r;
}

function seat(r: Room, c: Client): Seat | null {
  if (r.state !== 'lobby' || r.seats.length >= r.max) return null;
  const s: Seat = { slot: r.seats.length, name: c.name, ci: randomInt(ROSTER.length), skin: 0, ready: false, token: randomBytes(12).toString('hex'), client: c, lostAt: 0 };
  r.seats.push(s);
  c.room = r; c.slot = s.slot;
  refreshLobby(r);
  return s;
}

function leave(c: Client) {
  const r = c.room;
  if (!r) return;
  c.room = null;
  const s = r.seats[c.slot];
  if (!s || s.client !== c) return;
  if (r.state === 'lobby') {
    r.seats.splice(c.slot, 1);
    r.seats.forEach((x, i) => { x.slot = i; if (x.client) x.client.slot = i; });
    if (!r.seats.length) rooms.delete(r.code); else refreshLobby(r);
  } else if (r.state === 'play') {
    s.client = null;
    if (r.dropFrom[s.slot] === Infinity) {
      r.dropFrom[s.slot] = r.inputs[s.slot].length;
      broadcast(r, { t: 'drop', slot: s.slot, from: r.dropFrom[s.slot] });
      broadcast(r, { t: 'peer', slot: s.slot, status: 'left' });
      simulate(r);
    }
  }
  if (r.seats.every((x) => !x.client)) rooms.delete(r.code);
}

// ------------------------------------------------------------------ match lifecycle
function maybeStart(r: Room) {
  if (r.state !== 'lobby' || r.seats.length < 2 || !r.seats.every((s) => s.ready && s.client)) return;
  r.state = 'play';
  r.seed = randomInt(1, 2 ** 31);
  r.m = createMatch(r.seats.map((s) => ({ ci: s.ci, skin: s.skin })), r.rules, r.seed);
  r.inputs = r.seats.map(() => []);
  r.dropFrom = r.seats.map(() => Infinity);
  stats.matches++;
  const players = r.seats.map((s) => ({ ci: s.ci, skin: s.skin, name: s.name }));
  for (const s of r.seats) send(s.client, { t: 'start', seed: r.seed, rules: r.rules, players, slot: s.slot, delay: 2 });
  log(`room ${r.code}: start ${players.map((p) => ROSTER[p.ci].id).join(' vs ')} on ${r.rules.stage}`);
}

/** simulate every frame whose inputs are known for all players (the authoritative timeline) */
function simulate(r: Room) {
  const m = r.m;
  if (!m) return;
  for (;;) {
    const f = m.frame, inp: number[] = [];
    if (r.dropFrom.every((d) => f >= d)) return; // nobody left to play
    for (let p = 0; p < r.seats.length; p++) {
      if (f >= r.dropFrom[p]) { inp.push(NEUTRAL); continue; }
      const v = r.inputs[p][f];
      if (v === undefined) return checkPending(r);
      inp.push(v);
    }
    step(m, inp);
    if (m.frame % HASH_EVERY === 0) {
      r.srvHash.set(m.frame, hashMatch(m));
      if (r.srvHash.size > 200) r.srvHash.delete(r.srvHash.keys().next().value!);
    }
    if (m.over && !r.ended) { r.ended = true; broadcast(r, { t: 'end', winner: m.winner }); log(`room ${r.code}: winner ${m.winner}`); }
    if (m.over > 600) { r.state = 'done'; return; }
  }
}

function checkPending(r: Room) {
  r.pending = r.pending.filter(({ f, h, c }) => {
    const sh = r.srvHash.get(f);
    if (sh === undefined) return f > (r.m?.frame ?? 0) - HASH_EVERY * 200;
    if (sh !== h) {
      stats.desyncs++;
      log(`room ${r.code}: desync slot ${c.slot} at frame ${f} — resync`);
      send(c, { t: 'desync', f });
      sync(r, c);
    }
    return false;
  });
}

/** send the authoritative state and every known input after it (reconnection / desync repair) */
function sync(r: Room, c: Client) {
  const m = r.m!;
  stats.resyncs++;
  send(c, {
    t: 'sync', f: m.frame, state: encodeState(m), inputs: r.inputs, seed: r.seed, rules: r.rules,
    players: r.seats.map((s) => ({ ci: s.ci, skin: s.skin, name: s.name })), slot: c.slot,
  });
  r.seats.forEach((s, p) => { if (r.dropFrom[p] !== Infinity) send(c, { t: 'drop', slot: p, from: r.dropFrom[p] }); });
}

/** after a finished match the room returns to its lobby (rematch); absent players are removed */
function backToLobby(r: Room) {
  r.state = 'lobby'; r.m = null; r.inputs = []; r.dropFrom = []; r.srvHash.clear(); r.pending = []; r.ended = false;
  r.seats = r.seats.filter((x) => x.client);
  r.seats.forEach((x, i) => { x.slot = i; x.ready = false; if (x.client) x.client.slot = i; });
  refreshLobby(r);
}

function dropSeat(r: Room, s: Seat) {
  s.lostAt = Date.now();
  broadcast(r, { t: 'peer', slot: s.slot, status: 'lost' });
}

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    if (r.state === 'play') for (const s of r.seats) {
      if (!s.client && s.lostAt && r.dropFrom[s.slot] === Infinity && now - s.lostAt > RECONNECT_GRACE * 1000) {
        r.dropFrom[s.slot] = r.inputs[s.slot].length;
        broadcast(r, { t: 'drop', slot: s.slot, from: r.dropFrom[s.slot] });
        broadcast(r, { t: 'peer', slot: s.slot, status: 'left' });
        simulate(r);
      }
    }
    const humans = r.seats.some((s) => s.client);
    if (!humans && now - r.created > 5000) rooms.delete(r.code);
    if (r.state === 'done' && now - r.created > 3600e3) rooms.delete(r.code);
  }
}, 1000).unref();

// ------------------------------------------------------------------ messages
function onMessage(c: Client, msg: ClientMsg) {
  const r = c.room, s = r?.seats[c.slot];
  switch (msg.t) {
    case 'hello':
      c.name = cleanName(msg.name);
      // a different protocol or simulation build would desync: refuse room access for this client
      if (msg.v !== NET_VERSION || (msg.sim && msg.sim !== SIM)) { c.bad = true; send(c, { t: 'error', msg: 'version' }); log(`client ${c.id}: version mismatch (${msg.v}/${msg.sim})`); }
      return;
    case 'ping': send(c, { t: 'pong', c: msg.c, s: Date.now() }); return;
    case 'create': case 'join': case 'quick': case 'rejoin': if (c.bad) { send(c, { t: 'error', msg: 'version' }); return; } break;
  }
  switch (msg.t) {
    case 'create': {
      leave(c);
      const nr = createRoom(false, msg.rules, msg.max, msg.priv !== false);
      seat(nr, c);
      log(`room ${nr.code}: created by ${c.name}`);
      return;
    }
    case 'join': {
      const code = String(msg.code ?? '').toUpperCase();
      const nr = isCode(code) ? rooms.get(code) : undefined;
      if (!nr) { send(c, { t: 'error', msg: 'noroom' }); return; }
      if (nr === r) return;
      leave(c);
      if (!seat(nr, c)) send(c, { t: 'error', msg: 'full' });
      return;
    }
    case 'quick': {
      leave(c);
      let q = [...rooms.values()].find((x) => x.quick && x.state === 'lobby' && x.seats.length < x.max);
      q ??= createRoom(true, { stocks: 3, time: 0, items: 0, stage: STAGES[randomInt(STAGES.length)].id }, 2, false);
      const st = seat(q, c);
      if (st) st.ready = false;
      return;
    }
    case 'pick':
      if (r && s && r.state !== 'lobby' && r.ended) backToLobby(r);
      if (!r || !s || r.state !== 'lobby') return;
      s.ci = Math.max(0, Math.min(ROSTER.length - 1, msg.ci | 0));
      s.skin = Math.max(0, Math.min(5, msg.skin | 0));
      s.ready = false;
      refreshLobby(r);
      return;
    case 'stage':
      if (!r || !s || r.state !== 'lobby' || c.slot !== 0) return;
      r.rules = validRules({ ...r.rules, stage: msg.stage });
      r.seats.forEach((x) => { x.ready = false; });
      refreshLobby(r);
      return;
    case 'ready':
      if (r && s && r.state !== 'lobby' && r.ended) backToLobby(r);
      if (!r || !s || r.state !== 'lobby') return;
      s.ready = !!msg.on;
      refreshLobby(r);
      maybeStart(r);
      return;
    case 'in': {
      if (!r || !s || r.state === 'lobby' || !r.m) return;
      const arr = Array.isArray(msg.i) ? msg.i.slice(0, 120) : [];
      const have = r.inputs[c.slot].length;
      if (msg.f > have) { send(c, { t: 'error', msg: 'gap' }); return; }
      const fresh = arr.slice(have - msg.f).map((x) => (Number.isInteger(x) && x >= 0 && x < 2 ** 26 ? x : NEUTRAL));
      if (!fresh.length) return;
      r.inputs[c.slot].push(...fresh);
      broadcast(r, { t: 'in', p: c.slot, f: have, i: fresh }, c);
      simulate(r);
      return;
    }
    case 'hash':
      if (!r || !s || !r.m) return;
      r.pending.push({ f: msg.f | 0, h: msg.h >>> 0, c });
      if (r.pending.length > 64) r.pending.shift();
      checkPending(r);
      return;
    case 'rejoin': {
      const nr = rooms.get(String(msg.code ?? '').toUpperCase());
      const st = nr?.seats.find((x) => x.token === msg.token);
      if (!nr || !st) { send(c, { t: 'error', msg: 'norejoin' }); return; }
      if (st.client && st.client !== c) { st.client.room = null; st.client.ws.close(); }
      st.client = c; st.lostAt = 0; c.room = nr; c.slot = st.slot; c.name = st.name;
      if (nr.state === 'lobby') { refreshLobby(nr); return; }
      if (nr.dropFrom[st.slot] !== Infinity) { send(c, { t: 'error', msg: 'dropped' }); return; }
      send(c, roomMsg(nr, st));
      sync(nr, c);
      broadcast(nr, { t: 'peer', slot: st.slot, status: 'back' }, c);
      log(`room ${nr.code}: slot ${st.slot} reconnected`);
      return;
    }
    case 'leave': leave(c); return;
  }
}

// ------------------------------------------------------------------ http + static client
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };

async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify({ name: 'brinkfall', v: NET_VERSION, sim: SIM, rooms: rooms.size, ...stats }));
    return;
  }
  let p = normalize(join(STATIC, decodeURIComponent(url.pathname)));
  if (!p.startsWith(STATIC)) { res.writeHead(403); res.end(); return; }
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); } catch { p = join(STATIC, 'index.html'); }
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream', 'cache-control': p.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('BRINKFALL server is running. Build the client (npm run build) to serve the game from here.');
  }
}

const http = createServer((req, res) => { void serveStatic(req, res); });
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', (ws) => {
  stats.connections++;
  const c: Client = { id: randomBytes(6).toString('hex'), ws, name: 'Jugador', room: null, slot: -1, alive: true };
  send(c, { t: 'welcome', v: NET_VERSION, id: c.id });
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', (data) => {
    let msg: ClientMsg;
    try { msg = JSON.parse(String(data)) as ClientMsg; } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    try { onMessage(c, msg); } catch (e) { log('error', e); }
  });
  ws.on('close', () => {
    const r = c.room;
    if (r && r.state === 'play') { const s = r.seats[c.slot]; if (s?.client === c) { s.client = null; dropSeat(r, s); } c.room = null; }
    else leave(c);
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    const c = [...rooms.values()].flatMap((r) => r.seats).find((s) => s.client?.ws === ws)?.client;
    if (c && !c.alive) { ws.terminate(); continue; }
    if (c) c.alive = false;
    ws.ping();
  }
}, 15000).unref();

http.listen(PORT, () => log(`BRINKFALL server on :${PORT} (ws path /ws, static ${STATIC})`));

export { rooms, http };
