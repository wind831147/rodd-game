import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Zero-allocation sightline fade for foreground 3D props (trees/cacti/crystals).
 * When a prop sits between the camera and the battlefield center (0, 0), smoothly lowers
 * its material opacity to 0.25 so Hero & damage numbers stay unobstructed from any orbit angle.
 */
export function useForegroundFade(
  groupRef: RefObject<THREE.Group | null>,
  propX: number,
  propZ: number,
  enabled = true,
): void {
  useFrame(({ camera }, delta) => {
    if (!enabled) return;
    const group = groupRef.current;
    if (!group) return;

    const camX = camera.position.x;
    const camZ = camera.position.z;
    const camDistSq = camX * camX + camZ * camZ;
    if (camDistSq < 0.01) return;

    // Project prop onto segment from battlefield center (0,0) toward camera (camX, camZ)
    const t = (propX * camX + propZ * camZ) / camDistSq;
    // Perpendicular distance from prop to sightline ray
    const projX = camX * t;
    const projZ = camZ * t;
    const dx = propX - projX;
    const dz = propZ - projZ;
    const perpDistSq = dx * dx + dz * dz;

    const isObstructing = t > 0.18 && t < 1.05 && perpDistSq < 6.25;
    const targetOpacity = isObstructing ? 0.24 : 1.0;
    const step = Math.min(1, delta * 8);

    group.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mat = child.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const next = mat.opacity + (targetOpacity - mat.opacity) * step;
      if (Math.abs(next - mat.opacity) > 0.004) {
        mat.transparent = next < 0.99;
        mat.opacity = next;
      } else if (targetOpacity === 1 && mat.opacity !== 1) {
        mat.opacity = 1;
        mat.transparent = false;
      }
    });
  });
}
