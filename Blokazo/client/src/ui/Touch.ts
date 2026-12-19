// On-screen touch controls: a floating analogue stick on the left half and a fan of buttons on the
// right. Multi-touch; writes into InputManager.touch, which the touch device reads every frame.
import { BTN } from '@shared/sim/input.ts';

interface Btn { id: string; label: string; bit: number; x: number; y: number; r: number }
const BUTTONS: Btn[] = [
  { id: 'atk', label: 'A', bit: BTN.ATTACK, x: 150, y: 120, r: 46 },
  { id: 'spc', label: 'B', bit: BTN.SPECIAL, x: 62, y: 180, r: 40 },
  { id: 'jmp', label: '⤒', bit: BTN.JUMP, x: 228, y: 70, r: 40 },
  { id: 'shd', label: '◈', bit: BTN.SHIELD, x: 70, y: 72, r: 32 },
  { id: 'grb', label: '✊', bit: BTN.GRAB, x: 148, y: 22, r: 28 },
  { id: 'sup', label: 'S', bit: BTN.SUPER, x: 238, y: 168, r: 30 },
];

export class TouchControls {
  readonly el = document.createElement('div');
  private stick: HTMLElement; private knob: HTMLElement;
  private stickId = -1; private ox = 0; private oy = 0;
  private held = new Map<number, number>(); // touch id → button bits
  onPause?: () => void;

  constructor(host: HTMLElement, readonly target: { x: number; y: number; btn: number }) {
    this.el.className = 'touch';
    this.el.innerHTML = `<div class="tc-left"></div><div class="tc-stick"><i></i></div>
      <div class="tc-right">${BUTTONS.map((b) => `<button class="tc-b tc-${b.id}" data-bit="${b.bit}" style="right:${b.x}px;bottom:${b.y}px;width:${b.r * 2}px;height:${b.r * 2}px">${b.label}</button>`).join('')}</div>
      <button class="tc-pause">❚❚</button>`;
    host.appendChild(this.el);
    this.stick = this.el.querySelector('.tc-stick')!;
    this.knob = this.stick.querySelector('i')!;
    const left = this.el.querySelector('.tc-left') as HTMLElement;
    left.addEventListener('touchstart', this.onStickStart, { passive: false });
    this.el.addEventListener('touchmove', this.onMove, { passive: false });
    this.el.addEventListener('touchend', this.onEnd, { passive: false });
    this.el.addEventListener('touchcancel', this.onEnd, { passive: false });
    this.el.querySelectorAll<HTMLButtonElement>('.tc-b').forEach((b) => {
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        for (const tch of Array.from(e.changedTouches)) this.held.set(tch.identifier, Number(b.dataset.bit));
        b.classList.add('on');
        this.sync();
        navigator.vibrate?.(8);
      }, { passive: false });
    });
    (this.el.querySelector('.tc-pause') as HTMLElement).addEventListener('touchstart', (e) => { e.preventDefault(); this.onPause?.(); }, { passive: false });
  }
  private onStickStart = (e: TouchEvent) => {
    e.preventDefault();
    const tch = e.changedTouches[0];
    this.stickId = tch.identifier; this.ox = tch.clientX; this.oy = tch.clientY;
    this.stick.style.left = `${this.ox}px`; this.stick.style.top = `${this.oy}px`;
    this.stick.classList.add('on');
    this.knob.style.transform = 'translate(-50%,-50%)';
  };
  private onMove = (e: TouchEvent) => {
    e.preventDefault();
    for (const tch of Array.from(e.changedTouches)) {
      if (tch.identifier !== this.stickId) continue;
      const R = 56;
      let dx = tch.clientX - this.ox, dy = tch.clientY - this.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.target.x = Math.abs(dx) < 8 ? 0 : dx / R;
      this.target.y = Math.abs(dy) < 8 ? 0 : -dy / R;
    }
  };
  private onEnd = (e: TouchEvent) => {
    for (const tch of Array.from(e.changedTouches)) {
      if (tch.identifier === this.stickId) { this.stickId = -1; this.target.x = this.target.y = 0; this.stick.classList.remove('on'); }
      if (this.held.has(tch.identifier)) {
        const bit = this.held.get(tch.identifier)!;
        this.held.delete(tch.identifier);
        if (![...this.held.values()].includes(bit)) this.el.querySelector(`.tc-b[data-bit="${bit}"]`)?.classList.remove('on');
      }
    }
    this.sync();
  };
  private sync() { let b = 0; for (const v of this.held.values()) b |= v; this.target.btn = b; }
  setSuper(full: boolean) { this.el.classList.toggle('super', full); }
  dispose() { this.el.remove(); }
}
