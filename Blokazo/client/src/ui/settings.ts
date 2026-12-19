// Player settings (everything except audio volumes and key bindings, which keep their own stores).
import type { Quality } from '../render/post.ts';
import { setLang, type Lang } from './i18n.ts';

export interface Settings {
  lang: Lang;
  quality: Quality | 'auto';
  /** camera shake multiplier 0..1 */
  shake: number;
  /** reduce full-screen flashes (photosensitivity) */
  reduceFlash: boolean;
  contrast: boolean;
  colorblind: boolean;
  bigText: boolean;
  touch: 'auto' | 'on' | 'off';
  showFps: boolean;
}
const KEY = 'bf.settings';
const DEF: Settings = { lang: 'es', quality: 'auto', shake: 1, reduceFlash: false, contrast: false, colorblind: false, bigText: false, touch: 'auto', showFps: false };

export const settings: Settings = (() => {
  const s = { ...DEF, lang: (navigator.language?.startsWith('es') || !navigator.language ? 'es' : 'en') as Lang };
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* defaults */ }
  const q = new URLSearchParams(location.search);
  if (q.get('lang') === 'en' || q.get('lang') === 'es') s.lang = q.get('lang') as Lang;
  return s;
})();
setLang(settings.lang);

const listeners: (() => void)[] = [];
export function onSettings(fn: () => void) { listeners.push(fn); }
export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  setLang(settings.lang);
  applyDocument();
  for (const l of listeners) l();
}
export function applyDocument() {
  const c = document.documentElement.classList;
  c.toggle('hc', settings.contrast);
  c.toggle('cb', settings.colorblind);
  c.toggle('big', settings.bigText);
  document.documentElement.lang = settings.lang;
}

/** Player colours (P1..P4), normal and colour-blind friendly (Okabe–Ito). */
export function playerColors(): string[] {
  return settings.colorblind ? ['#e69f00', '#56b4e9', '#009e73', '#f0e442'] : ['#ff4a3d', '#3d8bff', '#ffc531', '#3ddc6a'];
}

export function isTouchDevice() {
  if (settings.touch === 'on') return true;
  if (settings.touch === 'off') return false;
  return matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
}

/** Picks a quality level from a quick GPU probe (renderer string) and screen size. */
export function autoQuality(renderer?: { getContext(): WebGLRenderingContext | WebGL2RenderingContext }): Quality {
  if (settings.quality !== 'auto') return settings.quality;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  let gpu = '';
  try {
    const gl = renderer?.getContext();
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch { /* ignore */ }
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'alta';
  if (mobile) return /Apple GPU|Adreno \(TM\) [67]|Mali-G7/.test(gpu) ? 'media' : 'baja';
  if (/Intel/i.test(gpu) && !/Arc/i.test(gpu)) return 'media';
  return 'alta';
}
