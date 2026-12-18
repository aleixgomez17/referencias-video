// IndexedDB cache of baked meshes (keyed by art id + sculpt hash).
import type { Baked } from './bake.ts';

const DB = 'brinkfall-meshes', STORE = 'baked';
let dbp: Promise<IDBDatabase | null> | null = null;
function db() {
  if (!dbp) dbp = new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  return dbp;
}
export async function cacheGet(key: string): Promise<Baked | null> {
  const d = await db(); if (!d) return null;
  return new Promise((res) => {
    const tx = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    tx.onsuccess = () => res((tx.result as Baked) ?? null);
    tx.onerror = () => res(null);
  });
}
export async function cachePut(key: string, b: Baked) {
  const d = await db(); if (!d) return;
  await new Promise<void>((res) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(b, key);
    tx.oncomplete = () => res(); tx.onerror = () => res();
  });
}
export async function cacheClear() {
  const d = await db(); if (!d) return;
  await new Promise<void>((res) => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).clear(); tx.oncomplete = () => res(); });
}
