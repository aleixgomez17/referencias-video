// Menu navigation input: keyboard (both layouts), gamepads (with auto-repeat) and pointer. Every
// action carries its source so that the character select can run up to four cursors at once.
export type NavAct = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'alt' | 'alt2' | 'start' | 'l' | 'r';
/** source: 0/1 keyboard halves, 10+i gamepad i, -1 pointer */
export interface NavEvent { act: NavAct; src: number }

const KB: Record<string, [NavAct, number]> = {
  KeyW: ['up', 0], KeyS: ['down', 0], KeyA: ['left', 0], KeyD: ['right', 0], KeyF: ['ok', 0], Space: ['ok', 0], KeyG: ['back', 0], KeyH: ['alt', 0], KeyR: ['alt2', 0], KeyQ: ['l', 0], KeyE: ['r', 0],
  ArrowUp: ['up', 1], ArrowDown: ['down', 1], ArrowLeft: ['left', 1], ArrowRight: ['right', 1], KeyK: ['ok', 1], Enter: ['ok', 1], NumpadEnter: ['ok', 1], KeyL: ['back', 1], Backspace: ['back', 1], Semicolon: ['alt', 1], KeyO: ['alt2', 1],
  Escape: ['back', 0], Tab: ['r', 0],
};

export class Nav {
  private handlers: ((e: NavEvent) => void)[] = [];
  private raf = 0;
  private padState: { dir: string; t: number; btn: boolean[] }[] = [];
  enabled = true;
  /** sources that pressed something since the page loaded (keyboard halves / pads) */
  readonly seen = new Set<number>();

  constructor() {
    addEventListener('keydown', this.onKey);
    const poll = () => { this.pollPads(); this.raf = requestAnimationFrame(poll); };
    this.raf = requestAnimationFrame(poll);
  }
  dispose() { removeEventListener('keydown', this.onKey); cancelAnimationFrame(this.raf); }
  on(fn: (e: NavEvent) => void) { this.handlers.push(fn); return () => { this.handlers = this.handlers.filter((h) => h !== fn); }; }
  emit(e: NavEvent) {
    if (!this.enabled) return;
    if (e.src >= 0) this.seen.add(e.src);
    for (const h of [...this.handlers]) h(e);
  }

  private onKey = (e: KeyboardEvent) => {
    const m = KB[e.code];
    if (!m || !this.enabled) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    e.preventDefault();
    if (e.repeat && (m[0] === 'ok' || m[0] === 'back')) return;
    this.emit({ act: m[0], src: m[1] });
  };

  private pollPads() {
    const pads = navigator.getGamepads?.() ?? [];
    const now = performance.now();
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (!p?.connected) continue;
      const st = (this.padState[i] ??= { dir: '', t: 0, btn: [] });
      const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
      const b = (k: number) => !!p.buttons[k]?.pressed;
      let dir = '';
      if (ay < -0.6 || b(12)) dir = 'up'; else if (ay > 0.6 || b(13)) dir = 'down'; else if (ax < -0.6 || b(14)) dir = 'left'; else if (ax > 0.6 || b(15)) dir = 'right';
      if (dir && dir !== st.dir) { st.t = now + 380; this.emit({ act: dir as NavAct, src: 10 + i }); }
      else if (dir && now >= st.t) { st.t = now + 110; this.emit({ act: dir as NavAct, src: 10 + i }); }
      st.dir = dir;
      const map: [number, NavAct][] = [[0, 'ok'], [1, 'back'], [2, 'alt'], [3, 'alt2'], [9, 'start'], [4, 'l'], [5, 'r']];
      for (const [k, act] of map) {
        const on = b(k);
        if (on && !st.btn[k]) this.emit({ act, src: 10 + i });
        st.btn[k] = on;
      }
    }
  }
}

export const nav = new Nav();
