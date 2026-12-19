// Cosmetic layers of the higher skin rarities, shared by menus and matches:
//   Épico      → elemental tint of hit sparks/trails (handled by Fx) + glowing material accents
//   Legendario → permanent aura: embers that rise from the body, following the bones
//   Mítico     → aura + orbiting light ribbons + special entrance (see Fx.entrance)
import * as THREE from 'three';
import type { SkinDef } from '@shared/characters/types.ts';
import type { FighterModel } from '../art/fighter.ts';

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'armR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];

const AURA_V = `
attribute float aSeed; attribute float aBone;
uniform float uT; uniform float uH; uniform vec3 uBones[15];
varying float vA; varying float vS;
void main(){
  float life = fract(uT * (0.35 + aSeed * 0.3) + aSeed * 17.0);
  vec3 b = uBones[int(aBone)];
  float ang = aSeed * 51.0 + uT * (0.6 + aSeed);
  vec3 p = b + vec3(cos(ang), 0.0, sin(ang)) * (0.12 + 0.1 * aSeed) * uH + vec3(0.0, life * 0.55 * uH, 0.0);
  p.x += sin(uT * 3.0 + aSeed * 40.0) * 0.04 * uH;
  vA = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.55, 1.0, life));
  vS = aSeed;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = (2.0 + aSeed * 3.5) * uH * (40.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const AURA_F = `
uniform vec3 uC; uniform float uI;
varying float vA; varying float vS;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d); a *= a;
  vec3 c = mix(uC, vec3(1.0), smoothstep(0.25, 0.0, d) * 0.6);
  gl_FragColor = vec4(c * a * vA * uI, 1.0);
}`;

export class SkinFx {
  readonly group = new THREE.Group();
  private aura: THREE.Points | null = null;
  private ribbons: THREE.Mesh[] = [];
  private bones: THREE.Bone[] = [];
  private uBones = Array.from({ length: 15 }, () => new THREE.Vector3());
  private t = 0;
  /** 0..1 visibility (hidden while invisible / dead) */
  visible = 1;
  private tmp = new THREE.Vector3();

  constructor(readonly model: FighterModel, readonly skin: SkinDef | undefined, readonly height: number) {
    const r = skin?.rarity;
    if (!skin || !(r === 'legendario' || r === 'mitico')) return;
    const color = new THREE.Color(skin.aura ?? 0xffc060);
    this.bones = BONES.map((n) => model.bones.get(n) ?? model.bones.get('hips')!).filter(Boolean);
    const n = r === 'mitico' ? 90 : 60;
    const geo = new THREE.BufferGeometry();
    const seed = new Float32Array(n), bone = new Float32Array(n);
    let s = 12345;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) { seed[i] = rnd(); bone[i] = Math.floor(rnd() * this.bones.length); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aBone', new THREE.BufferAttribute(bone, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: AURA_V, fragmentShader: AURA_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uH: { value: height }, uBones: { value: this.uBones }, uC: { value: color.clone().multiplyScalar(1.5) }, uI: { value: 1 } },
    });
    this.aura = new THREE.Points(geo, mat);
    this.aura.frustumCulled = false;
    this.group.add(this.aura);
    if (r === 'mitico') {
      // two thin light ribbons orbiting the body
      for (let k = 0; k < 2; k++) {
        const curve = new THREE.EllipseCurve(0, 0, 0.5, 0.5, 0, Math.PI * 1.25, false, 0);
        const pts = curve.getPoints(48).map((p) => new THREE.Vector3(p.x, 0, p.y));
        const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 5, false);
        const cols = new Float32Array(tube.attributes.position.count * 3);
        const pos = tube.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const a = Math.atan2(pos.getZ(i), pos.getX(i)); const f = ((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 1.25);
          const c = color.clone().multiplyScalar(2.5 * Math.min(1, f * 1.4));
          cols.set([c.r, c.g, c.b], i * 3);
        }
        tube.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        const m = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        m.scale.setScalar(height * 0.75);
        m.userData.k = k;
        this.ribbons.push(m);
        this.group.add(m);
      }
    }
  }

  update(dt: number) {
    if (!this.aura) return;
    this.t += dt;
    for (let i = 0; i < this.bones.length; i++) this.bones[i].getWorldPosition(this.uBones[i]);
    const u = (this.aura.material as THREE.ShaderMaterial).uniforms;
    u.uT.value = this.t;
    u.uI.value = this.visible;
    this.aura.visible = this.visible > 0.02;
    // ribbons are regular meshes: bring the world-space hips into the group's space
    this.group.updateWorldMatrix(true, false);
    const hips = this.group.worldToLocal(this.tmp.copy(this.uBones[0]));
    for (const m of this.ribbons) {
      const k = m.userData.k as number;
      m.position.copy(hips).y += this.height * (0.05 + k * 0.25);
      m.rotation.set(0.35 + k * 0.5, this.t * (2.2 + k * 0.7) * (k ? -1 : 1), 0.2 - k * 0.4);
      m.visible = this.visible > 0.02;
    }
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    this.group.removeFromParent();
  }
}
