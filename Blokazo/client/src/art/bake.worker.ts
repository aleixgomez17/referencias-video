import { bakeArt, transferables } from './bake.ts';
import { ART } from './characters/index.ts';

self.onmessage = (e: MessageEvent<{ id: string }>) => {
  const def = ART[e.data.id];
  try {
    const baked = bakeArt(def);
    (self as unknown as Worker).postMessage({ ok: true, baked }, transferables(baked));
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, id: e.data.id, error: String((err as Error).stack ?? err) });
  }
};
