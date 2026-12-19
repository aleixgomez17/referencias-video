// Interface sounds: short procedural clicks, whooshes and chimes on the sfx bus.
import { audio } from '../audio/engine.ts';

export type UiSound = 'move' | 'tick' | 'ok' | 'back' | 'deny' | 'start' | 'lock' | 'join' | 'versus' | 'coin' | 'reveal' | 'rare' | 'legend';

export function sfxUi(k: UiSound) {
  const a = audio;
  if (!a.ctx) return;
  const t = a.now + 0.005;
  const o = a.out(a.sfx, 0, k === 'versus' || k === 'legend' ? 0.5 : 0.12);
  switch (k) {
    case 'move': a.tone(o, t, 0.05, { type: 'triangle', f0: 1500, f1: 1700, gain: 0.05 }); break;
    case 'tick': a.tone(o, t, 0.035, { type: 'square', f0: 2200, gain: 0.025 }); break;
    case 'ok':
      a.tone(o, t, 0.09, { type: 'triangle', f0: 880, f1: 1320, gain: 0.09 });
      a.tone(o, t + 0.05, 0.12, { type: 'sine', f0: 1760, gain: 0.05 });
      break;
    case 'back': a.tone(o, t, 0.1, { type: 'triangle', f0: 900, f1: 520, gain: 0.08 }); break;
    case 'deny': a.tone(o, t, 0.12, { type: 'square', f0: 160, f1: 140, gain: 0.06 }); a.tone(o, t + 0.07, 0.1, { type: 'square', f0: 150, gain: 0.05 }); break;
    case 'start':
      a.noise(o, t, 0.4, { type: 'bandpass', f0: 600, f1: 5000, q: 0.8, gain: 0.12, attack: 0.05 });
      for (const [i, f] of [523, 659, 784, 1046].entries()) a.tone(o, t + i * 0.05, 0.3, { type: 'sawtooth', f0: f, gain: 0.04 });
      break;
    case 'lock':
      a.tone(o, t, 0.06, { type: 'square', f0: 220, f1: 110, gain: 0.12 });
      a.noise(o, t, 0.25, { type: 'highpass', f0: 3000, gain: 0.08 });
      a.tone(o, t + 0.02, 0.4, { type: 'triangle', f0: 1318, gain: 0.06 });
      break;
    case 'join': a.tone(o, t, 0.14, { type: 'triangle', f0: 660, f1: 990, gain: 0.08 }); break;
    case 'versus':
      a.noise(o, t, 0.9, { type: 'lowpass', f0: 2400, f1: 200, gain: 0.3, attack: 0.01 });
      a.tone(o, t, 0.8, { type: 'sawtooth', f0: 110, f1: 55, gain: 0.18 });
      a.tone(o, t, 1.2, { type: 'sine', f0: 55, f1: 40, gain: 0.3 });
      break;
    case 'coin': a.tone(o, t, 0.08, { type: 'square', f0: 1975, gain: 0.04 }); a.tone(o, t + 0.07, 0.25, { type: 'square', f0: 2637, gain: 0.04 }); break;
    case 'reveal': a.noise(o, t, 0.5, { type: 'bandpass', f0: 300, f1: 6000, q: 1.2, gain: 0.14, attack: 0.2 }); break;
    case 'rare': for (const [i, f] of [784, 988, 1175, 1568].entries()) a.tone(o, t + i * 0.07, 0.4, { type: 'triangle', f0: f, gain: 0.06 }); break;
    case 'legend':
      for (const [i, f] of [523, 659, 784, 1046, 1318, 1568].entries()) a.tone(o, t + i * 0.08, 0.9, { type: 'sawtooth', f0: f, gain: 0.035 });
      a.tone(o, t, 1.6, { type: 'sine', f0: 65, gain: 0.25 });
      a.noise(o, t + 0.4, 1.2, { type: 'highpass', f0: 4000, gain: 0.06, attack: 0.3 });
      break;
  }
}
