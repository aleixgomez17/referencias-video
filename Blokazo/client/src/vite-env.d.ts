/// <reference types="vite/client" />
declare module 'n8ao' {
  import type { Pass } from 'postprocessing';
  import type { Camera, Scene } from 'three';
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number);
    configuration: Record<string, number | boolean | object>;
    setSize(w: number, h: number): void;
    setQualityMode(mode: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void;
  }
}
/** fingerprint of the simulation sources, baked in by vite.config.ts (online version check) */
declare const __SIM_HASH__: string;
