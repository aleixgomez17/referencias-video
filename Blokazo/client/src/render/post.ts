import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode,
  SMAAEffect, SMAAPreset, VignetteEffect, ChromaticAberrationEffect, Effect, BlendFunction, KernelSize,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export type Quality = 'baja' | 'media' | 'alta' | 'ultra';

/** Per-stage colour grade: lift/gamma/gain + saturation + temperature tint (applied after tone mapping). */
export interface Grade { lift?: [number, number, number]; gamma?: [number, number, number]; gain?: [number, number, number]; sat?: number; contrast?: number }

const GRADE_FRAG = /* glsl */ `
uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain; uniform float uSat; uniform float uContrast;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = clamp(inputColor.rgb, 0.0, 1.0);
  c = uGain * (c + uLift * (1.0 - c));
  c = pow(max(c, vec3(0.0)), 1.0 / max(uGamma, vec3(0.01)));
  // contrast around mid-grey in perceptual (gamma 2.2) space so the darks are not crushed
  vec3 g = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  g = (g - 0.5) * (1.0 + uContrast) + 0.5;
  c = pow(max(g, vec3(0.0)), vec3(2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}`;
export class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uLift', new THREE.Uniform(new THREE.Vector3(0, 0, 0))], ['uGamma', new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ['uGain', new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ['uSat', new THREE.Uniform(1.08)], ['uContrast', new THREE.Uniform(0.06)],
      ]),
    });
  }
  set(g: Grade) {
    const u = this.uniforms;
    (u.get('uLift')!.value as THREE.Vector3).set(...(g.lift ?? [0, 0, 0]));
    (u.get('uGamma')!.value as THREE.Vector3).set(...(g.gamma ?? [1, 1, 1]));
    (u.get('uGain')!.value as THREE.Vector3).set(...(g.gain ?? [1, 1, 1]));
    u.get('uSat')!.value = g.sat ?? 1.08;
    u.get('uContrast')!.value = g.contrast ?? 0.06;
  }
}

/**
 * Render → SSAO (N8AO) → selective bloom (HDR threshold: only emissives bloom) → ACES → grade →
 * vignette → chromatic aberration → SMAA.
 */
export class Post {
  readonly composer: EffectComposer;
  readonly bloom: BloomEffect;
  readonly vignette: VignetteEffect;
  readonly ca: ChromaticAberrationEffect;
  readonly grade = new GradeEffect();
  ao: InstanceType<typeof N8AOPostPass> | null = null;
  private renderPass: RenderPass;

  constructor(readonly renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, quality: Quality = 'alta') {
    renderer.toneMapping = THREE.NoToneMapping;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    const size = renderer.getSize(new THREE.Vector2());
    if (quality !== 'baja') {
      const ao = new N8AOPostPass(scene, camera, size.x, size.y);
      ao.configuration.aoRadius = 0.6;
      ao.configuration.distanceFalloff = 0.6;
      ao.configuration.intensity = 2.2;
      ao.configuration.gammaCorrection = false;
      ao.configuration.halfRes = quality !== 'ultra';
      ao.configuration.aoSamples = quality === 'media' ? 8 : 16;
      ao.configuration.denoiseSamples = quality === 'media' ? 4 : 8;
      this.ao = ao;
      this.composer.addPass(ao);
    }
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.3, intensity: 1.1, radius: 0.72, kernelSize: KernelSize.LARGE });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.vignette = new VignetteEffect({ offset: 0.28, darkness: 0.62 });
    this.ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.25 });
    const effects = quality === 'baja' ? [this.bloom, tone, this.grade, this.vignette] : [this.bloom, tone, this.grade, this.vignette, this.ca];
    this.composer.addPass(new EffectPass(camera, ...effects));
    if (quality !== 'baja') this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: quality === 'ultra' ? SMAAPreset.ULTRA : SMAAPreset.HIGH })));
  }
  setCamera(c: THREE.Camera) {
    for (const p of this.composer.passes) (p as unknown as { mainCamera: THREE.Camera }).mainCamera = c;
    if (this.ao) (this.ao as unknown as { camera: THREE.Camera }).camera = c;
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h); this.ao?.setSize(w, h); }
  render(dt: number) { this.composer.render(dt); }
}
