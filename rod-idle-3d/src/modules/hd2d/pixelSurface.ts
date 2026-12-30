import * as THREE from 'three';

/** Texture pixels per world unit on every surface, whatever the size of the object */
const CELLS_PER_UNIT = 14;

type ShaderPatch = THREE.Material['onBeforeCompile'];

/**
 * Speckles a material like a hand-made pixel texture. The pattern is computed from the object's
 * own coordinates, so it needs no UVs or images and stays put while the object moves.
 */
const patchShader: ShaderPatch = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCellPosition;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vCellPosition = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vCellPosition;
      float cellHash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        // Step a little below the face, or cells flicker where a face lies on a cell border
        vec3 face = normalize(cross(dFdx(vCellPosition), dFdy(vCellPosition)));
        vec3 cell = floor((vCellPosition - face * 0.02) * ${CELLS_PER_UNIT.toFixed(1)});
        float fine = cellHash(cell);
        float patchNoise = cellHash(floor(cell / 4.0) + 71.0);
        float shade = fine < 0.14 ? 0.72 : fine < 0.4 ? 0.88 : fine < 0.86 ? 1.0 : 1.16;
        shade *= patchNoise < 0.35 ? 0.86 : patchNoise < 0.75 ? 1.0 : 1.08;
        vec3 tint = patchNoise < 0.35 ? vec3(0.92, 1.0, 1.08) : vec3(1.06, 1.0, 0.9);
        diffuseColor.rgb *= shade * tint;
      }`,
    );
};

const cacheKey = () => 'hd2d-pixel-surface';

/**
 * The scene picture's alpha tells the lens how much of a pixel is a see-through effect: slashes
 * write no depth, so over the sky they would be blurred like the sky. The sky clears alpha to 0;
 * scenery must leave it alone, whether solid or see-through.
 */
export function keepFocusAlpha(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.Material)) return;
    const material = child.material;
    if (material.blending !== THREE.NormalBlending) return;
    material.blending = THREE.CustomBlending;
    material.blendSrcAlpha = THREE.ZeroFactor;
    material.blendDstAlpha = THREE.OneFactor;
  });
}

/** Call after new meshes were added; materials that are already done are skipped */
export function applyPixelSurface(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = child.material;
    if (!(material instanceof THREE.MeshStandardMaterial) || material.onBeforeCompile === patchShader) return;
    material.onBeforeCompile = patchShader;
    material.customProgramCacheKey = cacheKey;
    material.needsUpdate = true;
  });
}
