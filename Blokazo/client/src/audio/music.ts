// Procedural layered music. Each theme is a style (tempo, mode, progression, timbres, drum feel);
// a seeded generator writes a bass line, pads, arpeggio and a lead motif, and a look-ahead scheduler
// plays them. Intensity (0..1) brings layers in/out live: pads+bass → drums → arpeggio → lead.
import { audio } from './engine.ts';

interface Theme {
  bpm: number; root: number; mode: number[]; prog: number[]; swing?: number;
  bass: OscillatorType; lead: OscillatorType; pad: OscillatorType; arp: OscillatorType;
  drums: 'rock' | 'march' | 'broken' | 'tribal' | 'four' | 'half' | 'none'; bright: number; seed: number;
}
const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], LYD = [0, 2, 4, 6, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10];
export const THEMES: Record<string, Theme> = {
  menu: { bpm: 112, root: 45, mode: DORIAN, prog: [0, 5, 3, 4], bass: 'sawtooth', lead: 'square', pad: 'sawtooth', arp: 'triangle', drums: 'half', bright: 0.6, seed: 3 },
  select: { bpm: 124, root: 47, mode: MINOR, prog: [0, 3, 5, 4], bass: 'sawtooth', lead: 'square', pad: 'sawtooth', arp: 'square', drums: 'four', bright: 0.7, seed: 8 },
  results: { bpm: 96, root: 48, mode: LYD, prog: [0, 4, 5, 3], bass: 'triangle', lead: 'triangle', pad: 'sawtooth', arp: 'sine', drums: 'half', bright: 0.8, seed: 21 },
  forja: { bpm: 138, root: 40, mode: PHRYG, prog: [0, 1, 0, 6], bass: 'sawtooth', lead: 'sawtooth', pad: 'sawtooth', arp: 'square', drums: 'rock', bright: 0.5, seed: 11 },
  picos: { bpm: 128, root: 50, mode: DORIAN, prog: [0, 6, 5, 4], bass: 'triangle', lead: 'triangle', pad: 'sine', arp: 'triangle', drums: 'broken', bright: 0.85, seed: 12 },
  templo: { bpm: 120, root: 45, mode: HARM, prog: [0, 5, 3, 4], bass: 'sawtooth', lead: 'triangle', pad: 'sawtooth', arp: 'triangle', drums: 'tribal', bright: 0.75, seed: 13 },
  catedral: { bpm: 132, root: 38, mode: HARM, prog: [0, 5, 6, 4], bass: 'sawtooth', lead: 'square', pad: 'sawtooth', arp: 'square', drums: 'march', bright: 0.55, seed: 14 },
  dojo: { bpm: 118, root: 50, mode: [0, 2, 3, 7, 8], prog: [0, 3, 4, 2], bass: 'triangle', lead: 'triangle', pad: 'sine', arp: 'triangle', drums: 'tribal', bright: 0.7, seed: 15 },
  arrecife: { bpm: 104, root: 43, mode: DORIAN, prog: [0, 3, 4, 3], bass: 'sine', lead: 'sine', pad: 'triangle', arp: 'sine', drums: 'half', bright: 0.6, swing: 0.12, seed: 16 },
  servidor: { bpm: 140, root: 41, mode: MINOR, prog: [0, 5, 6, 4], bass: 'square', lead: 'square', pad: 'sawtooth', arp: 'square', drums: 'four', bright: 0.9, seed: 17 },
  carpa: { bpm: 150, root: 46, mode: MIXO, prog: [0, 3, 4, 0], bass: 'triangle', lead: 'square', pad: 'triangle', arp: 'square', drums: 'march', bright: 0.9, swing: 0.18, seed: 18 },
  bosque: { bpm: 110, root: 48, mode: LYD, prog: [0, 1, 5, 4], bass: 'triangle', lead: 'triangle', pad: 'sine', arp: 'triangle', drums: 'broken', bright: 0.8, swing: 0.1, seed: 19 },
  estacion: { bpm: 126, root: 42, mode: LYD, prog: [0, 6, 5, 1], bass: 'sawtooth', lead: 'sine', pad: 'sawtooth', arp: 'triangle', drums: 'broken', bright: 0.85, seed: 20 },
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

export class Music {
  private theme: Theme | null = null;
  private name = '';
  private bus: GainNode | null = null;
  private timer = 0;
  private step = 0;
  private next = 0;
  intensity = 0.3;
  private lvl = { drums: 0, arp: 0, lead: 0 };
  private melody: number[] = [];
  private delay: DelayNode | null = null;

  play(name: string) {
    if (this.name === name) return;
    this.name = name;
    audio.onReady(() => this.begin(name));
  }
  private begin(name: string) {
    if (this.name !== name) return;
    const ctx = audio.ctx!;
    this.stopNow(1.2);
    this.theme = THEMES[name] ?? THEMES.menu;
    this.bus = ctx.createGain();
    this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.bus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.5);
    this.bus.connect(audio.music);
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = (60 / this.theme.bpm) * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.32; const dl = ctx.createGain(); dl.gain.value = 0.3;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(dl); dl.connect(this.bus);
    // lead motif: 2 bars of 8ths built from chord tones and passing notes
    const r = rng(this.theme.seed * 7919);
    this.melody = [];
    for (let i = 0; i < 16; i++) this.melody.push(r() < 0.22 ? -1 : [0, 2, 4, 4, 2, 7, 5, 6][Math.floor(r() * 8)] + (r() < 0.2 ? 7 : 0));
    this.step = 0; this.next = ctx.currentTime + 0.1;
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.schedule(), 40);
  }
  stop() { this.name = ''; this.stopNow(0.8); }
  private stopNow(fade: number) {
    clearInterval(this.timer);
    if (this.bus && audio.ctx) { const b = this.bus, t = audio.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0.0001, t + fade); setTimeout(() => b.disconnect(), fade * 1000 + 100); }
    this.bus = null;
  }

  private schedule() {
    const ctx = audio.ctx, th = this.theme;
    if (!ctx || !th || !this.bus) return;
    const k = 0.04;
    this.lvl.drums += ((this.intensity > 0.2 ? 1 : 0) - this.lvl.drums) * k * 3;
    this.lvl.arp += ((this.intensity > 0.45 ? 1 : 0) - this.lvl.arp) * k;
    this.lvl.lead += ((this.intensity > 0.7 ? 1 : 0) - this.lvl.lead) * k;
    const s16 = 60 / th.bpm / 4;
    while (this.next < ctx.currentTime + 0.15) {
      const sw = this.step % 2 === 1 ? (th.swing ?? 0) * s16 : 0;
      this.play16(this.step, this.next + sw, s16);
      this.step = (this.step + 1) % 128;
      this.next += s16;
    }
  }

  private note(deg: number, oct = 0) {
    const th = this.theme!, m = th.mode, n = m.length;
    const o = Math.floor(deg / n), d = ((deg % n) + n) % n;
    return th.root + m[d] + 12 * (o + oct);
  }
  private voice(t: number, dur: number, midi: number, type: OscillatorType, gain: number, cutoff: number, detune = 0, toDelay = 0, attack = 0.005) {
    const ctx = audio.ctx!;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi); o.detune.value = detune;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.35), t + dur); f.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0.0001, t + dur * 0.6, dur * 0.25);
    o.connect(f); f.connect(g); g.connect(this.bus!);
    if (toDelay && this.delay) { const s = ctx.createGain(); s.gain.value = toDelay; g.connect(s); s.connect(this.delay); }
    o.start(t); o.stop(t + dur * 1.6 + 0.1);
  }

  private play16(st: number, t: number, s16: number) {
    const th = this.theme!;
    const bar = Math.floor(st / 16) % 4, beat = st % 16;
    const chord = th.prog[bar];
    const br = th.bright;
    // pad: whole-bar chord, slow attack
    if (beat === 0) for (const [i, d] of [0, 2, 4].entries()) this.voice(t, s16 * 16, this.note(chord + d, i === 0 ? 0 : 0), th.pad, 0.035, 900 + br * 900, i * 7 - 7, 0.15, 0.35);
    // bass: root on 1, fifth/octave pattern
    const bassPat = th.drums === 'march' ? [0, 8] : th.drums === 'four' ? [0, 4, 8, 12] : [0, 3, 6, 10, 12];
    if (bassPat.includes(beat)) this.voice(t, s16 * 2.2, this.note(chord + (beat === 12 ? 4 : 0), -1), th.bass, 0.13, 500 + br * 500);
    // drums
    const dl = this.lvl.drums;
    if (dl > 0.05 && th.drums !== 'none') this.drums(th.drums, beat, t, dl, s16);
    // arpeggio
    if (this.lvl.arp > 0.05 && beat % 2 === 0) {
      const seq = [0, 2, 4, 7, 4, 2, 4, 7];
      this.voice(t, s16 * 1.4, this.note(chord + seq[(beat / 2) % 8], 1), th.arp, 0.045 * this.lvl.arp, 1800 + br * 2500, 0, 0.4);
    }
    // lead motif (answers every other bar)
    if (this.lvl.lead > 0.05 && beat % 2 === 0 && bar % 2 === 1) {
      const m = this.melody[(beat / 2) + (bar === 3 ? 8 : 0)];
      if (m >= 0) this.voice(t, s16 * 2.6, this.note(chord + m, 1), th.lead, 0.06 * this.lvl.lead, 2400 + br * 2000, 4, 0.5, 0.01);
    }
  }

  private drums(style: Theme['drums'], b: number, t: number, lvl: number, s16: number) {
    const o = this.bus!;
    const kick = (g = 1) => { audio.tone(o, t, 0.28, { f0: 150, f1: 42, gain: 0.5 * lvl * g }); };
    const snare = (g = 1) => { audio.noise(o, t, 0.16, { type: 'bandpass', f0: 1800, q: 0.7, gain: 0.22 * lvl * g }); audio.tone(o, t, 0.08, { type: 'triangle', f0: 220, f1: 160, gain: 0.12 * lvl * g }); };
    const hat = (g = 1, open = false) => audio.noise(o, t, open ? 0.18 : 0.04, { type: 'highpass', f0: 7000, gain: 0.07 * lvl * g });
    const tom = (f: number) => audio.tone(o, t, 0.22, { f0: f, f1: f * 0.6, gain: 0.25 * lvl });
    switch (style) {
      case 'rock': if (b === 0 || b === 6 || b === 8 || b === 10) kick(); if (b === 4 || b === 12) snare(); if (b % 2 === 0) hat(); break;
      case 'four': if (b % 4 === 0) kick(); if (b === 4 || b === 12) snare(0.8); if (b % 4 === 2) hat(1.2, true); else if (b % 2) hat(0.6); break;
      case 'march': if (b === 0 || b === 8) kick(); if (b % 4 === 2 || b === 14 || b === 15) snare(b > 13 ? 0.6 : 0.8); if (b % 2 === 0) hat(0.7); break;
      case 'broken': if (b === 0 || b === 7 || b === 10) kick(); if (b === 4 || b === 13) snare(); if (b % 2 === 0 || b === 15) hat(0.8); break;
      case 'tribal': if (b === 0 || b === 3 || b === 8 || b === 11) tom(110); if (b === 6 || b === 14) tom(170); if (b === 4 || b === 12) snare(0.6); if (b % 4 === 2) hat(0.5); break;
      case 'half': if (b === 0 || b === 10) kick(0.8); if (b === 8) snare(0.7); if (b % 4 === 2) hat(0.6); break;
    }
    void s16;
  }
}
export const music = new Music();
