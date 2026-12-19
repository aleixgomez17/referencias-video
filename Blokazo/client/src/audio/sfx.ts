// Procedural sound effects. Every impact layers a low "body" thump, a material-coloured transient
// and a noise crack scaled by knockback; swishes are swept band-passed noise; voices are formant
// grunts pitched by the character's voice data.
import type { CharacterDef } from '@shared/characters/types.ts';
import { audio } from './engine.ts';

export type Material = 'flesh' | 'metal' | 'stone' | 'energy' | 'wood' | 'water';

export function materialOf(c: CharacterDef): Material {
  const w = c.body.weapon, e = c.element;
  if (w === 'katana' || w === 'rapier' || w === 'blades' || w === 'daggers' || w === 'lance' || w === 'wrench' || w === 'anchor' || /mercurio/.test(e)) return 'metal';
  if (w === 'hammer' || w === 'axe' || /impacto|gravedad/.test(e)) return 'stone';
  if (w === 'staff' || w === 'spear') return 'wood';
  if (/agua|tinta/.test(e)) return 'water';
  if (w === 'tome' || /luz|estrella|datos|ilusi|sombra|abismo|rayo|sonido/.test(e)) return 'energy';
  return 'flesh';
}

const ready = () => !!audio.ctx;

export function hit(power: number, mat: Material, pan = 0, smash = false) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.18 + power * 0.25);
  const p = Math.min(1, power);
  // body thump
  audio.tone(o, t, 0.12 + p * 0.25, { f0: 140 + p * 40, f1: 38, gain: 0.55 + p * 0.5 });
  // crack
  audio.noise(o, t, 0.05 + p * 0.12, { type: 'highpass', f0: 1800, f1: 600, gain: 0.35 + p * 0.45 });
  audio.noise(o, t, 0.15 + p * 0.3, { type: 'lowpass', f0: 2400, f1: 150, q: 0.7, gain: 0.25 + p * 0.5 });
  switch (mat) {
    case 'metal':
      for (const f of [1460, 2310, 3170]) audio.tone(o, t, 0.25 + p * 0.5, { type: 'triangle', f0: f * (0.9 + p * 0.2), gain: 0.06 + p * 0.06 });
      audio.noise(o, t, 0.08, { type: 'bandpass', f0: 5200, q: 3, gain: 0.3 }); break;
    case 'stone': audio.noise(o, t, 0.25 + p * 0.3, { type: 'bandpass', f0: 420, f1: 120, q: 1.4, gain: 0.5 + p * 0.3 }); audio.tone(o, t, 0.3, { f0: 70, f1: 30, gain: 0.4 * p }); break;
    case 'energy': audio.tone(o, t, 0.2 + p * 0.3, { type: 'sawtooth', f0: 900 + p * 600, f1: 120, gain: 0.12 + p * 0.1 }); audio.noise(o, t, 0.2, { type: 'bandpass', f0: 3000, f1: 900, q: 4, gain: 0.2 }); break;
    case 'wood': audio.tone(o, t, 0.08, { type: 'triangle', f0: 520, f1: 300, gain: 0.3 }); break;
    case 'water': audio.noise(o, t, 0.3, { type: 'bandpass', f0: 1200, f1: 300, q: 2, gain: 0.35 }); audio.tone(o, t + 0.02, 0.12, { f0: 600, f1: 1400, gain: 0.12 }); break;
    default: audio.noise(o, t, 0.1, { type: 'bandpass', f0: 900, f1: 300, q: 1.5, gain: 0.35 });
  }
  if (smash || p > 0.8) { audio.tone(o, t, 0.6, { f0: 60, f1: 25, gain: 0.6 }); audio.noise(o, t + 0.01, 0.5, { type: 'lowpass', f0: 900, f1: 60, gain: 0.4 }); }
}

export function shieldHit(power: number, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.3);
  audio.tone(o, t, 0.25, { type: 'sine', f0: 1320, f1: 1250, gain: 0.18 + power * 0.1 });
  audio.tone(o, t, 0.2, { type: 'sine', f0: 1980, gain: 0.08 });
  audio.noise(o, t, 0.06, { type: 'highpass', f0: 3000, gain: 0.2 });
}
export function parry(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.6);
  for (const [i, f] of [1568, 2093, 3136].entries()) audio.tone(o, t + i * 0.025, 0.7, { type: 'sine', f0: f, gain: 0.16 });
  audio.noise(o, t, 0.12, { type: 'highpass', f0: 5000, gain: 0.25 });
}
export function clank(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.4);
  for (const f of [987, 1567, 2489]) audio.tone(o, t, 0.4, { type: 'square', f0: f, gain: 0.05 });
  audio.noise(o, t, 0.08, { type: 'bandpass', f0: 4000, q: 2, gain: 0.4 });
}
export function shieldBreak(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.5);
  for (let i = 0; i < 6; i++) audio.tone(o, t + i * 0.03, 0.35, { type: 'triangle', f0: 1800 + Math.random() * 2400, gain: 0.08 });
  audio.noise(o, t, 0.5, { type: 'highpass', f0: 2500, f1: 800, gain: 0.4 });
  audio.tone(o, t, 0.5, { f0: 300, f1: 60, gain: 0.4 });
}
export function swish(weight: number, speed = 1, pan = 0, armed = true) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.1);
  const d = 0.1 + weight * 0.14;
  audio.noise(o, t, d, { type: 'bandpass', f0: (armed ? 900 : 600) * speed, f1: (armed ? 3200 : 1700) * speed, q: armed ? 2.2 : 1.2, gain: 0.18 + weight * 0.12, attack: d * 0.4 });
}
export function jump(air: boolean, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.05);
  audio.noise(o, t, 0.14, { type: 'bandpass', f0: air ? 700 : 400, f1: air ? 2400 : 1500, q: 1, gain: 0.14, attack: 0.04 });
  if (air) audio.tone(o, t, 0.12, { type: 'sine', f0: 380, f1: 760, gain: 0.05 });
}
export function land(weight: number, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.05);
  audio.tone(o, t, 0.12 + weight * 0.12, { f0: 110 - weight * 40, f1: 40, gain: 0.25 + weight * 0.3 });
  audio.noise(o, t, 0.1, { type: 'lowpass', f0: 1200, f1: 200, gain: 0.15 + weight * 0.1 });
}
export function step(weight: number, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0);
  audio.noise(o, t, 0.05, { type: 'bandpass', f0: 500 - weight * 200, q: 1.5, gain: 0.05 + weight * 0.06 });
}
export function ledge(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.1);
  audio.noise(o, t, 0.06, { type: 'bandpass', f0: 1800, q: 3, gain: 0.15 });
}
export function ko(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.8);
  audio.tone(o, t, 1.6, { f0: 90, f1: 22, gain: 0.9 });
  audio.noise(o, t, 1.4, { type: 'lowpass', f0: 3000, f1: 80, gain: 0.7 });
  audio.noise(o, t + 0.05, 0.9, { type: 'bandpass', f0: 6000, f1: 1500, q: 0.8, gain: 0.35 });
  for (let i = 0; i < 3; i++) audio.tone(o, t + 0.08 + i * 0.06, 1.0, { type: 'sawtooth', f0: 220 * (i + 1), f1: 55, gain: 0.08 });
}
export function charge(level: number, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.2);
  audio.tone(o, t, 0.09, { type: 'sawtooth', f0: 180 + level * 500, gain: 0.04 });
}
export function respawn() {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, 0, 0.7);
  for (const [i, f] of [523, 659, 784, 1046].entries()) audio.tone(o, t + i * 0.06, 0.6, { type: 'triangle', f0: f, gain: 0.08 });
}

// ---------------------------------------------------------------- UI
export function ui(kind: 'move' | 'ok' | 'back' | 'error' | 'coin' | 'reveal' | 'rare') {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, 0, kind === 'reveal' || kind === 'rare' ? 0.6 : 0.1);
  switch (kind) {
    case 'move': audio.tone(o, t, 0.05, { type: 'triangle', f0: 880, gain: 0.07 }); break;
    case 'ok': audio.tone(o, t, 0.12, { type: 'triangle', f0: 660, f1: 990, gain: 0.12 }); audio.tone(o, t + 0.05, 0.15, { type: 'triangle', f0: 1320, gain: 0.08 }); break;
    case 'back': audio.tone(o, t, 0.12, { type: 'triangle', f0: 700, f1: 420, gain: 0.1 }); break;
    case 'error': audio.tone(o, t, 0.18, { type: 'square', f0: 140, gain: 0.08 }); break;
    case 'coin': for (const [i, f] of [1318, 1760].entries()) audio.tone(o, t + i * 0.07, 0.3, { type: 'square', f0: f, gain: 0.05 }); break;
    case 'reveal': audio.noise(o, t, 1.2, { type: 'bandpass', f0: 300, f1: 6000, q: 2, gain: 0.25, attack: 1 }); break;
    case 'rare': for (const [i, f] of [523, 659, 784, 1046, 1318].entries()) audio.tone(o, t + i * 0.08, 1.2, { type: 'triangle', f0: f, gain: 0.1 }); break;
  }
}

// ---------------------------------------------------------------- voices
const VOWELS: Record<string, [number, number, number]> = { a: [800, 1200, 2500], e: [500, 1900, 2600], o: [500, 900, 2400], u: [350, 800, 2300], i: [300, 2200, 3000] };
/** a short formant grunt: effort (attack), hurt, big hurt, KO scream, taunt */
export function voice(c: CharacterDef, kind: 'effort' | 'hurt' | 'bighurt' | 'ko' | 'taunt', pan = 0) {
  if (!ready()) return;
  const ctx = audio.ctx!;
  const t = audio.now, o = audio.out(audio.voice, pan, 0.25);
  const base = 90 + c.voice.pitch * 160;
  const dur = kind === 'effort' ? 0.16 : kind === 'hurt' ? 0.2 : kind === 'taunt' ? 0.45 : 0.55;
  const vowel = VOWELS[kind === 'effort' ? (Math.random() < 0.5 ? 'a' : 'o') : kind === 'taunt' ? 'a' : Math.random() < 0.5 ? 'a' : 'u'];
  const src = ctx.createOscillator();
  src.type = c.voice.timbre === 'metal' || c.voice.timbre === 'ruido' ? 'square' : 'sawtooth';
  const f0 = base * (kind === 'hurt' || kind === 'bighurt' ? 1.25 : kind === 'ko' ? 1.4 : 1);
  src.frequency.setValueAtTime(f0, t);
  src.frequency.linearRampToValueAtTime(f0 * (kind === 'effort' ? 0.85 : kind === 'ko' ? 0.6 : 0.8), t + dur);
  const vib = ctx.createOscillator(); vib.frequency.value = 6; const vg = ctx.createGain(); vg.gain.value = f0 * 0.02; vib.connect(vg); vg.connect(src.frequency);
  const g = ctx.createGain();
  const peak = kind === 'effort' ? 0.22 : kind === 'ko' ? 0.35 : 0.28;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const mix = ctx.createGain(); mix.gain.value = 1;
  for (const [i, F] of vowel.entries()) {
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = F * (c.voice.timbre === 'agudo' ? 1.15 : c.voice.timbre === 'grave' ? 0.88 : 1); f.Q.value = 8 + i * 4;
    const fg = ctx.createGain(); fg.gain.value = [1, 0.6, 0.25][i] * 3;
    src.connect(f); f.connect(fg); fg.connect(mix);
  }
  // breath
  audio.noise(o, t, dur, { type: 'bandpass', f0: 1500, q: 0.8, gain: c.voice.timbre === 'ruido' ? 0.12 : 0.04 });
  if (c.voice.timbre === 'metal') { const ring = ctx.createOscillator(); ring.frequency.value = 70; const rg = ctx.createGain(); rg.gain.value = 0.5; ring.connect(rg.gain); ring.start(t); ring.stop(t + dur); mix.connect(rg); rg.connect(g); }
  else if (c.voice.timbre === 'burbuja') { const lfo = ctx.createOscillator(); lfo.frequency.value = 22; const lg = ctx.createGain(); lg.gain.value = 0.5; lfo.connect(lg.gain); lfo.start(t); lfo.stop(t + dur); mix.connect(lg); lg.connect(g); }
  else mix.connect(g);
  g.connect(o);
  src.start(t); src.stop(t + dur + 0.05); vib.start(t); vib.stop(t + dur + 0.05);
}

// ---------------------------------------------------------------- announcer
const LINES: Record<string, string> = { three: 'Tres', two: 'Dos', one: 'Uno', go: '¡Al borde!', game: '¡Partida!', ko: '¡Fuera!', time: '¡Tiempo!', sudden: '¡Muerte súbita!', choose: 'Elige a tu luchador', winner: 'Gana', ready: '¿Listos?' };
/** Announcer: a synthesized stinger plus the line through speech synthesis (Spanish voice when available). */
export function announce(key: keyof typeof LINES | string, extra = '') {
  if (ready()) {
    const t = audio.now, o = audio.out(audio.voice, 0, 0.6);
    const go = key === 'go' || key === 'game';
    audio.tone(o, t, go ? 0.9 : 0.3, { type: 'sawtooth', f0: go ? 110 : 220, f1: go ? 55 : 200, gain: go ? 0.18 : 0.08 });
    audio.noise(o, t, go ? 0.8 : 0.25, { type: 'bandpass', f0: 400, f1: 3000, q: 1, gain: go ? 0.2 : 0.06 });
  }
  if (typeof speechSynthesis === 'undefined' || !audio.ctx) return;
  try {
    const u = new SpeechSynthesisUtterance(((LINES[key] ?? key) + ' ' + extra).trim());
    u.lang = 'es-ES'; u.rate = 0.92; u.pitch = 0.55; u.volume = audio.settings.voice * audio.settings.master;
    const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('es'));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* speech not available */ }
}

// ---------------------------------------------------------------- specials
export function boom(size = 1, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.4);
  audio.tone(o, t, 0.5 + size * 0.3, { f0: 110, f1: 30, gain: 0.6 + size * 0.2 });
  audio.noise(o, t, 0.7 + size * 0.3, { type: 'lowpass', f0: 3000, f1: 120, q: 0.6, gain: 0.55 });
  audio.noise(o, t, 0.12, { type: 'highpass', f0: 2500, gain: 0.3 });
}
export function shoot(kind: string, pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.25);
  switch (kind) {
    case 'beam': case 'plasma': audio.tone(o, t, 0.3, { type: 'sawtooth', f0: 900, f1: 220, gain: 0.12 }); audio.noise(o, t, 0.25, { type: 'bandpass', f0: 3000, f1: 800, q: 2, gain: 0.12 }); break;
    case 'bomb': case 'cannon': case 'potion': case 'seed': audio.tone(o, t, 0.12, { f0: 180, f1: 70, gain: 0.35 }); audio.noise(o, t, 0.15, { type: 'bandpass', f0: 600, q: 1, gain: 0.2 }); break;
    case 'wave': audio.tone(o, t, 0.35, { type: 'triangle', f0: 220, f1: 330, gain: 0.18 }); audio.tone(o, t, 0.35, { type: 'triangle', f0: 277, f1: 415, gain: 0.12 }); break;
    case 'card': case 'shard': case 'spines': case 'scale': case 'rivet': audio.noise(o, t, 0.1, { type: 'bandpass', f0: 5000, f1: 2500, q: 3, gain: 0.18 }); break;
    case 'star': case 'orb': case 'moth': case 'lantern': audio.tone(o, t, 0.25, { type: 'sine', f0: 1320, f1: 1760, gain: 0.08 }); audio.tone(o, t + 0.05, 0.2, { type: 'sine', f0: 1980, gain: 0.05 }); break;
    default: audio.noise(o, t, 0.18, { type: 'bandpass', f0: 1200, f1: 2600, q: 1.5, gain: 0.15 });
  }
}
export function magic(kind: 'teleport' | 'reflect' | 'counter' | 'freeze' | 'heal' | 'glitch' | 'note' | 'tempo' | 'vanish' | 'block' | 'overheat', pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.35);
  switch (kind) {
    case 'teleport': audio.tone(o, t, 0.22, { type: 'sine', f0: 300, f1: 1800, gain: 0.16 }); audio.noise(o, t, 0.2, { type: 'bandpass', f0: 800, f1: 5000, q: 2, gain: 0.12 }); break;
    case 'reflect': audio.tone(o, t, 0.35, { type: 'triangle', f0: 1568, f1: 2093, gain: 0.18 }); audio.noise(o, t, 0.08, { type: 'highpass', f0: 4000, gain: 0.2 }); break;
    case 'counter': audio.tone(o, t, 0.5, { type: 'square', f0: 880, f1: 440, gain: 0.12 }); audio.noise(o, t, 0.3, { type: 'bandpass', f0: 2500, q: 4, gain: 0.25 }); break;
    case 'freeze': audio.noise(o, t, 0.6, { type: 'highpass', f0: 6000, f1: 2000, gain: 0.25 }); audio.tone(o, t, 0.4, { type: 'sine', f0: 2600, f1: 3400, gain: 0.06 }); break;
    case 'heal': for (const [i, f] of [523, 659, 784].entries()) audio.tone(o, t + i * 0.07, 0.3, { type: 'sine', f0: f, gain: 0.08 }); break;
    case 'glitch': for (let i = 0; i < 6; i++) audio.tone(o, t + i * 0.025, 0.03, { type: 'square', f0: 200 + Math.random() * 2000, gain: 0.08 }); break;
    case 'note': audio.tone(o, t, 0.3, { type: 'triangle', f0: 880, gain: 0.08 }); break;
    case 'tempo': for (let i = 0; i < 4; i++) audio.tone(o, t + i * 0.08, 0.06, { f0: 200, f1: 90, gain: 0.25 }); break;
    case 'vanish': audio.noise(o, t, 0.3, { type: 'bandpass', f0: 6000, f1: 9000, q: 3, gain: 0.12 }); break;
    case 'block': audio.tone(o, t, 0.1, { type: 'square', f0: 1200, f1: 900, gain: 0.08 }); break;
    case 'overheat': audio.noise(o, t, 1.2, { type: 'bandpass', f0: 3000, f1: 800, q: 0.8, gain: 0.25 }); break;
  }
}
/** rising swell under the super cinematic, then the hit */
export function superRise(pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.6);
  audio.noise(o, t, 1.8, { type: 'bandpass', f0: 200, f1: 4000, q: 1.2, gain: 0.25, attack: 1.4 });
  audio.tone(o, t, 1.8, { type: 'sawtooth', f0: 55, f1: 220, gain: 0.14, attack: 1.2 });
}

/** items & stage events */
export function item(kind: 'pick' | 'throw' | 'spawn' | 'quack' | 'bonk' | 'orb' | 'break' | 'star' | 'splat', pan = 0) {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, pan, 0.25);
  switch (kind) {
    case 'pick': audio.tone(o, t, 0.08, { type: 'triangle', f0: 660, f1: 990, gain: 0.12 }); audio.tone(o, t + 0.05, 0.1, { type: 'triangle', f0: 1320, gain: 0.08 }); break;
    case 'throw': audio.noise(o, t, 0.18, { type: 'bandpass', f0: 600, f1: 2400, q: 1.5, gain: 0.22 }); break;
    case 'spawn': for (const [i, f] of [1046, 1318, 1568, 2093].entries()) audio.tone(o, t + i * 0.05, 0.25, { type: 'sine', f0: f, gain: 0.05 }); break;
    case 'quack': audio.tone(o, t, 0.16, { type: 'sawtooth', f0: 520, f1: 380, gain: 0.12 }); audio.noise(o, t, 0.14, { type: 'bandpass', f0: 1200, q: 6, gain: 0.15 }); break;
    case 'bonk': audio.tone(o, t, 0.12, { type: 'square', f0: 420, f1: 180, gain: 0.14 }); audio.tone(o, t, 0.25, { type: 'triangle', f0: 1100, f1: 900, gain: 0.08 }); break;
    case 'orb': audio.tone(o, t, 0.3, { type: 'sine', f0: 1760, f1: 1320, gain: 0.1 }); audio.noise(o, t, 0.1, { type: 'highpass', f0: 5000, gain: 0.15 }); break;
    case 'break': audio.noise(o, t, 0.6, { type: 'highpass', f0: 3000, f1: 800, gain: 0.3 }); for (const [i, f] of [523, 784, 1046, 1568].entries()) audio.tone(o, t + i * 0.06, 0.5, { type: 'triangle', f0: f, gain: 0.08 }); break;
    case 'star': for (let i = 0; i < 8; i++) audio.tone(o, t + i * 0.06, 0.1, { type: 'square', f0: [523, 659, 784, 1046][i % 4] * (i < 4 ? 1 : 2), gain: 0.05 }); break;
    case 'splat': audio.noise(o, t, 0.2, { type: 'lowpass', f0: 1200, f1: 200, gain: 0.3 }); break;
  }
}
/** stage event warning: two-tone alarm */
export function alarm() {
  if (!ready()) return;
  const t = audio.now, o = audio.out(audio.sfx, 0, 0.3);
  for (let i = 0; i < 3; i++) { audio.tone(o, t + i * 0.36, 0.17, { type: 'square', f0: 880, gain: 0.07 }); audio.tone(o, t + i * 0.36 + 0.18, 0.17, { type: 'square', f0: 660, gain: 0.07 }); }
  audio.tone(o, t, 1.1, { type: 'sine', f0: 110, gain: 0.12 });
}
