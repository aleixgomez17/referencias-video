// Unified input: 2 keyboard players, up to 4 gamepads and a touch overlay, all producing the same
// packed per-frame input that the simulation consumes (shared/src/sim/input.ts).
import { BTN, encodeInput, NEUTRAL } from '@shared/sim/input.ts';
import { loadControls, type Action, type ControlPrefs } from './bindings.ts';

export type Device = { kind: 'any' } | { kind: 'kb'; index: 0 | 1 } | { kind: 'pad'; index: number } | { kind: 'touch' } | { kind: 'cpu' } | { kind: 'none' };

export class InputManager {
  prefs: ControlPrefs = loadControls();
  private down = new Set<string>();
  private pressedThisFrame = new Set<string>();
  touch = { x: 0, y: 0, btn: 0 };
  /** device per player slot */
  devices: Device[] = [{ kind: 'kb', index: 0 }, { kind: 'kb', index: 1 }, { kind: 'none' }, { kind: 'none' }];
  private onKey = (e: KeyboardEvent) => {
    if (e.type === 'keydown') {
      if (!this.down.has(e.code)) this.pressedThisFrame.add(e.code);
      this.down.add(e.code);
      if (this.isBound(e.code)) e.preventDefault();
    } else this.down.delete(e.code);
  };
  private onBlur = () => this.down.clear();

  constructor() {
    addEventListener('keydown', this.onKey);
    addEventListener('keyup', this.onKey);
    addEventListener('blur', this.onBlur);
  }
  dispose() { removeEventListener('keydown', this.onKey); removeEventListener('keyup', this.onKey); removeEventListener('blur', this.onBlur); }

  private isBound(code: string) { return this.prefs.keys.some((km) => Object.values(km).some((a) => a.includes(code))); }
  keyDown(code: string) { return this.down.has(code); }
  /** consume "pressed since last call" (menus) */
  keyPressed(code: string) { return this.pressedThisFrame.has(code); }
  endFrame() { this.pressedThisFrame.clear(); }

  pads(): Gamepad[] { return (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected); }

  /** Packed input for a device on this frame. */
  read(dev: Device): number {
    switch (dev.kind) {
      case 'kb': return this.readKb(dev.index);
      case 'pad': return this.readPad(dev.index);
      case 'touch': return encodeInput(this.touch.x, this.touch.y, this.touch.btn);
      case 'any': {
        // online / single-player: merge both keyboard halves, the first pad and touch
        const src = [this.readKb(0), this.readKb(1), this.readPad(0), encodeInput(this.touch.x, this.touch.y, this.touch.btn)];
        let x = 127, y = 127, b = 0;
        for (const v of src) { if ((v & 0xff) !== 127 && x === 127) x = v & 0xff; if (((v >>> 8) & 0xff) !== 127 && y === 127) y = (v >>> 8) & 0xff; b |= v & ~0xffff; }
        return (x | (y << 8) | b) >>> 0;
      }
      default: return NEUTRAL;
    }
  }
  private readKb(i: 0 | 1) {
    const km = this.prefs.keys[i];
    const on = (a: Action) => km[a].some((c) => this.down.has(c));
    const x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0);
    const y = (on('up') ? 1 : 0) - (on('down') ? 1 : 0);
    let b = 0;
    if (on('jump') || (this.prefs.tapJump && on('up'))) b |= BTN.JUMP;
    if (on('attack')) b |= BTN.ATTACK;
    if (on('special')) b |= BTN.SPECIAL;
    if (on('shield')) b |= BTN.SHIELD;
    if (on('grab')) b |= BTN.GRAB;
    if (on('super')) b |= BTN.SUPER;
    if (on('smash')) b |= BTN.SMASH;
    if (on('taunt')) b |= BTN.TAUNT;
    if (on('pause')) b |= BTN.PAUSE;
    return encodeInput(x, y, b);
  }
  private readPad(i: number) {
    const p = this.pads()[i];
    if (!p) return NEUTRAL;
    const dz = this.prefs.deadzone;
    const ax = (v: number) => (Math.abs(v) < dz ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - dz) / (1 - dz) * 1.08));
    let x = ax(p.axes[0] ?? 0), y = -ax(p.axes[1] ?? 0);
    const pm = this.prefs.pad;
    const btn = (a: Action) => (pm[a] ?? []).some((k) => p.buttons[k]?.pressed || (p.buttons[k]?.value ?? 0) > 0.4);
    if (btn('left')) x = -1; if (btn('right')) x = 1; if (btn('up')) y = 1; if (btn('down')) y = -1;
    let b = 0;
    if (btn('jump') || (this.prefs.tapJump && y > 0.7)) b |= BTN.JUMP;
    if (btn('attack')) b |= BTN.ATTACK;
    if (btn('special')) b |= BTN.SPECIAL;
    if (btn('shield')) b |= BTN.SHIELD;
    if (btn('grab')) b |= BTN.GRAB;
    if (btn('pause')) b |= BTN.PAUSE;
    if (btn('taunt')) b |= BTN.TAUNT;
    if (btn('attack') && btn('special')) b |= BTN.SUPER;
    // right stick = smash in that direction (C-stick)
    const cx = ax(p.axes[2] ?? 0), cy = -ax(p.axes[3] ?? 0);
    if (Math.abs(cx) > 0.6 || Math.abs(cy) > 0.6) {
      b |= BTN.SMASH;
      if (Math.abs(cx) > Math.abs(cy)) { x = Math.sign(cx); y = 0; } else { y = Math.sign(cy); x = 0; }
    }
    return encodeInput(x, y, b);
  }
}
