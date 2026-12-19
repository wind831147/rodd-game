import * as THREE from 'three';
import type { PrototypePoseMode, PrototypeWeaponType } from './weaponPreviewData';

export const LEFT_SHOULDER = new THREE.Vector3(-0.37, 0.48, -0.02);
export const RIGHT_SHOULDER = new THREE.Vector3(0.37, 0.48, -0.02);
export const LEFT_HIP_OFFSET = new THREE.Vector3(-0.17, -0.04, 0);
export const RIGHT_HIP_OFFSET = new THREE.Vector3(0.17, -0.04, 0);

export const ARM_UPPER_LEN = 0.32;
export const ARM_LOWER_LEN = 0.32;
export const LEG_UPPER_LEN = 0.3;
export const LEG_LOWER_LEN = 0.3;

export interface WeaponPoseTarget {
  /** Root/pelvis world-ish height & z shift */
  pelvisY: number;
  pelvisZ: number;
  pelvisRotY: number;
  /** Torso pitch/yaw relative to pelvis */
  torsoRotX: number;
  torsoRotY: number;
  /** Head counter-rotation so hero stares straight at enemy (-Z) */
  headRotX: number;
  headRotY: number;
  capeRotX: number;
  /** Foot ankle target positions in character root space */
  leftFootPos: [number, number, number];
  rightFootPos: [number, number, number];
  /** Weapon grip position & rotation in UPPER-TORSO local space */
  weaponPos: [number, number, number];
  weaponRot: [number, number, number];
  leftHandFreeTarget?: [number, number, number];
  leftGripLocalY: number;
  useTwoHands: boolean;
}

const _dir = new THREE.Vector3();
const _ortho = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _segDir = new THREE.Vector3();
const _mid = new THREE.Vector3();

/**
 * Computes mid joint (elbow or knee) position for a 2-bone limb from root -> target.
 * Zero heap allocations per call.
 */
export function solveTwoBoneLimb(
  root: THREE.Vector3,
  target: THREE.Vector3,
  poleHint: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  outMid: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  _dir.subVectors(target, root);
  const rawDist = _dir.length();
  const maxReach = upperLen + lowerLen - 0.006;
  const minReach = Math.abs(upperLen - lowerLen) + 0.04;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist || minReach));

  if (rawDist > 0.0001) {
    _dir.multiplyScalar(1 / rawDist);
  } else {
    _dir.set(0, -1, 0);
  }

  outTarget.copy(root).addScaledVector(_dir, dist);

  const cosAngle = (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist);
  const clampedCos = Math.max(-1, Math.min(1, cosAngle));
  const along = clampedCos * upperLen;
  const bendHeight = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));

  const proj = poleHint.dot(_dir);
  _ortho.copy(poleHint).addScaledVector(_dir, -proj);
  if (_ortho.lengthSq() < 0.0001) {
    _ortho.set(0, 0, -1).addScaledVector(_dir, _dir.z);
  }
  _ortho.normalize();

  outMid.copy(root).addScaledVector(_dir, along).addScaledVector(_ortho, bendHeight);
}

/**
 * Aligns a group/mesh centered along the segment `from` -> `to`.
 * Assumes geometry extends along local +Y of length 1 (scaled by segment length).
 */
export function alignLimbSegment(obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  _segDir.subVectors(to, from);
  const len = _segDir.length();
  _mid.copy(from).addScaledVector(_segDir, 0.5);
  obj.position.copy(_mid);
  if (len > 0.0001) {
    _segDir.multiplyScalar(1 / len);
    obj.quaternion.setFromUnitVectors(_up, _segDir);
  }
  obj.scale.set(1, Math.max(0.05, len), 1);
}

function easeOutQuad(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - (1 - c) * (1 - c);
}

export function evaluatePreviewPose(
  weaponType: PrototypeWeaponType,
  poseMode: PrototypePoseMode,
  t: number,
  out: WeaponPoseTarget,
): void {
  const breathe = Math.sin(t * 2.6);

  // Default athletic knight stance: front foot forward-left, back foot braced right-rear
  out.pelvisY = 0.54 + breathe * 0.018;
  out.pelvisZ = 0;
  out.pelvisRotY = 0.14;
  out.torsoRotX = -0.05;
  out.torsoRotY = 0.12;
  out.headRotX = 0.05;
  out.headRotY = -0.26;
  out.capeRotX = -0.22 - Math.sin(t * 2.2) * 0.06;
  out.leftFootPos = [-0.21, 0.11, -0.22];
  out.rightFootPos = [0.22, 0.11, 0.19];
  out.leftHandFreeTarget = undefined;

  if (weaponType === 'one_hand_sword') {
    out.useTwoHands = false;
    out.leftGripLocalY = 0;

    if (poseMode === 'idle') {
      out.pelvisRotY = 0.1;
      out.torsoRotY = -0.06;
      out.headRotY = -0.04;
      // Right hand holds sword forward; blade edge & tip clearly confront enemy (-Z)
      out.weaponPos = [0.34, 0.24 + breathe * 0.018, -0.38];
      out.weaponRot = [-0.74 + breathe * 0.03, -0.04, -0.04];
      out.leftHandFreeTarget = [-0.42, 0.12 - breathe * 0.015, -0.18];
      return;
    }

    if (poseMode === 'guard') {
      out.pelvisY = 0.5;
      out.pelvisRotY = 0.18;
      out.torsoRotX = -0.1;
      out.torsoRotY = 0.1;
      out.headRotY = -0.28;
      out.weaponPos = [0.22, 0.44, -0.44];
      out.weaponRot = [-0.52, -0.28, 0.14];
      out.leftHandFreeTarget = [-0.28, 0.34, -0.36];
      out.leftFootPos = [-0.23, 0.11, -0.3];
      out.rightFootPos = [0.24, 0.11, 0.25];
      return;
    }

    if (poseMode === 'heavy') {
      const p = (t * 0.95) % 1;
      if (p < 0.38) {
        const w = easeOutQuad(p / 0.38);
        out.pelvisY = 0.56 + w * 0.04;
        out.torsoRotX = w * 0.22;
        out.torsoRotY = -w * 0.24;
        out.headRotY = -0.14 + w * 0.24;
        out.weaponPos = [0.32, 0.24 + w * 0.56, -0.38 + w * 0.2];
        out.weaponRot = [-0.74 + w * 1.25, 0.24 * w, -0.04];
        out.leftHandFreeTarget = [-0.42, 0.12 + w * 0.18, -0.18 - w * 0.14];
        out.capeRotX = -0.22 - w * 0.42;
      } else if (p < 0.62) {
        const s = (p - 0.38) / 0.24;
        const slam = s * s;
        out.pelvisY = 0.6 - slam * 0.13;
        out.pelvisZ = -slam * 0.24;
        out.torsoRotX = 0.22 - slam * 0.56;
        out.torsoRotY = -0.24 + slam * 0.44;
        out.headRotX = slam * 0.3;
        out.weaponPos = [0.32 - slam * 0.14, 0.8 - slam * 0.68, -0.18 - slam * 0.36];
        out.weaponRot = [0.51 - slam * 2.15, 0.24 - slam * 0.4, -0.04];
        out.leftFootPos = [-0.21, 0.11, -0.22 - slam * 0.28];
        out.capeRotX = -0.64 - slam * 0.28;
      } else {
        const r = easeOutQuad((p - 0.62) / 0.38);
        const inv = 1 - r;
        out.pelvisY = 0.47 * inv + 0.54 * r;
        out.pelvisZ = -0.24 * inv;
        out.torsoRotX = -0.34 * inv - 0.05 * r;
        out.torsoRotY = 0.2 * inv - 0.06 * r;
        out.weaponPos = [0.18 * inv + 0.34 * r, 0.12 * inv + 0.24 * r, -0.54 * inv - 0.38 * r];
        out.weaponRot = [-1.64 * inv - 0.74 * r, -0.16 * inv - 0.04 * r, -0.04];
        out.leftFootPos = [-0.21, 0.11, -0.5 * inv - 0.22 * r];
      }
      return;
    }

    // One-hand crisp diagonal slash loop
    const p = (t * 1.45) % 1;
    if (p < 0.28) {
      const w = easeOutQuad(p / 0.28);
      out.torsoRotY = -0.06 - w * 0.38;
      out.headRotY = w * 0.38;
      out.weaponPos = [0.34 + w * 0.08, 0.24 + w * 0.44, -0.38 + w * 0.2];
      out.weaponRot = [-0.74 + w * 0.96, 0.38 * w, -0.18 * w];
      out.leftHandFreeTarget = [-0.4, 0.12 + w * 0.12, -0.18 - w * 0.12];
    } else if (p < 0.56) {
      const s = easeOutQuad((p - 0.28) / 0.28);
      out.pelvisY = 0.54 - s * 0.06;
      out.pelvisZ = -s * 0.16;
      out.torsoRotX = -0.05 - s * 0.22;
      out.torsoRotY = -0.44 + s * 0.88;
      out.weaponPos = [0.42 - s * 0.42, 0.68 - s * 0.5, -0.18 - s * 0.36];
      out.weaponRot = [0.22 - s * 1.78, 0.38 - s * 0.76, -0.18 + s * 0.65];
      out.leftFootPos = [-0.21, 0.11, -0.22 - s * 0.18];
      out.capeRotX = -0.22 - s * 0.45;
    } else {
      const r = easeOutQuad((p - 0.56) / 0.44);
      const inv = 1 - r;
      out.pelvisY = 0.48 * inv + 0.54 * r;
      out.pelvisZ = -0.16 * inv;
      out.torsoRotX = -0.27 * inv - 0.05 * r;
      out.torsoRotY = 0.44 * inv - 0.06 * r;
      out.weaponPos = [0.0 * inv + 0.34 * r, 0.18 * inv + 0.24 * r, -0.54 * inv - 0.38 * r];
      out.weaponRot = [-1.56 * inv - 0.74 * r, -0.38 * inv - 0.04 * r, 0.47 * inv - 0.04 * r];
      out.leftFootPos = [-0.21, 0.11, -0.4 * inv - 0.22 * r];
    }
    return;
  }

  // Two-handed weapons: BOTH HANDS locked directly onto the weapon grip!
  out.useTwoHands = true;

  if (weaponType === 'two_hand_sword') {
    out.leftGripLocalY = -0.24;

    if (poseMode === 'idle') {
      // Reference-photo stance: side-angled chest, low knees, BOTH hands forward at lower-chest height,
      // blade FLAT visible from the side & razor EDGE + TIP pointing straight forward-up at enemy (-Z)!
      out.pelvisY = 0.52 + breathe * 0.015;
      out.pelvisRotY = 0.18;
      out.torsoRotX = -0.08;
      out.torsoRotY = 0.22;
      out.headRotX = 0.08;
      out.headRotY = -0.4;
      out.weaponPos = [0.03, 0.34 + breathe * 0.016, -0.46];
      // Counter-rotate Y by -(pelvisRotY + torsoRotY) so blade edge points straight toward world -Z enemy!
      out.weaponRot = [-0.6 + breathe * 0.025, -0.4, -0.04];
      out.leftFootPos = [-0.22, 0.11, -0.26];
      out.rightFootPos = [0.24, 0.11, 0.22];
      return;
    }

    if (poseMode === 'guard') {
      out.pelvisY = 0.48;
      out.pelvisRotY = 0.22;
      out.torsoRotX = -0.1;
      out.torsoRotY = 0.2;
      out.headRotX = 0.1;
      out.headRotY = -0.42;
      out.weaponPos = [-0.02, 0.42, -0.48];
      out.weaponRot = [-0.42, -0.42, 0.28];
      out.leftFootPos = [-0.24, 0.11, -0.3];
      out.rightFootPos = [0.26, 0.11, 0.24];
      return;
    }

    if (poseMode === 'heavy') {
      const p = (t * 0.8) % 1;
      if (p < 0.42) {
        const w = easeOutQuad(p / 0.42);
        out.pelvisY = 0.52 + w * 0.06;
        out.pelvisRotY = 0.18 * (1 - w);
        out.torsoRotX = -0.08 + w * 0.3;
        out.torsoRotY = 0.22 * (1 - w);
        out.headRotY = -0.4 * (1 - w);
        out.weaponPos = [0.03, 0.34 + w * 0.54, -0.46 + w * 0.26];
        out.weaponRot = [-0.6 + w * 1.12, -0.4 * (1 - w), -0.04 * (1 - w)];
        out.capeRotX = -0.22 - w * 0.55;
      } else if (p < 0.66) {
        const s = (p - 0.42) / 0.24;
        const slam = s * s;
        out.pelvisY = 0.58 - slam * 0.14;
        out.pelvisZ = -slam * 0.26;
        out.pelvisRotY = 0;
        out.torsoRotX = 0.22 - slam * 0.6;
        out.torsoRotY = 0;
        out.headRotX = slam * 0.3;
        out.headRotY = 0;
        out.weaponPos = [0.03, 0.88 - slam * 0.66, -0.2 - slam * 0.36];
        out.weaponRot = [0.52 - slam * 2.18, 0, 0];
        out.leftFootPos = [-0.22, 0.11, -0.26 - slam * 0.26];
        out.capeRotX = -0.77 - slam * 0.2;
      } else {
        const r = easeOutQuad((p - 0.66) / 0.34);
        const inv = 1 - r;
        out.pelvisY = 0.44 * inv + 0.52 * r;
        out.pelvisZ = -0.26 * inv;
        out.pelvisRotY = 0.18 * r;
        out.torsoRotX = -0.38 * inv - 0.08 * r;
        out.torsoRotY = 0.22 * r;
        out.headRotX = 0.3 * inv + 0.08 * r;
        out.headRotY = -0.4 * r;
        out.weaponPos = [0.03, 0.22 * inv + 0.34 * r, -0.56 * inv - 0.46 * r];
        out.weaponRot = [-1.66 * inv - 0.6 * r, -0.4 * r, -0.04 * r];
        out.leftFootPos = [-0.22, 0.11, -0.52 * inv - 0.26 * r];
      }
      return;
    }

    // Two-hand sword broad forward slash (leading with blade edge!)
    const p = (t * 1.15) % 1;
    if (p < 0.34) {
      const w = easeOutQuad(p / 0.34);
      out.torsoRotX = -0.08 + w * 0.2;
      out.torsoRotY = 0.22 - w * 0.62;
      out.headRotY = -0.4 + w * 0.62;
      out.weaponPos = [0.03 + w * 0.14, 0.34 + w * 0.36, -0.46 + w * 0.2];
      out.weaponRot = [-0.6 + w * 0.88, -0.4 + w * 0.62, -0.04 - w * 0.24];
    } else if (p < 0.62) {
      const s = easeOutQuad((p - 0.34) / 0.28);
      out.pelvisY = 0.52 - s * 0.08;
      out.pelvisZ = -s * 0.22;
      out.torsoRotX = 0.12 - s * 0.4;
      out.torsoRotY = -0.4 + s * 0.92;
      out.headRotY = 0.22 - s * 0.92;
      out.weaponPos = [0.17 - s * 0.24, 0.7 - s * 0.5, -0.26 - s * 0.3];
      out.weaponRot = [0.28 - s * 1.92, 0.22 - s * 0.92, -0.28 + s * 0.8];
      out.leftFootPos = [-0.22, 0.11, -0.26 - s * 0.2];
      out.capeRotX = -0.22 - s * 0.48;
    } else {
      const r = easeOutQuad((p - 0.62) / 0.38);
      const inv = 1 - r;
      out.pelvisY = 0.44 * inv + 0.52 * r;
      out.pelvisZ = -0.22 * inv;
      out.torsoRotX = -0.28 * inv - 0.08 * r;
      out.torsoRotY = 0.52 * inv + 0.22 * r;
      out.headRotY = -0.7 * inv - 0.4 * r;
      out.weaponPos = [-0.07 * inv + 0.03 * r, 0.2 * inv + 0.34 * r, -0.56 * inv - 0.46 * r];
      out.weaponRot = [-1.64 * inv - 0.6 * r, -0.7 * inv - 0.4 * r, 0.52 * inv - 0.04 * r];
      out.leftFootPos = [-0.22, 0.11, -0.46 * inv - 0.26 * r];
    }
    return;
  }

  // great_hammer (weighted two-hand grip + heavy overhead slam)
  out.leftGripLocalY = -0.28;

  if (poseMode === 'idle') {
    out.pelvisY = 0.5 + breathe * 0.015;
    out.pelvisRotY = 0.16;
    out.torsoRotX = -0.06;
    out.torsoRotY = 0.16;
    out.headRotY = -0.32;
    out.weaponPos = [0.08, 0.36 + breathe * 0.016, -0.4];
    out.weaponRot = [-0.42 + breathe * 0.02, -0.32, -0.22];
    out.leftFootPos = [-0.24, 0.11, -0.24];
    out.rightFootPos = [0.24, 0.11, 0.22];
    return;
  }

  if (poseMode === 'guard') {
    out.pelvisY = 0.48;
    out.pelvisRotY = 0.18;
    out.torsoRotX = -0.08;
    out.torsoRotY = 0.14;
    out.headRotY = -0.32;
    out.weaponPos = [0.04, 0.36, -0.48];
    out.weaponRot = [-0.48, -0.3, 0.38];
    out.leftFootPos = [-0.25, 0.11, -0.28];
    out.rightFootPos = [0.25, 0.11, 0.24];
    return;
  }

  const speed = poseMode === 'heavy' ? 0.68 : 0.88;
  const p = (t * speed) % 1;
  if (p < 0.46) {
    const w = easeOutQuad(p / 0.46);
    out.pelvisY = 0.5 + w * 0.08;
    out.pelvisRotY = 0.16 * (1 - w);
    out.torsoRotX = -0.06 + w * 0.34;
    out.torsoRotY = 0.16 * (1 - w);
    out.headRotY = -0.32 * (1 - w);
    out.weaponPos = [0.08 * (1 - w) + 0.02 * w, 0.36 + w * 0.52, -0.4 + w * 0.22];
    out.weaponRot = [-0.42 + w * 1.05, -0.32 * (1 - w), -0.22 * (1 - w)];
    out.capeRotX = -0.22 - w * 0.55;
  } else if (p < 0.68) {
    const s = (p - 0.46) / 0.22;
    const slam = s * s;
    out.pelvisY = 0.58 - slam * 0.14;
    out.pelvisZ = -slam * 0.28;
    out.pelvisRotY = 0;
    out.torsoRotX = 0.28 - slam * 0.68;
    out.torsoRotY = 0;
    out.headRotX = slam * 0.34;
    out.headRotY = 0;
    out.weaponPos = [0.02, 0.88 - slam * 0.72, -0.18 - slam * 0.38];
    out.weaponRot = [0.63 - slam * 2.42, 0, 0];
    out.leftFootPos = [-0.24, 0.11, -0.24 - slam * 0.26];
    out.capeRotX = -0.77 - slam * 0.22;
  } else {
    const r = easeOutQuad((p - 0.68) / 0.32);
    const inv = 1 - r;
    out.pelvisY = 0.44 * inv + 0.5 * r;
    out.pelvisZ = -0.28 * inv;
    out.pelvisRotY = 0.16 * r;
    out.torsoRotX = -0.4 * inv - 0.06 * r;
    out.torsoRotY = 0.16 * r;
    out.headRotX = 0.34 * inv + 0.06 * r;
    out.headRotY = -0.32 * r;
    out.weaponPos = [0.02 * inv + 0.08 * r, 0.16 * inv + 0.36 * r, -0.56 * inv - 0.4 * r];
    out.weaponRot = [-1.79 * inv - 0.42 * r, -0.32 * r, -0.22 * r];
    out.leftFootPos = [-0.24, 0.11, -0.5 * inv - 0.24 * r];
  }
}
