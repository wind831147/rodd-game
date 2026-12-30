type Vec3 = [number, number, number];

interface Hd2dView {
  position: Vec3;
  target: Vec3;
  fov: number;
}

const DEG = Math.PI / 180;

function orbitView(azimuth: number, pitch: number, distance: number, target: Vec3, fov: number): Hd2dView {
  const flat = Math.cos(pitch * DEG) * distance;
  return {
    position: [
      target[0] + Math.sin(azimuth * DEG) * flat,
      target[1] + Math.sin(pitch * DEG) * distance,
      target[2] + Math.cos(azimuth * DEG) * flat,
    ],
    target,
    fov,
  };
}

/**
 * Low side views through a long lens: enemies left, hero right. The azimuth stays within 50
 * degrees, so +x is still to the right on screen and the damage numbers keep their sides.
 * Phones turn towards the front, otherwise three enemies do not fit the width.
 */
const WIDE = orbitView(-46, 17, 17.5, [-0.25, 1.62, -0.35], 28.5);
const NARROW = orbitView(-40, 18, 19, [-0.3, 1.5, -0.4], 36);
const PORTRAIT = orbitView(-26, 20, 20, [-0.3, 1.25, -0.35], 35);
const TALL = orbitView(-24, 21, 21, [-0.65, 1.1, -0.5], 40);

export function getHd2dView(aspect: number): Hd2dView {
  return aspect < 0.6 ? TALL : aspect < 0.72 ? PORTRAIT : aspect < 1 ? NARROW : WIDE;
}

/** Sprites turn with the camera but have no real sides, so the orbit is kept narrow */
export const HD2D_ORBIT = {
  minDistance: 13,
  maxDistance: 23,
  minPolarAngle: 62 * DEG,
  maxPolarAngle: 80 * DEG,
  minAzimuthAngle: -62 * DEG,
  maxAzimuthAngle: -12 * DEG,
};

/** Everything is upscaled pixels and blur, so sharper than this is wasted */
export const HD2D_DPR: [number, number] = [1, 1.5];
