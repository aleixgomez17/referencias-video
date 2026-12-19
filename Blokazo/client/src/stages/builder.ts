// Stage construction helpers shared by every stage definition.
import * as THREE from 'three';
import { platAt, type StageGeo, type Solid } from '@shared/sim/stage.ts';
import type { Grade } from '../render/post.ts';
import { floatIsland, plate, rimLine, slab, type Ambient, type SkyOpts } from './kit.ts';
import { RoundedBoxGeometry } from './props.ts';

export interface LightOpts {
  key: number; keyI: number; keyPos?: [number, number, number];
  fill: number; fillI?: number; rim: number; rimI?: number; rim2?: number; rim2I?: number;
  sky?: number; ground?: number; hemiI?: number;
}
export interface EnvOpts { top?: number; horizon?: number; bottom?: number; key?: number; warm?: number; cool?: number; intensity?: number }
export interface StageArt {
  sky: SkyOpts;
  /** fog colour, near, far */
  fog: [number, number, number];
  env: EnvOpts; envI?: number;
  light: LightOpts;
  grade: Grade; bloom?: number;
  ambient: Ambient[];
  build(b: Builder): void;
}

export type Tick = (t: number, dt: number, frame: number) => void;

export class Builder {
  readonly group = new THREE.Group();
  readonly tickers: Tick[] = [];
  /** per-platform objects (origin = platform top centre), moved every frame */
  readonly plats: (THREE.Object3D | null)[];
  constructor(readonly geo: StageGeo) { this.plats = geo.plats.map(() => null); }

  add<T extends THREE.Object3D>(o: T, shadow: 'cast' | 'receive' | 'both' | 'none' = 'none'): T {
    if (shadow !== 'none') o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = shadow !== 'receive'; c.receiveShadow = shadow !== 'cast'; } });
    this.group.add(o);
    return o;
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], pos: [number, number, number] = [0, 0, 0], shadow: 'cast' | 'receive' | 'both' | 'none' = 'none') {
    const o = new THREE.Mesh(g, m);
    o.position.set(...pos);
    return this.add(o, shadow);
  }
  tick(fn: Tick) { this.tickers.push(fn); }

  /** Sculpted floating island under a solid (superellipse top: exact walkable width at z = 0). */
  island(s: Solid, mat: THREE.Material | THREE.Material[], o: { depth?: number; zd?: number; seed?: number; taper?: number; rough?: number; top?: number; pTop?: number; rim?: number; tip?: number; rows?: number } = {}) {
    const hw = (s.x1 - s.x0) / 2 + 0.04, hz = (o.zd ?? 7.4) / 2;
    const g = floatIsland(hw, hz, o.depth ?? Math.max(4, (s.top - s.bottom) * 1.6), o.seed ?? 11, { taper: o.taper, rough: o.rough, pTop: o.pTop, rim: o.rim, tip: o.tip, rows: o.rows });
    return this.mesh(g, mat, [(s.x0 + s.x1) / 2, o.top ?? s.top, 0], 'both');
  }
  /** Superellipse floor plate on top of a solid (deck, tiles, ice sheet). */
  plate(s: Solid, mat: THREE.Material | THREE.Material[], o: { h?: number; zd?: number; inset?: number; p?: number; y?: number } = {}) {
    const hw = (s.x1 - s.x0) / 2 - (o.inset ?? 0), hz = (o.zd ?? 7.4) / 2 - (o.inset ?? 0);
    return this.mesh(plate(hw, hz, o.h ?? 0.12, o.p ?? 5), mat, [(s.x0 + s.x1) / 2, o.y ?? s.top + 0.002, 0], 'receive');
  }
  /** Glowing rim tracing the island's top edge. */
  rim(s: Solid, color: number, o: { zd?: number; p?: number; y?: number; hdr?: number; r?: number; inset?: number } = {}) {
    const hw = (s.x1 - s.x0) / 2 + 0.04 - (o.inset ?? 0), hz = (o.zd ?? 7.4) / 2 - (o.inset ?? 0);
    return this.mesh(rimLine(hw, hz, o.p ?? 5, 0, o.r ?? 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(o.hdr ?? 2) }), [(s.x0 + s.x1) / 2, o.y ?? s.top, 0]);
  }
  /** Thin glowing accent strip along the front top edge of a solid (readability of the walkable edge). */
  edge(x0: number, x1: number, y: number, z: number, color: number, hdr = 2) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(hdr), toneMapped: true }));
    m.position.set((x0 + x1) / 2, y, z);
    return this.add(m);
  }
  /** Register platform i with a visual object whose origin is the walkable top centre. */
  plat(i: number, o: THREE.Object3D) { this.plats[i] = o; this.add(o, 'both'); }
  /** Default slab platforms for every platform still unassigned. */
  slabPlats(mat: THREE.Material | THREE.Material[], o: { h?: number; d?: number; edge?: number; round?: boolean } = {}) {
    this.geo.plats.forEach((p, i) => {
      if (this.plats[i]) return;
      const w = p.x1 - p.x0, h = o.h ?? 0.32, d = o.d ?? 2.6;
      const g = o.round ? new RoundedBoxGeometry(w, h, d, 3, Math.min(0.1, h * 0.4)).translate(0, -h / 2, 0) : slab(w, h, d);
      const grp = new THREE.Group();
      const m = new THREE.Mesh(g, mat); grp.add(m);
      if (o.edge !== undefined) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.edge).multiplyScalar(2) }));
        e.position.set(0, -0.01, d / 2 + 0.02); grp.add(e);
      }
      this.plat(i, grp);
    });
  }
  /** Instanced scatter of one geometry. */
  scatter(g: THREE.BufferGeometry, mat: THREE.Material, xf: { p: [number, number, number]; s?: number | [number, number, number]; r?: [number, number, number]; c?: number }[], shadow: 'cast' | 'receive' | 'both' | 'none' = 'none') {
    const im = new THREE.InstancedMesh(g, mat, xf.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
    xf.forEach((t, i) => {
      P.set(...t.p); const s = t.s ?? 1; typeof s === 'number' ? S.setScalar(s) : S.set(...s);
      Q.setFromEuler(E.set(...(t.r ?? [0, 0, 0])));
      im.setMatrixAt(i, M.compose(P, Q, S));
      if (t.c !== undefined) im.setColorAt(i, new THREE.Color(t.c));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return this.add(im, shadow);
  }
  /** Position moving platforms for a frame. */
  updatePlats(frame: number) {
    this.geo.plats.forEach((p, i) => {
      const o = this.plats[i]; if (!o) return;
      const a = platAt(p, frame);
      o.position.set((a.x0 + a.x1) / 2, a.y, 0);
    });
  }
}
