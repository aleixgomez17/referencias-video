import * as THREE from 'three';
import type { CharacterDef, PartDef, RecolorRule, SkinDef } from '@shared/characters/types.ts';
import { Vox } from '@shared/voxel/builder.ts';
import { meshVox, MeshBuffers } from '@shared/voxel/mesher.ts';
import { colorOf, kindOf, mat, rgbToHsl, hslToHex, Kind } from '@shared/voxel/material.ts';
import { createVoxelMaterial } from './voxelMaterial.ts';

export const VOXEL = 0.05;

function toGeometry(b: MeshBuffers): THREE.BufferGeometry | null {
  if (b.quads === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(b.colors, 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(b.mats, 3));
  g.setIndex(new THREE.BufferAttribute(b.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function applyRecolor(rules: RecolorRule[]) {
  return (m: number) => {
    const k = kindOf(m);
    let c = colorOf(m);
    for (const r of rules) {
      let [h, s, l] = rgbToHsl(c);
      if (r.minSat !== undefined && s < r.minSat) continue;
      if (r.hue) {
        const [a, b] = r.hue;
        const inside = a <= b ? h >= a && h <= b : h >= a || h <= b;
        if (!inside) continue;
      }
      if (r.shift !== undefined) h += r.shift;
      if (r.setHue !== undefined) h = r.setHue;
      if (r.sat !== undefined) s = Math.min(1, s * r.sat);
      if (r.light !== undefined) l = Math.min(0.95, l * r.light);
      c = hslToHex(h, s, l);
      break;
    }
    return mat(c, k as Kind);
  };
}

interface PartGeo { opaque: THREE.BufferGeometry | null; translucent: THREE.BufferGeometry | null; voxels: number; quads: number }
const geoCache = new Map<string, Map<string, PartGeo>>();

/** Bake (or fetch cached) geometry for every part of a character + skin. */
export function bakeCharacter(def: CharacterDef, skin?: SkinDef): Map<string, PartGeo> {
  const key = def.id + ':' + (skin?.id ?? 'base');
  const hit = geoCache.get(key);
  if (hit) return hit;
  const out = new Map<string, PartGeo>();
  for (const p of def.model.parts) {
    const v = new Vox();
    p.build(v);
    if (skin?.recolor) v.remap(applyRecolor(skin.recolor));
    const r = meshVox(v);
    out.set(p.name, { opaque: toGeometry(r.opaque), translucent: toGeometry(r.translucent), voxels: r.voxels, quads: r.opaque.quads + r.translucent.quads });
  }
  geoCache.set(key, out);
  return out;
}

export interface RigPart {
  def: PartDef;
  node: THREE.Group;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  /** animation offsets written each frame by the animator (reset every frame) */
  off: { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 };
  spring?: { ox: number; oz: number; vx: number; vz: number; prevWorld: THREE.Vector3; prevVel: THREE.Vector3; init: boolean };
}

/** A posable character instance: hierarchy of part groups in voxel units under a scaled root. */
export class CharacterRig {
  readonly root = new THREE.Group(); // world space, at feet
  readonly body = new THREE.Group(); // scaled voxel space
  readonly parts = new Map<string, RigPart>();
  readonly materials: ReturnType<typeof createVoxelMaterial>[] = [];
  stats = { voxels: 0, quads: 0, parts: 0 };

  constructor(readonly def: CharacterDef, skin?: SkinDef) {
    const geos = bakeCharacter(def, skin);
    const s = VOXEL * (def.model.scale ?? 1);
    this.body.scale.setScalar(s);
    this.root.add(this.body);
    const opaque = createVoxelMaterial({ rim: def.rim });
    const trans = createVoxelMaterial({ rim: def.rim, translucent: true });
    this.materials.push(opaque, trans);
    for (const p of def.model.parts) {
      const node = new THREE.Group();
      node.name = p.name;
      node.position.set(...p.at);
      if (p.rot) node.rotation.set(...p.rot);
      const g = geos.get(p.name)!;
      if (g.opaque) {
        const m = new THREE.Mesh(g.opaque, opaque);
        m.castShadow = true; m.receiveShadow = true;
        node.add(m);
      }
      if (g.translucent) {
        const m = new THREE.Mesh(g.translucent, trans);
        m.castShadow = true;
        m.renderOrder = 2;
        node.add(m);
      }
      this.stats.voxels += g.voxels; this.stats.quads += g.quads; this.stats.parts++;
      const part: RigPart = {
        def: p, node, restPos: node.position.clone(), restRot: node.rotation.clone(),
        off: { pos: new THREE.Vector3(), rot: new THREE.Euler(), scale: new THREE.Vector3(1, 1, 1) },
      };
      if (p.spring) part.spring = { ox: 0, oz: 0, vx: 0, vz: 0, prevWorld: new THREE.Vector3(), prevVel: new THREE.Vector3(), init: false };
      this.parts.set(p.name, part);
    }
    for (const p of def.model.parts) {
      const part = this.parts.get(p.name)!;
      const parent = p.parent ? this.parts.get(p.parent)?.node : this.body;
      if (!parent) throw new Error(`${def.id}: part ${p.name} has unknown parent ${p.parent}`);
      parent.add(part.node);
    }
  }

  part(name: string) { return this.parts.get(name); }

  /** Reset per-frame offsets. */
  resetOffsets() {
    for (const p of this.parts.values()) {
      p.off.pos.set(0, 0, 0); p.off.rot.set(0, 0, 0); p.off.scale.set(1, 1, 1);
    }
  }

  /** Write rest + offsets into the scene graph. */
  applyOffsets() {
    for (const p of this.parts.values()) {
      p.node.position.copy(p.restPos).add(p.off.pos);
      p.node.rotation.set(p.restRot.x + p.off.rot.x, p.restRot.y + p.off.rot.y, p.restRot.z + p.off.rot.z);
      p.node.scale.copy(p.off.scale);
    }
  }

  /** World position of a socket (or part pivot). */
  socketWorld(name: string, out = new THREE.Vector3()): THREE.Vector3 {
    const s = this.def.model.sockets?.[name];
    const part = this.parts.get(s ? s.part : name);
    if (!part) return out.setFromMatrixPosition(this.root.matrixWorld);
    const a = s ? s.at : [0, 0, 0];
    out.set(a[0], a[1], a[2]);
    return part.node.localToWorld(out);
  }

  setFlash(v: number) { for (const m of this.materials) m.userData.uniforms.uFlash.value = v; }
  setRim(strength: number) { for (const m of this.materials) m.userData.uniforms.uRimStrength.value = strength; }

  dispose() { for (const m of this.materials) m.dispose(); }
}
