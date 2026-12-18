import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode,
  SMAAEffect, SMAAPreset, VignetteEffect, ChromaticAberrationEffect, HueSaturationEffect, BrightnessContrastEffect,
  KernelSize,
} from 'postprocessing';

export type Quality = 'baja' | 'media' | 'alta' | 'ultra';

/**
 * Post stack: selective bloom (HDR threshold so only emissives bloom) → grade → ACES → vignette → CA → SMAA.
 */
export class Post {
  readonly composer: EffectComposer;
  readonly bloom: BloomEffect;
  readonly vignette: VignetteEffect;
  readonly ca: ChromaticAberrationEffect;
  readonly hue: HueSaturationEffect;
  readonly bc: BrightnessContrastEffect;
  private renderPass: RenderPass;
  enabled = true;

  constructor(readonly renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, quality: Quality = 'alta') {
    renderer.toneMapping = THREE.NoToneMapping;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new BloomEffect({
      mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.35, intensity: 0.85, radius: 0.6,
      kernelSize: KernelSize.LARGE,
    });
    this.hue = new HueSaturationEffect({ saturation: 0.12 });
    this.bc = new BrightnessContrastEffect({ contrast: 0.06 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.vignette = new VignetteEffect({ offset: 0.32, darkness: 0.55 });
    this.ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.2 });
    const smaa = new SMAAEffect({ preset: quality === 'ultra' ? SMAAPreset.ULTRA : SMAAPreset.HIGH });
    const effects = quality === 'baja' ? [this.bloom, tone, this.vignette] : [this.bloom, this.hue, this.bc, tone, this.vignette, this.ca];
    this.composer.addPass(new EffectPass(camera, ...effects));
    if (quality !== 'baja') this.composer.addPass(new EffectPass(camera, smaa));
  }

  setCamera(c: THREE.Camera) {
    this.renderPass.mainCamera = c;
    for (const p of this.composer.passes) (p as unknown as { mainCamera: THREE.Camera }).mainCamera = c;
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h); }
  render(dt: number) { this.composer.render(dt); }
}
