import type { ReactNode } from 'react';
import { createPortal } from '@react-three/fiber';
import type { Object3D } from 'three';

/**
 * Rings on the floor under a fighter. Without a host they are ordinary children of the model.
 * HD-2D passes a group of the real scene as host: there the model itself is only drawn into a
 * sprite, and rings inside it would look painted on a cardboard figure.
 */
export function GroundMarks({ host, children }: { host?: Object3D; children: ReactNode }) {
  return host ? createPortal(children, host) : children;
}
