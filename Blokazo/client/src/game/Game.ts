// The fight: owns the deterministic match, steps it at a fixed 60 Hz and renders interpolated views.
import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import { createMatch, matchStage, step, type PlayerSetup } from '@shared/sim/match.ts';
import type { Match, Rules, SimEvent } from '@shared/sim/types.ts';
import { S } from '@shared/sim/types.ts';
import { setupRenderer } from '../render/lighting.ts';
import { Post, type Quality } from '../render/post.ts';
import { InputManager, type Device } from '../input/InputManager.ts';
import { Bot, makeBots } from '@shared/ai/index.ts';
import { NEUTRAL } from '@shared/sim/input.ts';
import type { NetClient } from '@shared/net/client.ts';
import { Recorder, type Player as ReplayPlayer, type Replay } from '@shared/replay/replay.ts';
import { CameraRig } from './CameraRig.ts';
import { FighterView } from './FighterView.ts';
import { StageView } from '../stages/StageView.ts';
import { ItemView } from '../fx/Items.ts';
import { DebugView } from './DebugView.ts';
import { Fx } from '../fx/Fx.ts';
import { GameAudio } from '../audio/GameAudio.ts';

export interface GameOptions { players: (PlayerSetup & { device?: Device })[]; rules?: Partial<Rules>; seed?: number; quality?: Quality; /** lower/raise internal resolution and AO to hold 60 fps (quality 'auto') */ adaptive?: boolean }

/** adaptive quality ladder: internal resolution factor × ambient occlusion */
const LADDER: [number, boolean][] = [[1, true], [0.85, true], [0.85, false], [0.7, false], [0.55, false]];

const STEP = 1 / 60;

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly match: Match;
  readonly cam: CameraRig;
  readonly views: FighterView[] = [];
  readonly input: InputManager;
  post: Post | null;
  stageView: StageView;
  items!: ItemView;
  readonly debug = new DebugView();
  fx!: Fx;
  sound: GameAudio;
  private acc = 0;
  private last = 0;
  private raf = 0;
  ready = false;
  paused = false;
  frameInputs: number[] = [];
  /** CPU players (null for humans) */
  bots: (Bot | null)[] = [];
  /** frames during which every input is neutral (pre-match countdown) */
  lockFrames = 0;
  countDone = false;
  /** simulation speed (training) */
  speed = 1;
  /** called after every rendered frame (HUD) */
  onFrame: (() => void) | null = null;
  set shakeMul(v: number) { this.cam.shakeMul = v; }
  set flashMul(v: number) { this.fx.flashMul = v; }
  onEvents: ((ev: SimEvent[]) => void)[] = [];
  /** online rollback driver (null offline) */
  net: NetClient | null = null;
  /** replay playback source (null when live) */
  replay: ReplayPlayer | null = null;
  /** records every frame's inputs for the replay saved at the end */
  recorder: Recorder | null = null;
  /** free camera hook (replays): may move the camera after the rig */
  camOverride: ((cam: THREE.PerspectiveCamera, target: THREE.Vector3) => void) | null = null;
  /** frames simulated (debug/perf) */
  stats = { fps: 0, frames: 0, t: 0, n: 0, level: 0 };
  /** adaptive quality state: seconds below/above target, downgrades per level, base pixel ratio */
  private aq = { on: false, low: 0, high: 0, warm: 2.5, fails: [0, 0, 0, 0, 0], pr: 1 };

  constructor(readonly canvas: HTMLCanvasElement, readonly opts: GameOptions, input?: InputManager) {
    this.input = input ?? new InputManager();
    opts.players.forEach((p, i) => { if (p.device) this.input.devices[i] = p.device; });
    this.match = createMatch(opts.players, opts.rules, opts.seed ?? 1);
    this.bots = makeBots(this.match, opts.seed ?? 1);
    this.recorder = new Recorder(opts.seed ?? 1, opts.rules ?? {}, opts.players.map((p, i) => ({ ci: p.ci, skin: p.skin ?? 0, team: p.team, cpu: p.cpu, name: `P${i + 1}` })));
    this.renderer = setupRenderer(canvas);
    const stage = matchStage(this.match);
    this.cam = new CameraRig(stage);
    this.stageView = new StageView(stage, this.renderer, this.cam, canvas.parentElement ?? undefined);
    this.scene.add(this.stageView.group);
    this.scene.add(this.debug.group);
    if (new URLSearchParams(location.search).has('hitbox')) this.debug.toggle(true);
    addEventListener('keydown', this.onKey);
    this.post = new URLSearchParams(location.search).has('nopost') ? null : new Post(this.renderer, this.scene, this.cam.cam, opts.quality ?? 'alta');
    this.stageView.applyTo(this.scene, this.post);
    for (const f of this.match.fighters) {
      const v = new FighterView(f.slot, f.ci);
      this.views.push(v);
      this.scene.add(v.holder);
    }
    this.fx = new Fx(this.views, this.cam, this.post, stage, canvas.parentElement ?? undefined);
    this.scene.add(this.fx.group);
    this.items = new ItemView(this.fx.particles);
    this.scene.add(this.items.group);
    this.sound = new GameAudio(this.match);
    addEventListener('resize', this.resize);
    this.resize();
    this.aq.pr = this.renderer.getPixelRatio();
    const q = new URLSearchParams(location.search);
    this.aq.on = q.has('adapt') || (!!opts.adaptive && !softwareGpu(this.renderer) && !q.has('lockstep'));
  }

  /** hold 60 fps: drop a rung after 3 s under 50 fps, climb back after 12 s above 58 (a rung that failed twice stays off) */
  private adapt(dt: number) {
    const a = this.aq;
    if (!a.on || document.hidden || dt <= 0) return;
    if (a.warm > 0) { a.warm -= dt; return; }
    const fps = 1 / dt;
    a.low = fps < 50 ? a.low + dt : Math.max(0, a.low - dt * 0.5);
    a.high = fps > 58 ? a.high + dt : 0;
    const lv = this.stats.level;
    if (a.low > 3 && lv < LADDER.length - 1) { a.fails[lv]++; this.setLevel(lv + 1); }
    else if (a.high > 12 && lv > 0 && a.fails[lv - 1] < 2) this.setLevel(lv - 1);
  }
  setLevel(lv: number) {
    const [scale, ao] = LADDER[lv];
    this.stats.level = lv;
    this.aq.low = 0; this.aq.high = 0; this.aq.warm = 1;
    this.renderer.setPixelRatio(this.aq.pr * scale);
    if (this.post?.ao) this.post.ao.enabled = ao;
    this.resize();
  }

  async load(progress?: (p: number, label: string) => void) {
    let n = 0;
    await Promise.all(this.views.map(async (v, i) => {
      await v.load(this.match.fighters[i].skin);
      if (v.skinFx) this.scene.add(v.skinFx.group);
      v.teleport(this.match.fighters[i]);
      progress?.(++n / this.views.length, ROSTER[v.ci].name);
    }));
    this.stageView.prewarm(this.cam.target);
    this.ready = true;
  }

  start() {
    this.last = performance.now();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      this.frame(t);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); removeEventListener('resize', this.resize); removeEventListener('keydown', this.onKey); this.input.dispose(); this.fx.dispose(); this.sound.dispose(); this.stageView.dispose(); }
  private onKey = (e: KeyboardEvent) => { if (e.code === 'F2') { this.debug.toggle(); e.preventDefault(); } };

  readInputs(): number[] {
    if (this.lockFrames > 0) { for (const b of this.bots) b?.think(this.match); return this.match.fighters.map(() => NEUTRAL); }
    return this.match.fighters.map((f, i) => this.bots[i]?.think(this.match) ?? this.input.read(this.input.devices[i] ?? { kind: 'none' }));
  }
  setBot(slot: number, level: number) { this.bots[slot] = level > 0 ? new Bot(slot, level, (this.opts.seed ?? 1) + slot) : null; }
  resetClock() { this.last = performance.now(); this.acc = 0; }

  /** bind to the online rollback driver: the match object is shared, the driver steps it */
  attachNet(net: NetClient) {
    this.net = net;
    this.bots = this.bots.map(() => null);
    this.recorder = null;
    net.attach(this.match);
    net.onSync = () => this.syncViews();
  }
  /** play a replay: the player's match state is mirrored into this game's match */
  attachReplay(p: ReplayPlayer) {
    this.replay = p;
    this.bots = this.bots.map(() => null);
    this.recorder = null;
    Object.assign(this.match, structuredClone(p.m));
    this.syncViews();
  }
  /** after a jump in the state (rollback resync, replay seek): snap the views */
  syncViews() {
    if (this.replay) Object.assign(this.match, structuredClone(this.replay.m));
    for (const v of this.views) { v.capture(this.match.fighters[v.slot]); v.teleport(this.match.fighters[v.slot]); }
  }
  /** the replay of this match so far (null for online/replay games) */
  finishReplay(mode?: string): Replay | null { return this.recorder?.finish(this.match, mode) ?? null; }

  /** advance the simulation by one frame with explicit inputs (used by tests/replays/netcode) */
  tick(inputs: number[]) {
    if (this.lockFrames > 0) this.lockFrames--;
    this.recorder?.push(inputs);
    return this.present(step(this.match, inputs));
  }

  /** one frame of the online/replay drivers; null = no frame this time (waiting for the network) */
  private driverTick(): SimEvent[] | null {
    if (this.net) {
      const local = this.lockFrames > 0 ? NEUTRAL : this.input.read(this.input.devices[this.net.start?.slot ?? 0] ?? { kind: 'any' });
      const ev = this.net.tick(local);
      if (ev && this.lockFrames > 0) this.lockFrames--;
      return ev ? this.present(ev) : null;
    }
    const p = this.replay!;
    if (p.done) return null;
    const { ev } = p.step();
    Object.assign(this.match, p.m);
    return this.present(ev);
  }

  private present(ev: SimEvent[]) {
    for (const v of this.views) v.capture(this.match.fighters[v.slot]);
    for (const e of ev) if (e.k === 'respawn') this.views[e.v].teleport(this.match.fighters[e.v]);
    this.fx.onEvents(ev, this.match);
    this.sound.onEvents(ev, this.match);
    this.stageView.onEvents(ev);
    this.sound.update(this.match);
    for (const cb of this.onEvents) cb(ev);
    return ev;
  }

  /** lockstep (capture/tests): advance n frames with fixed inputs, then render once at 60 Hz */
  advance(n: number, inputs?: number[]) {
    for (let i = 0; i < n; i++) {
      if (this.net || this.replay) this.driverTick();
      else this.tick(inputs ? inputs.map((x, j) => this.bots[j]?.think(this.match) ?? x) : this.readInputs());
      this.input.endFrame();
      this.render(1 / 60, i === n - 1);
    }
  }

  private frame(now: number) {
    const raw = Math.min(0.5, (now - this.last) / 1000);
    let dt = (now - this.last) / 1000;
    this.last = now;
    dt = Math.min(dt, 0.1);
    if (this.ready && !this.paused) {
      this.acc += dt * this.fx.timeScale * this.speed;
      let steps = 0;
      while (this.acc >= STEP && steps < 5) {
        if (this.net || this.replay) {
          const ev = this.driverTick();
          this.input.endFrame();
          if (!ev) { this.acc = Math.min(this.acc, STEP); break; }
        } else {
          this.tick(this.readInputs());
          this.input.endFrame();
        }
        this.acc -= STEP; steps++;
      }
      if (steps === 5) this.acc = 0;
    }
    this.render(dt);
    this.adapt(raw);
    this.onFrame?.();
    this.stats.n++; this.stats.t += dt;
    if (this.stats.t > 1) { this.stats.fps = this.stats.n / this.stats.t; this.stats.n = 0; this.stats.t = 0; }
  }

  render(dt: number, draw = true) {
    const alpha = this.paused ? 1 : this.acc / STEP;
    const m = this.match;
    const targets: { x: number; y: number }[] = [];
    for (const v of this.views) {
      const f = m.fighters[v.slot];
      v.holder.visible = f.st !== S.OUT && !(f.st === S.DEAD);
      v.render(f, alpha, dt, m.frame, nearestOpponent(m, f));
      if (f.st !== S.OUT && f.st !== S.DEAD) targets.push({ x: v.holder.position.x, y: v.holder.position.y });
    }
    this.debug.update(m, matchStage(m));
    this.fx.update(dt, m, alpha);
    this.items.update(m, dt, this.views);
    const size = this.renderer.getSize(new THREE.Vector2());
    this.cam.update(dt, targets, size.x / Math.max(1, size.y));
    this.camOverride?.(this.cam.cam, this.cam.target);
    this.stageView.update(m.frame, dt * this.fx.timeScale, this.cam.target, m);
    if (!draw) return;
    if (this.post) this.post.render(dt);
    else this.renderer.render(this.scene, this.cam.cam);
  }

  resize = () => {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h);
  };
}

function softwareGpu(r: THREE.WebGLRenderer) {
  try {
    const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return /swiftshader|llvmpipe|software/i.test(ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '');
  } catch { return false; }
}

function nearestOpponent(m: Match, f: Match['fighters'][number]) {
  let best: Match['fighters'][number] | null = null, bd = Infinity;
  for (const o of m.fighters) {
    if (o === f || o.st === S.OUT || o.st === S.DEAD || (m.rules.teams && o.team === f.team)) continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
