// Turns an ArtDef into mesh buffers: builds the skeleton, records the sculpt and meshes each piece.
// Runs inside a worker in the browser and directly in Node for tools/tests.
import { Sculpt, type PieceDef } from '../sdf/sculpt.ts';
import { meshSDF, type MeshData } from '../sdf/mesher.ts';
import { decimate, zonePairs } from '../sdf/decimate.ts';
import { Skel, type BoneDef } from './skeleton.ts';
import type { ArtDef } from './types.ts';
import * as anatomy from './anatomy.ts';

export interface BakedPiece { def: PieceDef; data: MeshData }
export interface Baked { id: string; hash: string; bones: BoneDef[]; pieces: BakedPiece[]; zones: string[]; ms: number }

export function skeletonFor(def: ArtDef) {
  const sk = new Skel(def.prop);
  def.rig?.(sk);
  return sk;
}

function fnv(str: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const ANAT_SRC = Object.values(anatomy).map((f) => (typeof f === 'function' ? f.toString() : String(f))).join('|');
export const BAKE_VERSION = 5;

export function artHash(def: ArtDef) {
  return fnv([BAKE_VERSION, def.v, def.sculpt.toString(), def.rig?.toString() ?? '', JSON.stringify(def.prop), Object.keys(def.zones).join(','), ANAT_SRC].join('#'));
}

export function recordArt(def: ArtDef) {
  const sk = skeletonFor(def);
  const zones = Object.keys(def.zones);
  const zi = (n: string) => { const i = zones.indexOf(n); if (i < 0) throw new Error(`${def.id}: unknown zone ${n}`); return i; };
  const u = sk.H / 1.8;
  const s = new Sculpt((n) => sk.index(n), zi, 0.02 * u);
  s.bodyCell = 0.0115 * u; s.rigidCell = 0.0058 * u;
  def.sculpt(s, sk);
  return { sk, s, zones };
}

export function bakeArt(def: ArtDef, onPiece?: (name: string) => void): Baked {
  const t0 = performance.now();
  const { sk, s, zones } = recordArt(def);
  const pieces: BakedPiece[] = [];
  for (const pd of s.pieces.values()) {
    onPiece?.(pd.name);
    const recs = s.prims.filter((p) => p.piece === pd.name);
    if (!recs.some((r) => r.op === 'add')) continue;
    const raw = meshSDF(recs, { cell: pd.cell, skinSigma: pd.rigidBone !== undefined ? 0 : pd.name === 'body' ? 0.035 * (sk.H / 1.8) : 0.02 });
    const budget = pd.budget ?? (pd.name === 'body' ? 36000 : pd.name === 'head' ? 16000 : pd.name === 'hands' ? 7000 : 7000);
    const data = zonePairs(decimate(raw, budget));
    pieces.push({ def: pd, data });
  }
  return { id: def.id, hash: artHash(def), bones: sk.bones, pieces, zones, ms: performance.now() - t0 };
}

export function transferables(b: Baked): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  for (const p of b.pieces) for (const a of Object.values(p.data)) out.push((a as ArrayBufferView).buffer as ArrayBuffer);
  return out;
}
