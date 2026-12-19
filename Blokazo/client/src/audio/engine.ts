// Web Audio engine: buses (sfx / voice / music) → master compressor, a generated reverb, and a
// library of procedural sounds. The context is created on the first user gesture (browsers block
// autoplay); before that every call is a silent no-op.
export interface Settings { master: number; music: number; sfx: number; voice: number }
const SETTINGS_KEY = 'brinkfall.audio.v1';

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode; sfx!: GainNode; voice!: GainNode; music!: GainNode; verb!: ConvolverNode; verbSend!: GainNode;
  private noiseBuf!: AudioBuffer;
  settings: Settings = { master: 0.8, music: 0.55, sfx: 0.9, voice: 0.85 };
  private listeners: (() => void)[] = [];

  constructor() {
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')); } catch { /* defaults */ }
    if (typeof window === 'undefined') return;
    const unlock = () => { this.start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); removeEventListener('gamepadconnected', unlock); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock); addEventListener('gamepadconnected', unlock);
  }
  onReady(fn: () => void) { if (this.ctx) fn(); else this.listeners.push(fn); }

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.master = ctx.createGain(); this.master.connect(comp); comp.connect(lim); lim.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.voice = ctx.createGain(); this.music = ctx.createGain();
    for (const g of [this.sfx, this.voice, this.music]) g.connect(this.master);
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.2, 2.6);
    this.verbSend = ctx.createGain(); this.verbSend.gain.value = 0.35;
    this.verbSend.connect(this.verb); this.verb.connect(this.master);
    const n = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
    for (const l of this.listeners) l();
    this.listeners = [];
  }
  apply() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.value = s.master; this.sfx.gain.value = s.sfx; this.voice.gain.value = s.voice; this.music.gain.value = s.music;
  }
  save() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); this.apply(); }

  private impulse(sec: number, decay: number) {
    const ctx = this.ctx!, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  // ---------------------------------------------------------------- building blocks
  get now() { return this.ctx?.currentTime ?? 0; }
  /** output chain: gain → panner → bus (+ reverb send) */
  out(bus: AudioNode, pan = 0, verb = 0.2): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p); p.connect(bus);
    if (verb > 0) { const s = ctx.createGain(); s.gain.value = verb; p.connect(s); s.connect(this.verbSend); }
    return g;
  }
  noise(dest: AudioNode, t: number, dur: number, opts: { type?: BiquadFilterType; f0: number; f1?: number; q?: number; gain: number; attack?: number; rate?: number }) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = opts.rate ?? 1;
    src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = opts.type ?? 'bandpass'; f.Q.value = opts.q ?? 1;
    f.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + dur);
    const g = ctx.createGain();
    env(g.gain, t, opts.attack ?? 0.002, dur, opts.gain);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  tone(dest: AudioNode, t: number, dur: number, opts: { type?: OscillatorType; f0: number; f1?: number; gain: number; attack?: number; curve?: 'exp' | 'lin'; detune?: number }) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1) (opts.curve === 'lin' ? o.frequency.linearRampToValueAtTime(opts.f1, t + dur) : o.frequency.exponentialRampToValueAtTime(Math.max(10, opts.f1), t + dur));
    if (opts.detune) o.detune.value = opts.detune;
    const g = ctx.createGain();
    env(g.gain, t, opts.attack ?? 0.003, dur, opts.gain);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
}

/** attack → exponential decay envelope */
export function env(p: AudioParam, t: number, a: number, dur: number, peak: number) {
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, dur));
}

export const audio = new AudioEngine();
