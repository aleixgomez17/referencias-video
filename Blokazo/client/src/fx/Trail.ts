// Weapon / limb smear: a ribbon between the tip and the base of the striking limb over the last
// frames of the swing, additive, fading with age (bright edge at the tip).
import * as THREE from 'three';

const K = 16;
const VERT = /* glsl */ `
attribute float aA; attribute float aEdge;
varying float vA; varying float vEdge;
void main() { vA = aA; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform vec3 uColor; varying float vA; varying float vEdge;
void main() {
  float a = vA * (0.08 + 0.72 * pow(vEdge, 2.2));
  gl_FragColor = vec4(uColor * a * (1.0 + vEdge * 1.5), a);
}`;

export class Trail {
  readonly mesh: THREE.Mesh;
  private pts: { tip: THREE.Vector3; base: THREE.Vector3; age: number }[] = [];
  private pos = new Float32Array(K * 2 * 3);
  private aA = new Float32Array(K * 2);
  private geo = new THREE.BufferGeometry();
  readonly mat: THREE.ShaderMaterial;
  constructor(color: number, hdr = 2.4) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aA', new THREE.BufferAttribute(this.aA, 1).setUsage(THREE.DynamicDrawUsage));
    const edge = new Float32Array(K * 2);
    for (let i = 0; i < K; i++) { edge[i * 2] = 1; edge[i * 2 + 1] = 0; }
    this.geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
    const idx: number[] = [];
    for (let i = 0; i < K - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(hdr) } },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
  }
  setColor(c: number, hdr = 2.4) { (this.mat.uniforms.uColor.value as THREE.Color).setHex(c).multiplyScalar(hdr); }
  /** push a sample (when the limb is striking) and age the old ones */
  update(dt: number, tip: THREE.Vector3 | null, base: THREE.Vector3 | null) {
    for (const p of this.pts) p.age += dt;
    if (tip && base) {
      const last = this.pts[0];
      // subdivide fast arcs so the ribbon stays smooth
      if (last && last.age > 0) {
        const steps = Math.min(3, Math.floor(last.tip.distanceTo(tip) / 0.25));
        for (let s = 1; s <= steps; s++) {
          const t = s / (steps + 1);
          this.pts.unshift({ tip: last.tip.clone().lerp(tip, t), base: last.base.clone().lerp(base, t), age: last.age * (1 - t) });
        }
      }
      this.pts.unshift({ tip: tip.clone(), base: base.clone(), age: 0 });
    }
    const maxAge = 0.12;
    this.pts = this.pts.filter((p) => p.age < maxAge).slice(0, K);
    const n = this.pts.length;
    for (let i = 0; i < K; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      if (!p) { this.aA[i * 2] = this.aA[i * 2 + 1] = 0; continue; }
      this.pos.set([p.tip.x, p.tip.y, p.tip.z, p.base.x, p.base.y, p.base.z], i * 6);
      const a = i < n ? (1 - p.age / maxAge) * (1 - i / K) : 0;
      this.aA[i * 2] = a; this.aA[i * 2 + 1] = a;
    }
    this.mesh.visible = n > 1;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aA.needsUpdate = true;
  }
  clear() { this.pts = []; this.mesh.visible = false; }
}
