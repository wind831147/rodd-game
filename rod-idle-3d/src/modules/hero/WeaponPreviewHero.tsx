import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WeaponMeshes } from './WeaponMeshes';
import {
  ArmLowerSegment,
  ArmUpperSegment,
  ArticulatedBoot,
  ElbowJoint,
  GauntletHand,
  KneeJoint,
  ShinSegment,
  ThighSegment,
} from './weaponPreviewParts';
import type { PrototypePoseMode, PrototypeWeaponType } from './weaponPreviewData';
import {
  ARM_LOWER_LEN,
  ARM_UPPER_LEN,
  LEFT_HIP_OFFSET,
  LEFT_SHOULDER,
  LEG_LOWER_LEN,
  LEG_UPPER_LEN,
  RIGHT_HIP_OFFSET,
  RIGHT_SHOULDER,
  type WeaponPoseTarget,
  alignLimbSegment,
  evaluatePreviewPose,
  solveTwoBoneLimb,
} from './weaponPreviewPose';

interface WeaponPreviewHeroProps {
  weaponType: PrototypeWeaponType;
  poseMode: PrototypePoseMode;
  playbackRate: number;
}

const LEFT_ARM_POLE = new THREE.Vector3(-0.78, -0.45, 0.36);
const RIGHT_ARM_POLE = new THREE.Vector3(0.78, -0.45, 0.36);
const KNEE_POLE = new THREE.Vector3(0, 0.15, -1);

const _rTarget = new THREE.Vector3();
const _lTarget = new THREE.Vector3();
const _rElbow = new THREE.Vector3();
const _lElbow = new THREE.Vector3();
const _rHandClamped = new THREE.Vector3();
const _lHandClamped = new THREE.Vector3();
const _gripLocalOffset = new THREE.Vector3();
const _weaponQuat = new THREE.Quaternion();
const _weaponEuler = new THREE.Euler();

const _pelvisPos = new THREE.Vector3();
const _pelvisQuat = new THREE.Quaternion();
const _pelvisEuler = new THREE.Euler();
const _lHipWorld = new THREE.Vector3();
const _rHipWorld = new THREE.Vector3();
const _lFootTarget = new THREE.Vector3();
const _rFootTarget = new THREE.Vector3();
const _lKnee = new THREE.Vector3();
const _rKnee = new THREE.Vector3();
const _lAnkle = new THREE.Vector3();
const _rAnkle = new THREE.Vector3();

const _poseState: WeaponPoseTarget = {
  pelvisY: 0.54,
  pelvisZ: 0,
  pelvisRotY: 0,
  torsoRotX: 0,
  torsoRotY: 0,
  headRotX: 0,
  headRotY: 0,
  capeRotX: -0.22,
  leftFootPos: [-0.21, 0.11, -0.22],
  rightFootPos: [0.22, 0.11, 0.19],
  weaponPos: [0, 0.3, -0.4],
  weaponRot: [0, 0, 0],
  leftGripLocalY: 0,
  useTwoHands: false,
};

export function WeaponPreviewHero({
  weaponType,
  poseMode,
  playbackRate,
}: WeaponPreviewHeroProps) {
  const pelvisRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Group>(null);
  const weaponSocketRef = useRef<THREE.Group>(null);

  const lUpperArmRef = useRef<THREE.Group>(null);
  const lElbowRef = useRef<THREE.Group>(null);
  const lLowerArmRef = useRef<THREE.Group>(null);
  const lHandRef = useRef<THREE.Group>(null);

  const rUpperArmRef = useRef<THREE.Group>(null);
  const rElbowRef = useRef<THREE.Group>(null);
  const rLowerArmRef = useRef<THREE.Group>(null);
  const rHandRef = useRef<THREE.Group>(null);

  const lThighRef = useRef<THREE.Group>(null);
  const lKneeRef = useRef<THREE.Group>(null);
  const lShinRef = useRef<THREE.Group>(null);
  const lBootRef = useRef<THREE.Group>(null);

  const rThighRef = useRef<THREE.Group>(null);
  const rKneeRef = useRef<THREE.Group>(null);
  const rShinRef = useRef<THREE.Group>(null);
  const rBootRef = useRef<THREE.Group>(null);

  const animTimeRef = useRef(0);

  useFrame((_, delta) => {
    const pelvis = pelvisRef.current;
    const torso = torsoRef.current;
    const head = headRef.current;
    const cape = capeRef.current;
    const weaponSocket = weaponSocketRef.current;
    if (!pelvis || !torso || !head || !cape || !weaponSocket) return;

    animTimeRef.current += Math.min(delta, 0.05) * playbackRate;
    evaluatePreviewPose(weaponType, poseMode, animTimeRef.current, _poseState);

    // 1. Pelvis, Torso twist, Head gaze lock toward enemy (-Z)
    pelvis.position.set(0, _poseState.pelvisY, _poseState.pelvisZ);
    pelvis.rotation.set(0, _poseState.pelvisRotY, 0);
    torso.rotation.set(_poseState.torsoRotX, _poseState.torsoRotY, 0);
    head.rotation.set(_poseState.headRotX, _poseState.headRotY, 0);
    cape.rotation.x = _poseState.capeRotX;

    // 2. Weapon socket (in upper-torso local space)
    weaponSocket.position.set(..._poseState.weaponPos);
    weaponSocket.rotation.set(..._poseState.weaponRot);

    // 3. Arms 2-bone IK (shoulder -> elbow -> grip wrist)
    _rTarget.set(..._poseState.weaponPos);
    if (_poseState.useTwoHands) {
      _weaponEuler.set(..._poseState.weaponRot);
      _weaponQuat.setFromEuler(_weaponEuler);
      _gripLocalOffset.set(0, _poseState.leftGripLocalY, 0).applyQuaternion(_weaponQuat);
      _lTarget.copy(_rTarget).add(_gripLocalOffset);
    } else if (_poseState.leftHandFreeTarget) {
      _lTarget.set(..._poseState.leftHandFreeTarget);
    } else {
      _lTarget.set(-0.42, 0.12, -0.18);
    }

    solveTwoBoneLimb(RIGHT_SHOULDER, _rTarget, RIGHT_ARM_POLE, ARM_UPPER_LEN, ARM_LOWER_LEN, _rElbow, _rHandClamped);
    solveTwoBoneLimb(LEFT_SHOULDER, _lTarget, LEFT_ARM_POLE, ARM_UPPER_LEN, ARM_LOWER_LEN, _lElbow, _lHandClamped);

    if (rUpperArmRef.current) alignLimbSegment(rUpperArmRef.current, RIGHT_SHOULDER, _rElbow);
    if (rElbowRef.current) rElbowRef.current.position.copy(_rElbow);
    if (rLowerArmRef.current) alignLimbSegment(rLowerArmRef.current, _rElbow, _rHandClamped);
    if (rHandRef.current) {
      rHandRef.current.position.copy(_rHandClamped);
      rHandRef.current.quaternion.copy(weaponSocket.quaternion);
    }

    if (lUpperArmRef.current) alignLimbSegment(lUpperArmRef.current, LEFT_SHOULDER, _lElbow);
    if (lElbowRef.current) lElbowRef.current.position.copy(_lElbow);
    if (lLowerArmRef.current) alignLimbSegment(lLowerArmRef.current, _lElbow, _lHandClamped);
    if (lHandRef.current) {
      lHandRef.current.position.copy(_lHandClamped);
      if (_poseState.useTwoHands) {
        lHandRef.current.quaternion.copy(weaponSocket.quaternion);
      } else {
        lHandRef.current.quaternion.identity();
      }
    }

    // 4. Legs 2-bone IK in root space (hip -> forward-bent knee -> grounded ankle boot)
    _pelvisPos.set(0, _poseState.pelvisY, _poseState.pelvisZ);
    _pelvisEuler.set(0, _poseState.pelvisRotY, 0);
    _pelvisQuat.setFromEuler(_pelvisEuler);

    _lHipWorld.copy(LEFT_HIP_OFFSET).applyQuaternion(_pelvisQuat).add(_pelvisPos);
    _rHipWorld.copy(RIGHT_HIP_OFFSET).applyQuaternion(_pelvisQuat).add(_pelvisPos);
    _lFootTarget.set(..._poseState.leftFootPos);
    _rFootTarget.set(..._poseState.rightFootPos);

    solveTwoBoneLimb(_lHipWorld, _lFootTarget, KNEE_POLE, LEG_UPPER_LEN, LEG_LOWER_LEN, _lKnee, _lAnkle);
    solveTwoBoneLimb(_rHipWorld, _rFootTarget, KNEE_POLE, LEG_UPPER_LEN, LEG_LOWER_LEN, _rKnee, _rAnkle);

    if (lThighRef.current) alignLimbSegment(lThighRef.current, _lHipWorld, _lKnee);
    if (lKneeRef.current) lKneeRef.current.position.copy(_lKnee);
    if (lShinRef.current) alignLimbSegment(lShinRef.current, _lKnee, _lAnkle);
    if (lBootRef.current) {
      lBootRef.current.position.copy(_lAnkle);
      lBootRef.current.rotation.set(0, _poseState.pelvisRotY * 0.45, 0);
    }

    if (rThighRef.current) alignLimbSegment(rThighRef.current, _rHipWorld, _rKnee);
    if (rKneeRef.current) rKneeRef.current.position.copy(_rKnee);
    if (rShinRef.current) alignLimbSegment(rShinRef.current, _rKnee, _rAnkle);
    if (rBootRef.current) {
      rBootRef.current.position.copy(_rAnkle);
      rBootRef.current.rotation.set(0, -0.22 + _poseState.pelvisRotY * 0.45, 0);
    }
  });

  return (
    <group>
      {/* Articulated Legs (in character root space so boots stay planted on pedestal) */}
      <ThighSegment ref={lThighRef} />
      <KneeJoint ref={lKneeRef} />
      <ShinSegment ref={lShinRef} />
      <ArticulatedBoot ref={lBootRef} />

      <ThighSegment ref={rThighRef} />
      <KneeJoint ref={rKneeRef} />
      <ShinSegment ref={rShinRef} />
      <ArticulatedBoot ref={rBootRef} />

      {/* Pelvis / Faulds / Waist Joint */}
      <group ref={pelvisRef}>
        {/* Hip socket bar */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.46, 0.14, 0.28]} />
          <meshStandardMaterial color="#1e293b" roughness={0.78} flatShading />
        </mesh>
        {/* Hip ball joints */}
        <mesh position={[-0.17, -0.04, 0]}>
          <dodecahedronGeometry args={[0.088, 0]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.44} flatShading />
        </mesh>
        <mesh position={[0.17, -0.04, 0]}>
          <dodecahedronGeometry args={[0.088, 0]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.44} flatShading />
        </mesh>
        {/* Armored side hip tassets (skirt plates) */}
        <mesh position={[-0.25, -0.03, -0.02]} rotation={[0, 0, 0.16]} castShadow>
          <boxGeometry args={[0.08, 0.22, 0.28]} />
          <meshStandardMaterial color="#475569" metalness={0.58} roughness={0.36} flatShading />
        </mesh>
        <mesh position={[0.25, -0.03, -0.02]} rotation={[0, 0, -0.16]} castShadow>
          <boxGeometry args={[0.08, 0.22, 0.28]} />
          <meshStandardMaterial color="#475569" metalness={0.58} roughness={0.36} flatShading />
        </mesh>
        {/* Front crotch armor tabard */}
        <mesh position={[0, -0.08, -0.15]} rotation={[-0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.16, 0.26, 0.045]} />
          <meshStandardMaterial color="#1d4ed8" roughness={0.62} flatShading />
        </mesh>
        {/* Gold belt & center buckle */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[0.5, 0.085, 0.31]} />
          <meshStandardMaterial color="#eab308" metalness={0.78} roughness={0.28} flatShading />
        </mesh>
        <mesh position={[0, 0.08, -0.165]}>
          <boxGeometry args={[0.12, 0.1, 0.035]} />
          <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.22} flatShading />
        </mesh>
        {/* Flexible dark waist core joint */}
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.18, 0.17, 0.12, 8]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} flatShading />
        </mesh>

        {/* Upper Torso (rotates independently over waist!) */}
        <group ref={torsoRef} position={[0, 0.12, 0]}>
          {/* Lower tapered abdominal armor */}
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.44, 0.22, 0.29]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.5} roughness={0.38} flatShading />
          </mesh>
          {/* Broad sculpted upper chestplate */}
          <mesh position={[0, 0.37, 0]} castShadow>
            <boxGeometry args={[0.56, 0.34, 0.34]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.58} roughness={0.32} flatShading />
          </mesh>
          {/* Sternum armor ridge */}
          <mesh position={[0, 0.36, -0.185]} castShadow>
            <boxGeometry args={[0.14, 0.3, 0.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.28} flatShading />
          </mesh>
          {/* Neck gorget collar */}
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.22, 0.09, 6]} />
            <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.32} flatShading />
          </mesh>

          {/* Shoulder ball joints */}
          <mesh position={[-0.37, 0.48, -0.02]}>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.44} flatShading />
          </mesh>
          <mesh position={[0.37, 0.48, -0.02]}>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.44} flatShading />
          </mesh>
          {/* Layered Pauldrons */}
          <mesh position={[-0.39, 0.54, 0]} rotation={[0, 0, 0.28]} castShadow>
            <dodecahedronGeometry args={[0.175, 0]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.68} roughness={0.28} flatShading />
          </mesh>
          <mesh position={[-0.44, 0.45, 0]} rotation={[0, 0, 0.36]} castShadow>
            <boxGeometry args={[0.09, 0.14, 0.24]} />
            <meshStandardMaterial color="#eab308" metalness={0.78} roughness={0.26} flatShading />
          </mesh>
          <mesh position={[0.39, 0.54, 0]} rotation={[0, 0, -0.28]} castShadow>
            <dodecahedronGeometry args={[0.175, 0]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.68} roughness={0.28} flatShading />
          </mesh>
          <mesh position={[0.44, 0.45, 0]} rotation={[0, 0, -0.36]} castShadow>
            <boxGeometry args={[0.09, 0.14, 0.24]} />
            <meshStandardMaterial color="#eab308" metalness={0.78} roughness={0.26} flatShading />
          </mesh>

          {/* Articulated Neck + Helmet Head (independent gaze toward enemy!) */}
          <group ref={headRef} position={[0, 0.62, 0]}>
            <mesh position={[0, -0.01, 0]}>
              <cylinderGeometry args={[0.095, 0.105, 0.12, 6]} />
              <meshStandardMaterial color="#1e293b" roughness={0.82} flatShading />
            </mesh>
            <mesh position={[0, 0.2, 0]} castShadow>
              <boxGeometry args={[0.35, 0.36, 0.35]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.32} flatShading />
            </mesh>
            {/* Cheek guards */}
            <mesh position={[-0.17, 0.1, -0.1]} castShadow>
              <boxGeometry args={[0.06, 0.16, 0.14]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.68} roughness={0.3} flatShading />
            </mesh>
            <mesh position={[0.17, 0.1, -0.1]} castShadow>
              <boxGeometry args={[0.06, 0.16, 0.14]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.68} roughness={0.3} flatShading />
            </mesh>
            {/* Glowing visor */}
            <mesh position={[0, 0.2, -0.17]}>
              <boxGeometry args={[0.27, 0.09, 0.05]} />
              <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.55} flatShading />
            </mesh>
            {/* Helmet crest */}
            <mesh position={[0, 0.44, 0.02]} castShadow>
              <coneGeometry args={[0.08, 0.18, 4]} />
              <meshStandardMaterial color="#dc2626" roughness={0.6} flatShading />
            </mesh>
          </group>

          {/* Cape */}
          <group ref={capeRef} position={[0, 0.54, 0.18]}>
            <mesh position={[0, -0.44, 0.06]} castShadow>
              <boxGeometry args={[0.52, 0.88, 0.05]} />
              <meshStandardMaterial color="#dc2626" roughness={0.7} flatShading />
            </mesh>
          </group>

          {/* Articulated Left & Right IK Arms */}
          <ArmUpperSegment ref={lUpperArmRef} />
          <ElbowJoint ref={lElbowRef} />
          <ArmLowerSegment ref={lLowerArmRef} />
          <GauntletHand ref={lHandRef} side="left" />

          <ArmUpperSegment ref={rUpperArmRef} />
          <ElbowJoint ref={rElbowRef} />
          <ArmLowerSegment ref={rLowerArmRef} />
          <GauntletHand ref={rHandRef} side="right" />

          {/* Weapon Socket (origin = right-hand grip) */}
          <group ref={weaponSocketRef}>
            <WeaponMeshes weaponType={weaponType} />
          </group>
        </group>
      </group>
    </group>
  );
}
