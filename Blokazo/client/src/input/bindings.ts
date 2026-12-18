// Default control bindings (GDD §3) and persistence. Every binding can be remapped in Settings.
export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'special' | 'shield' | 'grab' | 'super' | 'smash' | 'taunt' | 'pause';
export const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'special', 'shield', 'grab', 'super', 'smash', 'taunt', 'pause'];
export const ACTION_LABEL: Record<Action, string> = {
  left: 'Izquierda', right: 'Derecha', up: 'Arriba', down: 'Abajo', jump: 'Saltar', attack: 'Ataque', special: 'Especial',
  shield: 'Escudo', grab: 'Agarre', super: 'Súper', smash: 'Smash', taunt: 'Burla', pause: 'Pausa',
};

export type KeyMap = Record<Action, string[]>;

export const KEYS_P1: KeyMap = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], jump: ['Space'], attack: ['KeyF'], special: ['KeyG'],
  shield: ['KeyH'], grab: ['KeyR'], super: ['KeyT'], smash: ['KeyV'], taunt: ['KeyY'], pause: ['Escape'],
};
export const KEYS_P2: KeyMap = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], jump: ['ControlRight', 'Numpad0'], attack: ['KeyK', 'Numpad1'], special: ['KeyL', 'Numpad2'],
  shield: ['Semicolon', 'Numpad3'], grab: ['KeyO', 'NumpadDecimal'], super: ['KeyP', 'Numpad4'], smash: ['KeyI', 'Numpad5'], taunt: ['KeyU'], pause: ['Enter'],
};

/** Standard-mapping gamepad buttons → actions (axes handled separately). */
export const PAD_DEFAULT: Partial<Record<Action, number[]>> = {
  jump: [0, 3], attack: [2], special: [1], shield: [6, 7], grab: [4, 5], pause: [9], taunt: [8],
  up: [12], down: [13], left: [14], right: [15],
};

export interface ControlPrefs { keys: [KeyMap, KeyMap]; pad: Partial<Record<Action, number[]>>; tapJump: boolean; deadzone: number }

const KEY = 'brinkfall.controls.v1';
export function loadControls(): ControlPrefs {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s) as ControlPrefs;
  } catch { /* ignore */ }
  return { keys: [structuredClone(KEYS_P1), structuredClone(KEYS_P2)], pad: structuredClone(PAD_DEFAULT), tapJump: false, deadzone: 0.22 };
}
export function saveControls(c: ControlPrefs) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* ignore */ } }
