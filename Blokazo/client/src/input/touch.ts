// Touch overlay: virtual stick on the left, A/B/jump/shield/super buttons on the right.
import { BTN } from '@shared/sim/input.ts';
import type { InputManager } from './InputManager.ts';

export function mountTouch(root: HTMLElement, im: InputManager) {
  const el = document.createElement('div');
  el.className = 'touch';
  el.innerHTML = `<div class="t-stick"><i></i></div>
    <div class="t-btns">
      <button data-b="${BTN.ATTACK}">A</button><button data-b="${BTN.SPECIAL}">B</button>
      <button data-b="${BTN.JUMP}">⤒</button><button data-b="${BTN.SHIELD}">◎</button>
      <button data-b="${BTN.GRAB}">✊</button><button data-b="${BTN.SUPER}" class="sup">S</button>
    </div>`;
  root.appendChild(el);
  const stick = el.querySelector('.t-stick') as HTMLElement, nub = stick.querySelector('i') as HTMLElement;
  let sid = -1, cx = 0, cy = 0;
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(e.pointerId); move(e); });
  const move = (e: PointerEvent) => {
    if (e.pointerId !== sid) return;
    const R = stick.clientWidth * 0.4;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R;
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    im.touch.x = dx; im.touch.y = -dy;
    nub.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
  };
  stick.addEventListener('pointermove', move);
  const up = (e: PointerEvent) => { if (e.pointerId !== sid) return; sid = -1; im.touch.x = im.touch.y = 0; nub.style.transform = ''; };
  stick.addEventListener('pointerup', up); stick.addEventListener('pointercancel', up);
  for (const b of el.querySelectorAll<HTMLButtonElement>('button')) {
    const bit = Number(b.dataset.b);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); im.touch.btn |= bit; b.classList.add('on'); });
    const off = () => { im.touch.btn &= ~bit; b.classList.remove('on'); };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  }
  return () => el.remove();
}
