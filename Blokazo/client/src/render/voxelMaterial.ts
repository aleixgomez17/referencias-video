import * as THREE from 'three';

/**
 * Voxel material: MeshStandardMaterial driven by per-vertex attributes.
 *  - color (linear, AO baked)
 *  - aMat = [emissive, metalness, roughness]
 * Plus a coloured fresnel rim light (per character) to pop silhouettes off the background.
 */
export interface VoxelMaterialOpts {
  rim: number;
  rimStrength?: number;
  translucent?: boolean;
}

export interface VoxelUniforms {
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uFlash: { value: number }; // white hit flash 0..1
  uFlashColor: { value: THREE.Color };
  uDissolve: { value: number };
}

export function createVoxelMaterial(o: VoxelMaterialOpts): THREE.MeshStandardMaterial & { userData: { uniforms: VoxelUniforms } } {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    metalness: 0,
    transparent: !!o.translucent,
    opacity: o.translucent ? 0.62 : 1,
    depthWrite: !o.translucent,
    side: THREE.FrontSide,
    envMapIntensity: 0.7,
  });
  const uniforms: VoxelUniforms = {
    uRimColor: { value: new THREE.Color(o.rim) },
    uRimStrength: { value: o.rimStrength ?? 1.0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(1, 1, 1) },
    uDissolve: { value: 0 },
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aMat;\nvarying vec3 vMat;\nvarying vec3 vWorldN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;\nvWorldN = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vMat;
varying vec3 vWorldN;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uFlash;
uniform vec3 uFlashColor;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.z;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vMat.x;')
      .replace('#include <opaque_fragment>', `
{
  vec3 V = normalize(vViewPosition);
  float fres = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 1.5);
  // coloured back/top light: only faces turned toward the rim direction catch it
  float facing = clamp(dot(normalize(vWorldN), normalize(vec3(-0.55, 0.7, -0.45))), 0.0, 1.0);
  outgoingLight += uRimColor * (0.25 + 0.75 * fres) * facing * uRimStrength * 0.55;
  outgoingLight = mix(outgoingLight, uFlashColor * 2.2, uFlash);
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'voxel-' + (o.translucent ? 't' : 'o');
  return m as THREE.MeshStandardMaterial & { userData: { uniforms: VoxelUniforms } };
}
