// Cached bust portraits (rendered by Showcase.portrait) used by the HUD, the select screen and results.
import { ROSTER } from '@shared/characters/index.ts';

const V = 'v2';
/** pre-rendered default portraits and stage thumbnails (tools/gen-art.mjs) */
const GEN = import.meta.glob('../assets/gen/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export const genArt = (name: string): string | null => GEN[`../assets/gen/${name}.webp`] ?? null;
const mem = new Map<string, string>();
const key = (id: string, skin: number) => `bf.pt.${V}.${id}.${skin}`;

export function getPortrait(id: string, skin = 0): string | null {
  if (skin === 0) { const g = genArt(`pt_${id}`); if (g) return g; }
  const k = key(id, skin);
  if (mem.has(k)) return mem.get(k)!;
  try { const s = localStorage.getItem(k); if (s) { mem.set(k, s); return s; } } catch { /* ignore */ }
  return null;
}
export function putPortrait(id: string, skin: number, url: string) {
  const k = key(id, skin);
  mem.set(k, url);
  try { localStorage.setItem(k, url); } catch { /* quota: keep in memory only */ }
}

/** Render every missing default portrait. `render` is Showcase.portrait. */
export async function ensurePortraits(render: (id: string, skin: number) => Promise<string>, onEach?: (id: string, url: string, done: number, total: number) => void, skins: Record<string, number> = {}) {
  const list = ROSTER.map((c) => [c.id, skins[c.id] ?? 0] as const);
  let done = 0;
  for (const [id, skin] of list) {
    let url = getPortrait(id, skin);
    if (!url) { url = await render(id, skin); putPortrait(id, skin, url); }
    onEach?.(id, url, ++done, list.length);
  }
}

/** HTML for a portrait, falling back to a monogram in the character's colour. */
export function portraitHTML(id: string, skin = 0, cls = 'pt') {
  const c = ROSTER.find((r) => r.id === id);
  const url = getPortrait(id, skin) ?? getPortrait(id, 0);
  const col = '#' + (c?.rim ?? 0x888888).toString(16).padStart(6, '0');
  return url ? `<img class="${cls}" src="${url}" alt="" draggable="false">` : `<span class="${cls} mono" style="--c:${col}">${(c?.name ?? '?')[0]}</span>`;
}
