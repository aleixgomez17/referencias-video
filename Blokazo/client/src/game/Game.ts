// The fight: owns the deterministic match, steps it at a fixed 60 Hz and renders interpolated views.
import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import { createMatch, matchStage, step, type PlayerSetup } from '@shared/sim/match.ts';
import type { Match, Rules, SimEvent } from '@shared/sim/types.ts';
import { S } from '@shared/sim/types.ts';
import { setupRenderer } from '../render/lighting.ts';
import { Post, type Quality } from '../render/post.ts';
import { InputManager, type Device } from '../input/InputManager.ts';
import { makeBots, type Bot } from '@shared/ai/index.ts';
import { CameraRig } from './CameraRig.ts';
import { FighterView } from './FighterView.ts';
import { StageView } from '../stages/StageView.ts';
import { ItemView } from '../fx/Items.ts';
import { DebugView } from './DebugView.ts';
import { Fx } from '../fx/Fx.ts';
import { GameAudio } from '../audio/GameAudio.ts';

export interface GameOptions { players: (PlayerSetup & { device?: Device })[]; rules?: Partial<Rules>; seed?: number; quality?: Quality }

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
  onEvents: ((ev: SimEvent[]) => void)[] = [];
  /** frames simulated (debug/perf) */
  stats = { fps: 0, frames: 0, t: 0, n: 0 };

  constructor(readonly canvas: HTMLCanvasElement, readonly opts: GameOptions, input?: InputManager) {
    this.input = input ?? new InputManager();
    opts.players.forEach((p, i) => { if (p.device) this.input.devices[i] = p.device; });
    this.match = createMatch(opts.players, opts.rules, opts.seed ?? 1);
    this.bots = makeBots(this.match, opts.seed ?? 1);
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
  }

  async load(progress?: (p: number, label: string) => void) {
    let n = 0;
    await Promise.all(this.views.map(async (v, i) => {
      await v.load(this.match.fighters[i].skin);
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
    return this.match.fighters.map((f, i) => this.bots[i]?.think(this.match) ?? this.input.read(this.input.devices[i] ?? { kind: 'none' }));
  }

  /** advance the simulation by one frame with explicit inputs (used by tests/replays/netcode) */
  tick(inputs: number[]) {
    const ev = step(this.match, inputs);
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
      this.tick(inputs ? inputs.map((x, j) => this.bots[j]?.think(this.match) ?? x) : this.readInputs());
      this.input.endFrame();
      this.render(1 / 60, i === n - 1);
    }
  }

  private frame(now: number) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    dt = Math.min(dt, 0.1);
    if (this.ready && !this.paused) {
      this.acc += dt * this.fx.timeScale;
      let steps = 0;
      while (this.acc >= STEP && steps < 5) {
        this.tick(this.readInputs());
        this.input.endFrame();
        this.acc -= STEP; steps++;
      }
      if (steps === 5) this.acc = 0;
    }
    this.render(dt);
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

function nearestOpponent(m: Match, f: Match['fighters'][number]) {
  let best: Match['fighters'][number] | null = null, bd = Infinity;
  for (const o of m.fighters) {
    if (o === f || o.st === S.OUT || o.st === S.DEAD || (m.rules.teams && o.team === f.team)) continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
