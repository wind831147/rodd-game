type Vec3 = [number, number, number];

export interface CameraView {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/** Must return the same object for the same screen class: a new one resets the camera */
export type GetCameraView = (aspect: number) => CameraView;

/** Boss heads stay below the enemy card; portrait phones look more head-on so side enemies fit the width */
export const WIDE_VIEW: CameraView = { position: [-3.8, 4.59, 8.63], target: [0, 1.5, -0.4], fov: 44 };
const NARROW_VIEW: CameraView = { ...WIDE_VIEW, fov: 51 };
const PORTRAIT_VIEW: CameraView = { position: [-3.7, 4.3, 8.5], target: [-0.2, 1.0, -0.4], fov: 58 };

export function getCameraView(aspect: number): CameraView {
  return aspect < 0.72 ? PORTRAIT_VIEW : aspect < 1.0 ? NARROW_VIEW : WIDE_VIEW;
}

/** World units the picture is high at the distance of `point`; text shrinks as this grows */
function getVisibleHeight(view: CameraView, point: Vec3): number {
  const [x, y, z] = view.position;
  return 2 * Math.tan((view.fov * Math.PI) / 360) * Math.hypot(point[0] - x, point[1] - y, point[2] - z);
}

/** How much larger floating text must be under `view` to look as big as under the 3D camera */
export function getTextScale(view: CameraView, aspect: number, point: Vec3): number {
  return getVisibleHeight(view, point) / getVisibleHeight(getCameraView(aspect), point);
}
