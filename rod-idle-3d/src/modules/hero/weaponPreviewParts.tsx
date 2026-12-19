import { forwardRef } from 'react';
import type * as THREE from 'three';

/**
 * Articulated upper-arm / thigh / forearm / shin Low-Poly armor segments.
 * Every segment spans y ∈ [-0.5, +0.5] so alignLimbSegment can stretch & orient it precisely.
 */

export const ArmUpperSegment = forwardRef<THREE.Group>(function ArmUpperSegment(_, ref) {
  return (
    <group ref={ref}>
      {/* Dark inner under-suit core */}
      <mesh castShadow>
        <cylinderGeometry args={[0.068, 0.058, 1, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} flatShading />
      </mesh>
      {/* Layered bicep plate */}
      <mesh position={[0, 0.06, -0.008]} castShadow>
        <boxGeometry args={[0.145, 0.62, 0.135]} />
        <meshStandardMaterial color="#64748b" metalness={0.58} roughness={0.38} flatShading />
      </mesh>
      {/* Gold trim band */}
      <mesh position={[0, -0.26, 0]}>
        <cylinderGeometry args={[0.072, 0.07, 0.12, 6]} />
        <meshStandardMaterial color="#eab308" metalness={0.78} roughness={0.28} flatShading />
      </mesh>
    </group>
  );
});

export const ElbowJoint = forwardRef<THREE.Group>(function ElbowJoint(_, ref) {
  return (
    <group ref={ref}>
      <mesh castShadow>
        <dodecahedronGeometry args={[0.08, 0]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.42} flatShading />
      </mesh>
      {/* Pointed steel elbow couter */}
      <mesh position={[0, 0, 0.055]} rotation={[Math.PI * 0.45, 0, 0]} castShadow>
        <coneGeometry args={[0.068, 0.12, 4]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.28} flatShading />
      </mesh>
    </group>
  );
});

export const ArmLowerSegment = forwardRef<THREE.Group>(function ArmLowerSegment(_, ref) {
  return (
    <group ref={ref}>
      {/* Dark wrist-sleeve core */}
      <mesh castShadow>
        <cylinderGeometry args={[0.058, 0.048, 1, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.82} flatShading />
      </mesh>
      {/* Flared vambrace armor bracer */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.066, 0.72, 6]} />
        <meshStandardMaterial color="#475569" metalness={0.62} roughness={0.34} flatShading />
      </mesh>
      {/* Outer steel ridge plate */}
      <mesh position={[0, 0.04, 0.055]} castShadow>
        <boxGeometry args={[0.095, 0.62, 0.05]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.26} flatShading />
      </mesh>
      {/* Wrist cuff ring */}
      <mesh position={[0, -0.4, 0]}>
        <cylinderGeometry args={[0.065, 0.06, 0.14, 6]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.36} flatShading />
      </mesh>
    </group>
  );
});

export const GauntletHand = forwardRef<THREE.Group, { side: 'left' | 'right' }>(
  function GauntletHand({ side }, ref) {
    const thumbX = side === 'right' ? -0.055 : 0.055;
    return (
      <group ref={ref}>
        {/* Wrist joint ball */}
        <mesh position={[0, 0, 0.055]}>
          <dodecahedronGeometry args={[0.046, 0]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.45} flatShading />
        </mesh>
        {/* Palm armor */}
        <mesh position={[0, 0, 0.02]} castShadow>
          <boxGeometry args={[0.115, 0.125, 0.085]} />
          <meshStandardMaterial color="#eab308" metalness={0.78} roughness={0.26} flatShading />
        </mesh>
        {/* Wrapped fingers block closing around grip */}
        <mesh position={[0, 0, -0.038]} castShadow>
          <boxGeometry args={[0.105, 0.11, 0.055]} />
          <meshStandardMaterial color="#ca8a04" metalness={0.7} roughness={0.34} flatShading />
        </mesh>
        {/* Opposing thumb */}
        <mesh position={[thumbX, 0.035, -0.02]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[0.04, 0.075, 0.055]} />
          <meshStandardMaterial color="#facc15" metalness={0.72} roughness={0.3} flatShading />
        </mesh>
      </group>
    );
  },
);

export const ThighSegment = forwardRef<THREE.Group>(function ThighSegment(_, ref) {
  return (
    <group ref={ref}>
      {/* Inner dark leg core */}
      <mesh castShadow>
        <cylinderGeometry args={[0.095, 0.078, 1, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.82} flatShading />
      </mesh>
      {/* Front armored thigh cuisse */}
      <mesh position={[0, 0.04, -0.015]} castShadow>
        <boxGeometry args={[0.185, 0.72, 0.175]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.38} flatShading />
      </mesh>
      {/* Gold knee trim ring */}
      <mesh position={[0, -0.34, 0]}>
        <cylinderGeometry args={[0.086, 0.086, 0.1, 6]} />
        <meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.3} flatShading />
      </mesh>
    </group>
  );
});

export const KneeJoint = forwardRef<THREE.Group>(function KneeJoint(_, ref) {
  return (
    <group ref={ref}>
      <mesh castShadow>
        <dodecahedronGeometry args={[0.088, 0]} />
        <meshStandardMaterial color="#334155" metalness={0.58} roughness={0.42} flatShading />
      </mesh>
      {/* Forward-pointing steel poleyn kneecap */}
      <mesh position={[0, 0.01, -0.078]} rotation={[-Math.PI * 0.45, 0, 0]} castShadow>
        <coneGeometry args={[0.082, 0.125, 4]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.74} roughness={0.26} flatShading />
      </mesh>
    </group>
  );
});

export const ShinSegment = forwardRef<THREE.Group>(function ShinSegment(_, ref) {
  return (
    <group ref={ref}>
      {/* Inner calf */}
      <mesh castShadow>
        <cylinderGeometry args={[0.078, 0.062, 1, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.82} flatShading />
      </mesh>
      {/* Shaped shin greave */}
      <mesh position={[0, -0.02, -0.012]} castShadow>
        <cylinderGeometry args={[0.105, 0.078, 0.78, 6]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.36} flatShading />
      </mesh>
      {/* Sharp vertical front shin ridge */}
      <mesh position={[0, 0.0, -0.082]} castShadow>
        <boxGeometry args={[0.06, 0.72, 0.05]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.74} roughness={0.28} flatShading />
      </mesh>
    </group>
  );
});

export const ArticulatedBoot = forwardRef<THREE.Group>(function ArticulatedBoot(_, ref) {
  return (
    <group ref={ref}>
      {/* Ankle ball joint */}
      <mesh position={[0, 0, 0]}>
        <dodecahedronGeometry args={[0.068, 0]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.44} flatShading />
      </mesh>
      {/* Heel block */}
      <mesh position={[0, -0.058, 0.03]} castShadow>
        <boxGeometry args={[0.17, 0.1, 0.16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.52} flatShading />
      </mesh>
      {/* Armored sabaton forefoot extending toward -Z */}
      <mesh position={[0, -0.068, -0.095]} castShadow>
        <boxGeometry args={[0.185, 0.084, 0.22]} />
        <meshStandardMaterial color="#334155" metalness={0.62} roughness={0.38} flatShading />
      </mesh>
      {/* Steel toe cap trim */}
      <mesh position={[0, -0.07, -0.205]} rotation={[-Math.PI * 0.5, 0, 0]} castShadow>
        <coneGeometry args={[0.09, 0.08, 4]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.28} flatShading />
      </mesh>
    </group>
  );
});
