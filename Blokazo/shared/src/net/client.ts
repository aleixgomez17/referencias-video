// Online client: WebSocket session with the room server + the rollback driver. Runs in the browser
// and in Node ≥ 22 (global WebSocket), so tests exercise exactly the code the game uses.
import { createMatch } from '../sim/match.ts';
import { NEUTRAL } from '../sim/input.ts';
import type { Match, Rules, SimEvent } from '../sim/types.ts';
import { Rollback } from './rollback.ts';
import { NET_VERSION, RECONNECT_GRACE, decodeState, type ClientMsg, type ServerMsg, type LobbyPlayer } from './protocol.ts';

export interface StartInfo { seed: number; rules: Partial<Rules>; players: { ci: number; skin: number; name: string }[]; slot: number; delay: number }
export type NetStatus = 'off' | 'connecting' | 'online' | 'reconnecting' | 'failed';

export class NetClient {
  ws: WebSocket | null = null;
  status: NetStatus = 'off';
  room: Extract<ServerMsg, { t: 'room' }> | null = null;
  start: StartInfo | null = null;
  rb: Rollback | null = null;
  m: Match | null = null;
  rtt = 0;
  /** players currently disconnected (slot → status) */
  peers = new Map<number, 'lost' | 'left'>();
  winner = -2;
  desyncs = 0;
  error = '';
  // callbacks
  onRoom: ((r: NonNullable<NetClient['room']>) => void) | null = null;
  onStart: ((s: StartInfo) => void) | null = null;
  onSync: (() => void) | null = null;
  onPeer: ((slot: number, status: 'lost' | 'back' | 'left') => void) | null = null;
  onError: ((msg: string) => void) | null = null;
  onStatus: ((s: NetStatus) => void) | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private lostAt = 0;
  private closed = false;
  private pendingSync: Extract<ServerMsg, { t: 'sync' }> | null = null;
  private lastInput = NEUTRAL;
  private early: Extract<ServerMsg, { t: 'in' } | { t: 'drop' }>[] = [];

  readonly url: string;
  name: string;
  constructor(url: string, name: string) { this.url = url; this.name = name; }

  connect(): Promise<void> {
    this.closed = false;
    this.setStatus(this.status === 'reconnecting' ? 'reconnecting' : 'connecting');
    return new Promise((res, rej) => {
      let ws: WebSocket;
      try { ws = new WebSocket(this.url); } catch (e) { this.setStatus('failed'); rej(e); return; }
      this.ws = ws;
      ws.onopen = () => {
        this.send({ t: 'hello', v: NET_VERSION, name: this.name, sim: (globalThis as { __BF_SIM__?: string }).__BF_SIM__ });
        if (this.status === 'reconnecting' && this.room) this.send({ t: 'rejoin', code: this.room.code, token: this.room.token });
        this.setStatus('online');
        this.lostAt = 0;
        this.ping();
        this.pingTimer ??= setInterval(() => this.ping(), 1000);
        res();
      };
      ws.onmessage = (e) => { try { this.onMessage(JSON.parse(String(e.data)) as ServerMsg); } catch (err) { console.warn('[net]', err); } };
      ws.onerror = () => { if (this.status === 'connecting') { this.setStatus('failed'); rej(new Error('connect')); } };
      ws.onclose = () => {
        this.ws = null;
        if (this.closed) return;
        if (this.room && (this.start || this.room)) this.reconnect();
        else this.setStatus('failed');
      };
    });
  }

  private reconnect() {
    if (!this.lostAt) this.lostAt = Date.now();
    if (Date.now() - this.lostAt > RECONNECT_GRACE * 1000) { this.setStatus('failed'); this.onError?.('lost'); return; }
    this.setStatus('reconnecting');
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => { this.connect().catch(() => this.reconnect()); }, 800);
  }

  close() {
    this.closed = true;
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.retry) clearTimeout(this.retry);
    this.pingTimer = null;
    try { this.send({ t: 'leave' }); this.ws?.close(); } catch { /* closing anyway */ }
    this.ws = null;
    this.setStatus('off');
  }

  /** simulate a dropped connection (tests / the training menu's “network test”) */
  dropConnection() { this.ws?.close(); }

  private setStatus(s: NetStatus) { if (this.status !== s) { this.status = s; this.onStatus?.(s); } }
  send(msg: ClientMsg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  private ping() { this.send({ t: 'ping', c: performance.now() }); }

  // lobby
  create(rules: Partial<Rules>, max = 2, priv = true) { this.send({ t: 'create', rules, max, priv }); }
  join(code: string) { this.send({ t: 'join', code: code.toUpperCase().trim() }); }
  quick() { this.send({ t: 'quick' }); }
  pick(ci: number, skin: number) { this.send({ t: 'pick', ci, skin }); }
  ready(on: boolean) { this.send({ t: 'ready', on }); }
  stage(id: string) { this.send({ t: 'stage', stage: id }); }

  get players(): LobbyPlayer[] { return this.room?.players ?? []; }

  private onMessage(msg: ServerMsg) {
    switch (msg.t) {
      case 'welcome': return;
      case 'pong': {
        const r = performance.now() - msg.c;
        this.rtt = this.rtt ? this.rtt * 0.8 + r * 0.2 : r;
        this.rb?.setRtt(this.rtt);
        return;
      }
      case 'room': this.room = msg; this.onRoom?.(msg); return;
      case 'start':
        this.start = { seed: msg.seed, rules: msg.rules, players: msg.players, slot: msg.slot, delay: msg.delay };
        this.winner = -2; this.peers.clear(); this.rb = null; this.m = null; this.early = [];
        this.onStart?.(this.start);
        return;
      // inputs/drops that arrive while the match is still loading are queued until attach()
      case 'in': if (this.rb) this.rb.remote(msg.p, msg.f, msg.i); else this.early.push(msg); return;
      case 'drop': if (this.rb) this.rb.drop(msg.slot, msg.from); else this.early.push(msg); this.peers.set(msg.slot, 'left'); return;
      case 'peer':
        if (msg.status === 'back') this.peers.delete(msg.slot); else this.peers.set(msg.slot, msg.status);
        this.onPeer?.(msg.slot, msg.status);
        return;
      case 'desync': this.desyncs++; return;
      case 'sync':
        this.start = { seed: msg.seed, rules: msg.rules, players: msg.players, slot: msg.slot, delay: this.start?.delay ?? 2 };
        if (this.m) this.applySync(msg); else { this.pendingSync = msg; this.onStart?.(this.start); }
        return;
      case 'end': this.winner = msg.winner; return;
      case 'error': this.error = msg.msg; this.onError?.(msg.msg); return;
    }
  }

  /** bind the rollback driver to the match object the renderer uses (same players/rules/seed) */
  attach(m?: Match): Match {
    const s = this.start!;
    this.m = m ?? createMatch(s.players.map((p) => ({ ci: p.ci, skin: p.skin })), s.rules, s.seed);
    this.rb = new Rollback(this.m, s.slot, s.delay);
    if (this.rtt) this.rb.setRtt(this.rtt);
    if (this.pendingSync) { const p = this.pendingSync; this.pendingSync = null; this.applySync(p); }
    for (const e of this.early) { if (e.t === 'in') this.rb!.remote(e.p, e.f, e.i); else this.rb!.drop(e.slot, e.from); }
    this.early = [];
    return this.m;
  }

  private applySync(msg: Extract<ServerMsg, { t: 'sync' }>) {
    const m = this.m!;
    for (const k of Object.keys(m)) delete (m as unknown as Record<string, unknown>)[k];
    Object.assign(m, decodeState<Match>(msg.state));
    this.rb = new Rollback(m, msg.slot, this.rb?.delay ?? 2);
    if (this.rtt) this.rb.setRtt(this.rtt);
    this.rb.seed(0, msg.inputs);
    for (const [slot, st] of this.peers) if (st === 'left') { /* drops are re-sent by the server after a sync */ void slot; }
    // fast-forward through the frames every peer has already confirmed
    let n = 0;
    while (this.rb.m.frame < this.rb.minRemote() && n++ < 3600) this.rb.advance(this.lastInput, (f, i) => this.send({ t: 'in', f, i }));
    this.onSync?.();
  }

  /**
   * One 60 Hz step with the local input: returns presentation events, or null when waiting for
   * remote players (or when time sync asks this peer to hold a frame).
   */
  tick(local: number): SimEvent[] | null {
    const rb = this.rb;
    if (!rb || this.status === 'reconnecting') return null;
    if (rb.shouldSkip()) return null;
    this.lastInput = local;
    const ev = rb.advance(local, (f, i) => this.send({ t: 'in', f, i }));
    for (const h of rb.hashes()) this.send({ t: 'hash', f: h.f, h: h.h });
    return ev;
  }

  /** frames the local game is ahead of the slowest confirmed remote input */
  get lead() { return this.rb ? this.rb.m.frame - this.rb.minRemote() : 0; }
}

/** default server URL: same origin (/ws) when served by the game server, else localhost:2567 */
export function defaultServerUrl(loc?: { protocol: string; host: string; hostname: string; port: string; search: string }): string {
  if (!loc) return 'ws://localhost:2567/ws';
  const q = new URLSearchParams(loc.search).get('server');
  if (q) return q;
  const wsProto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  if (loc.port === '5173' || loc.port === '4173' || loc.protocol === 'file:') return `ws://${loc.hostname || 'localhost'}:2567/ws`;
  return `${wsProto}//${loc.host}/ws`;
}
