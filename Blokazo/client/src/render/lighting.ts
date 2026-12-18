// Studio-grade lighting kit: generated HDR environment (PMREM), key/fill/rim rig with soft VSM
// shadows. Every stage and menu builds on this.
import * as THREE from 'three';

/** Procedural HDR environment: gradient dome + softbox panels, prefiltered with PMREM. */
export function makeEnvironment(renderer: THREE.WebGLRenderer, o: { top?: number; horizon?: number; bottom?: number; key?: number; warm?: number; cool?: number; intensity?: number } = {}) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(o.top ?? 0x1a2238) }, hor: { value: new THREE.Color(o.horizon ?? 0x5a4a52) }, bot: { value: new THREE.Color(o.bottom ?? 0x0a0a0e) }, k: { value: o.intensity ?? 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform float k; varying vec3 vP;
      void main(){ float y = vP.y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, bot, pow(-y, 0.4)); gl_FragColor = vec4(c * k, 1.0); }`,
  }));
  scene.add(dome);
  const panel = (color: number, intensity: number, pos: THREE.Vector3, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); scene.add(m);
  };
  panel(o.key ?? 0xfff2e0, 9, new THREE.Vector3(14, 18, 16), 14, 9); // key softbox
  panel(o.cool ?? 0x8fb4ff, 3.5, new THREE.Vector3(-20, 8, 10), 10, 16); // cool fill strip
  panel(o.warm ?? 0xffa060, 5, new THREE.Vector3(-6, 10, -22), 22, 5); // warm back strip
  panel(0xffffff, 2.2, new THREE.Vector3(0, 30, 0), 18, 18); // top
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.035);
  pm.dispose();
  scene.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt.texture;
}

export interface LightRig { key: THREE.DirectionalLight; fill: THREE.DirectionalLight; rim: THREE.DirectionalLight; rim2: THREE.DirectionalLight; hemi: THREE.HemisphereLight; group: THREE.Group }

export function makeLightRig(o: { key?: number; fill?: number; rim?: number; keyI?: number; shadowSize?: number; area?: number } = {}): LightRig {
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight(o.key ?? 0xfff0de, o.keyI ?? 3.2);
  key.position.set(5, 9, 7);
  key.castShadow = true;
  const S = o.area ?? 6;
  key.shadow.mapSize.set(o.shadowSize ?? 2048, o.shadowSize ?? 2048);
  Object.assign(key.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 0.5, far: 40 });
  key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(o.fill ?? 0x7d95c8, 0.9);
  fill.position.set(-7, 3, 6);
  const rim = new THREE.DirectionalLight(o.rim ?? 0xff8a40, 4.2);
  rim.position.set(-5, -0.25, -8);
  const rim2 = new THREE.DirectionalLight(0x9ab8ff, 2.2);
  rim2.position.set(7, -0.2, -7);
  const hemi = new THREE.HemisphereLight(0x3a4466, 0x120e0c, 0.35);
  group.add(key, key.target, fill, rim, rim2, hemi);
  return { key, fill, rim, rim2, hemi, group };
}

export function setupRenderer(canvas: HTMLCanvasElement, pixelRatio = Math.min(2, devicePixelRatio)) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true });
  r.setPixelRatio(pixelRatio);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}
