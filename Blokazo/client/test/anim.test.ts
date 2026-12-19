import { poseActive } from '@shared/sim/specials.ts';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ROSTER } from '../../shared/src/characters/index.ts';
import { MOVE_IDS } from '../../shared/src/characters/types.ts';
import { ART } from '../src/art/characters/index.ts';
import { recordArt } from '../src/art/bake.ts';
import { RigInfo, solve } from '../src/anim/rig.ts';
import { buildLibrary, familyOf } from '../src/anim/library.ts';

function rigOf(id: string) {
  const { sk } = recordArt(ART[id]);
  return new RigInfo(sk.bones, ART[id].prop.height);
}

describe('pose solver', () => {
  const rig = rigOf('escarcha');
  it('2-bone IK puts the ankle on its target and keeps the foot flat', () => {
    const s = solve({ hips: [0, -0.12, 0], feet: { L: [0.02, 0, 0.1], R: [0, 0.05, -0.08] } }, rig);
    for (const [S, off] of [['L', [0.02, 0, 0.1]], ['R', [0, 0.05, -0.08]]] as const) {
      const want = rig.bind.get('foot' + S)!.clone().add(new THREE.Vector3(...off).multiplyScalar(rig.H));
      expect(s.wpos.get('foot' + S)!.distanceTo(want)).toBeLessThan(0.002 * rig.H);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(s.world.get('foot' + S)!);
      expect(up.y).toBeGreaterThan(0.999);
    }
  });
  it('aims point a bone exactly along the requested direction', () => {
    const dir = new THREE.Vector3(-0.2, 0.3, 1).normalize();
    const s = solve({ d: { armR: [dir.x, dir.y, dir.z] } }, rig);
    const got = s.wpos.get('foreR')!.clone().sub(s.wpos.get('armR')!).normalize();
    expect(got.dot(dir)).toBeGreaterThan(0.9999);
  });
  it('blade direction drives the weapon axis', () => {
    const s = solve({ d: { armR: [0, 0, 1], foreR: [0, 0, 1] }, w: { R: [0, 1, 0] } }, rig);
    const blade = new THREE.Vector3(0, 0, 1).applyQuaternion(s.world.get('handR')!);
    expect(blade.y).toBeGreaterThan(0.999);
  });
});

describe('clip library', () => {
  it('builds every clip for every fighter without NaN', () => {
    for (const c of ROSTER) {
      const rig = rigOf(c.id);
      const lib = buildLibrary(rig, c, ART[c.id], c.body.height * 0.82, c.body.width * 0.6);
      expect(lib.attacks.length).toBe(MOVE_IDS.length);
      MOVE_IDS.forEach((m, i) => {
        const clip = lib.attacks[i]!;
        expect(clip, `${c.id}.${m}`).toBeTruthy();
        const d = c.moves[m];
        expect(clip.len).toBe(d.startup + Math.max(1, poseActive(ROSTER.indexOf(c), i)) + Math.max(4, d.endlag));
        for (const t of [0, d.startup, clip.len * 0.7, clip.len]) {
          const r = clip.sample(t);
          for (const q of r.q.values()) expect(Number.isFinite(q.x + q.y + q.z + q.w), `${c.id}.${m}@${t}`).toBe(true);
        }
      });
      for (const [k, clip] of Object.entries(lib.clips)) {
        const r = clip.sample(clip.len * 0.5);
        for (const q of r.q.values()) expect(Number.isFinite(q.w), `${c.id}.${k}`).toBe(true);
      }
    }
  });
  it('strike pose lands on the first active frame (anticipation before it)', () => {
    const c = ROSTER.find((x) => x.id === 'volkan')!;
    const lib = buildLibrary(rigOf('volkan'), c, ART.volkan, 2, 0.7);
    const clip = lib.attacks[MOVE_IDS.indexOf('fsmash')]!;
    const s = c.moves.fsmash.startup;
    const keyTimes = clip.keys.map((k) => k.t);
    expect(keyTimes).toContain(s);
    expect(keyTimes.some((t) => t > 0 && t < s)).toBe(true);
  });
  it('maps weapons to families', () => {
    expect(familyOf('hammer')).toBe('heavy');
    expect(familyOf('katana')).toBe('blade');
    expect(familyOf('kicks')).toBe('kick');
    expect(familyOf('tome', 'caster')).toBe('caster');
  });
});
