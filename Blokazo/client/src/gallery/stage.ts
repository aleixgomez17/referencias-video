import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Vox } from '@shared/voxel/builder.ts';
import { meshVox } from '@shared/voxel/mesher.ts';
import { P } from '@shared/voxel/paint.ts';
import { metal, glow, shade } from '@shared/voxel/material.ts';
import { createVoxelMaterial } from '../render/voxelMaterial.ts';
import { VOXEL } from '../render/rig.ts';

/** Collector's-figure display plinth, built from voxels (top surface at y=0). */
export function buildPedestal(radius = 30): THREE.Group {
  const v = new Vox();
  const stone = P.tones(0x2b2540, 3, 0.1, 21);
  const top = P.checker(4, 0x3a3354, 0x342e4c);
  v.cyl('y', 0, 0, 0, radius + 4, -10, -7, stone);
  v.cyl('y', 0, 0, 0, radius + 2, -7, -3, P.stripes('y', 2, 0x322b4a, 0x29233d));
  v.cyl('y', 0, 0, 0, radius + 3, -3, -3, metal(0xd6a64a));
  v.cyl('y', 0, 0, 0, radius, -2, -1, top);
  // inner engraved ring
  v.torus('y', 0, -1, 0, radius - 6, 0.8, metal(0xb8893a), 'paint');
  // studs around the rim
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    v.set(Math.round(Math.cos(a) * (radius + 2)), -5, Math.round(Math.sin(a) * (radius + 2)), metal(shade(0xd6a64a, 1.1)));
  }
  const r = meshVox(v);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(r.opaque.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(r.opaque.normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(r.opaque.colors, 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(r.opaque.mats, 3));
  g.setIndex(new THREE.BufferAttribute(r.opaque.indices, 1));
  const mesh = new THREE.Mesh(g, createVoxelMaterial({ rim: 0x6a5aff, rimStrength: 0.3 }));
  mesh.receiveShadow = true; mesh.castShadow = true;
  mesh.scale.setScalar(VOXEL);
  mesh.position.y = -0.5 * VOXEL;
  const grp = new THREE.Group();
  grp.add(mesh);
  // glowing band (tinted per character)
  const ring = new THREE.Mesh(new THREE.TorusGeometry((radius + 2.6) * VOXEL, 0.6 * VOXEL, 6, 96), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -5 * VOXEL;
  ring.name = 'ring';
  grp.add(ring);
  return grp;
}
export function tintPedestal(p: THREE.Group, color: number, intensity = 3) {
  const ring = p.getObjectByName('ring') as THREE.Mesh;
  (ring.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(intensity);
}

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FRAG = `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBottom; uniform vec3 uAccent; uniform float uTime;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  float y = vDir.y;
  vec3 c = y > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.6, y)) : mix(uMid, uBottom, smoothstep(0.0, -0.3, y));
  // accent glow behind the character
  float a = atan(vDir.x, -vDir.z);
  float g = exp(-pow(a * 1.4, 2.0)) * exp(-pow((y - 0.12) * 3.0, 2.0));
  c += uAccent * g * 0.3;
  // drifting nebula
  vec2 uv = vec2(a * 2.0, y * 4.0);
  float n = noise(uv * 2.0 + vec2(uTime * 0.03, 0.0)) * 0.6 + noise(uv * 5.0 - vec2(0.0, uTime * 0.05)) * 0.4;
  c += uAccent * smoothstep(0.55, 0.9, n) * 0.12 * smoothstep(-0.1, 0.4, y);
  // stars
  vec2 sv = vec2(a * 60.0, y * 60.0);
  float s = step(0.993, hash(floor(sv))) * smoothstep(0.05, 0.4, y);
  c += vec3(s) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(floor(sv)) * 30.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly sky: THREE.Mesh;
  readonly key: THREE.DirectionalLight;
  readonly rim: THREE.DirectionalLight;
  readonly fill: THREE.PointLight;
  readonly hemi: THREE.HemisphereLight;
  readonly floor: THREE.Mesh;
  readonly beam: THREE.Mesh;
  private skyU: Record<string, THREE.IUniform>;

  constructor(renderer: THREE.WebGLRenderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.skyU = {
      uTop: { value: new THREE.Color(0x0b0a1f) }, uMid: { value: new THREE.Color(0x2a1d4a) }, uBottom: { value: new THREE.Color(0x0a0814) },
      uAccent: { value: new THREE.Color(0xff7a2a) }, uTime: { value: 0 },
    };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false }));
    this.scene.add(this.sky);

    this.hemi = new THREE.HemisphereLight(0xc4ccff, 0x3a2638, 0.5);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff0dc, 2.3);
    this.key.position.set(5.5, 7, 4);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = -4; sc.right = 4; sc.top = 5; sc.bottom = -2; sc.near = 1; sc.far = 25;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.02; this.key.shadow.radius = 4;
    this.scene.add(this.key, this.key.target);
    this.rim = new THREE.DirectionalLight(0xff7a2a, 3.2);
    this.rim.position.set(-4, 5, -6);
    this.scene.add(this.rim);
    this.fill = new THREE.PointLight(0x8fb0ff, 3, 14, 1.6);
    this.fill.position.set(-4, 2, 4);
    this.scene.add(this.fill);

    // reflective dark floor fading into the sky
    const fc = document.createElement('canvas'); fc.width = fc.height = 512;
    const g = fc.getContext('2d')!;
    const rg = g.createRadialGradient(256, 256, 30, 256, 256, 256);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.55, 'rgba(255,255,255,0.65)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'source-atop';
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
    const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x1b1630, roughness: 0.32, metalness: 0.4, map: ft, alphaMap: ft, transparent: true, envMapIntensity: 0.4 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.52;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // fake volumetric spotlight beam
    const beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(0xffe6c4) }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float fade = smoothstep(0.0, 0.9, vUv.y) * smoothstep(1.0, 0.75, vUv.y); float a = edge * (1.0 - vUv.y) * 0.045 * (0.9 + 0.1*sin(uTime*1.3)); gl_FragColor = vec4(uColor * a, 1.0); }',
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, 9, 48, 1, true), beamMat);
    this.beam.position.y = 3.8;
    this.scene.add(this.beam);
  }

  setAccent(color: number) {
    (this.skyU.uAccent.value as THREE.Color).set(color);
    this.rim.color.set(color);
    const c = new THREE.Color(color);
    const mid = new THREE.Color(0x24183f).lerp(c, 0.12);
    (this.skyU.uMid.value as THREE.Color).copy(mid);
  }

  update(t: number) {
    this.skyU.uTime.value = t;
    (this.beam.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
  }
}
