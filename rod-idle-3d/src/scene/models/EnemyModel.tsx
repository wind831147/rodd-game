import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { CombatPhase, EnemyModelId, EnemyTier } from '../../game/types';

export interface EnemyModelProps {
  enemyId: EnemyModelId;
  tier: EnemyTier;
  lastHitAt: number;
  lastAttackAt: number;
  lastSkillAt?: number;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
  isTelegraphing?: boolean;
  enemyNextIsSkill?: boolean;
}

type EmissiveMode = 'none' | 'hit' | 'telegraph' | 'skill_telegraph' | 'skill_cast';

function applyEmissiveOverride(
  group: THREE.Group,
  mode: EmissiveMode,
  intensity = 0.85,
  hexOverride?: number,
) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || !mat.isMeshStandardMaterial) return;

    if (mat.userData.origEmissiveHex === undefined) {
      mat.userData.origEmissiveHex = mat.emissive.getHex();
      mat.userData.origEmissiveIntensity = mat.emissiveIntensity;
    }

    if (mode === 'none') {
      mat.emissive.setHex(mat.userData.origEmissiveHex as number);
      mat.emissiveIntensity = mat.userData.origEmissiveIntensity as number;
    } else if (hexOverride !== undefined) {
      mat.emissive.setHex(hexOverride);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'hit') {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'telegraph') {
      mat.emissive.setHex(0xff3b30);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'skill_telegraph') {
      mat.emissive.setHex(0xec4899);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'skill_cast') {
      mat.emissive.setHex(0xf43f5e);
      mat.emissiveIntensity = intensity;
    }
  });
}

function EnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    case 'forest_slime':
      return (
        <group>
          <mesh position={[0, 0.5, 0]} scale={[1.15, 0.9, 1.1]} castShadow>
            <dodecahedronGeometry args={[0.56, 0]} />
            <meshStandardMaterial color="#22c55e" roughness={0.25} transparent opacity={0.88} flatShading />
          </mesh>
          <mesh position={[0, 0.48, 0]}>
            <icosahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={0.6} flatShading />
          </mesh>
          <mesh position={[-0.18, 0.58, 0.46]}>
            <boxGeometry args={[0.1, 0.12, 0.08]} />
            <meshStandardMaterial color="#0f172a" flatShading />
          </mesh>
          <mesh position={[0.18, 0.58, 0.46]}>
            <boxGeometry args={[0.1, 0.12, 0.08]} />
            <meshStandardMaterial color="#0f172a" flatShading />
          </mesh>
        </group>
      );

    case 'forest_goblin':
      return (
        <group>
          {/* Legs */}
          <mesh position={[-0.14, 0.18, 0]} castShadow>
            <boxGeometry args={[0.14, 0.36, 0.14]} />
            <meshStandardMaterial color="#4d7c0f" flatShading />
          </mesh>
          <mesh position={[0.14, 0.18, 0]} castShadow>
            <boxGeometry args={[0.14, 0.36, 0.14]} />
            <meshStandardMaterial color="#4d7c0f" flatShading />
          </mesh>
          {/* Torso */}
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.28]} />
            <meshStandardMaterial color="#78350f" flatShading />
          </mesh>
          {/* Head */}
          <mesh position={[0, 0.96, 0.05]} castShadow>
            <dodecahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color="#65a30d" flatShading />
          </mesh>
          {/* Pointy Ears */}
          <mesh position={[-0.28, 0.98, 0.02]} rotation={[0, 0, 1.1]} castShadow>
            <coneGeometry args={[0.07, 0.24, 4]} />
            <meshStandardMaterial color="#65a30d" flatShading />
          </mesh>
          <mesh position={[0.28, 0.98, 0.02]} rotation={[0, 0, -1.1]} castShadow>
            <coneGeometry args={[0.07, 0.24, 4]} />
            <meshStandardMaterial color="#65a30d" flatShading />
          </mesh>
          {/* Eyes */}
          <mesh position={[-0.08, 0.98, 0.25]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.7} flatShading />
          </mesh>
          <mesh position={[0.08, 0.98, 0.25]}>
            <boxGeometry args={[0.06, 0.06, 0.04]} />
            <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.7} flatShading />
          </mesh>
          {/* Club */}
          <mesh position={[0.34, 0.65, 0.26]} rotation={[0.5, 0, -0.2]} castShadow>
            <cylinderGeometry args={[0.08, 0.04, 0.65, 5]} />
            <meshStandardMaterial color="#92400e" flatShading />
          </mesh>
        </group>
      );

    case 'forest_wolf':
      return (
        <group>
          {/* 4 Legs */}
          <mesh position={[-0.2, 0.24, 0.34]} castShadow>
            <boxGeometry args={[0.12, 0.48, 0.12]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[0.2, 0.24, 0.34]} castShadow>
            <boxGeometry args={[0.12, 0.48, 0.12]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[-0.2, 0.24, -0.34]} castShadow>
            <boxGeometry args={[0.12, 0.48, 0.12]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[0.2, 0.24, -0.34]} castShadow>
            <boxGeometry args={[0.12, 0.48, 0.12]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          {/* Body */}
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[0.52, 0.42, 0.96]} />
            <meshStandardMaterial color="#64748b" flatShading />
          </mesh>
          {/* Head + Snout */}
          <mesh position={[0, 0.82, 0.52]} castShadow>
            <boxGeometry args={[0.36, 0.34, 0.38]} />
            <meshStandardMaterial color="#94a3b8" flatShading />
          </mesh>
          <mesh position={[0, 0.74, 0.76]} castShadow>
            <boxGeometry args={[0.2, 0.18, 0.22]} />
            <meshStandardMaterial color="#334155" flatShading />
          </mesh>
          {/* Ears */}
          <mesh position={[-0.12, 1.06, 0.48]} castShadow>
            <coneGeometry args={[0.07, 0.2, 4]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[0.12, 1.06, 0.48]} castShadow>
            <coneGeometry args={[0.07, 0.2, 4]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          {/* Tail */}
          <mesh position={[0, 0.74, -0.62]} rotation={[0.6, 0, 0]} castShadow>
            <coneGeometry args={[0.09, 0.44, 5]} />
            <meshStandardMaterial color="#94a3b8" flatShading />
          </mesh>
        </group>
      );

    case 'desert_scorpion':
      return (
        <group>
          {/* Carapace Body + Legs */}
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[0.68, 0.34, 0.88]} />
            <meshStandardMaterial color="#b45309" roughness={0.4} flatShading />
          </mesh>
          <mesh position={[0, 0.36, 0.46]} castShadow>
            <boxGeometry args={[0.42, 0.24, 0.26]} />
            <meshStandardMaterial color="#92400e" flatShading />
          </mesh>
          {/* Connected Pincer Arms & Claws */}
          <mesh position={[-0.3, 0.3, 0.56]} rotation={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[0.16, 0.16, 0.34]} />
            <meshStandardMaterial color="#b45309" flatShading />
          </mesh>
          <mesh position={[0.3, 0.3, 0.56]} rotation={[0, -0.45, 0]} castShadow>
            <boxGeometry args={[0.16, 0.16, 0.34]} />
            <meshStandardMaterial color="#b45309" flatShading />
          </mesh>
          <mesh position={[-0.36, 0.32, 0.76]} rotation={[0, 0.3, 0]} castShadow>
            <dodecahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color="#dc2626" flatShading />
          </mesh>
          <mesh position={[0.36, 0.32, 0.76]} rotation={[0, -0.3, 0]} castShadow>
            <dodecahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color="#dc2626" flatShading />
          </mesh>
          {/* Tightly Joined Curved Stinger Tail */}
          <mesh position={[0, 0.52, -0.42]} rotation={[-0.45, 0, 0]} castShadow>
            <boxGeometry args={[0.24, 0.42, 0.24]} />
            <meshStandardMaterial color="#d97706" flatShading />
          </mesh>
          <mesh position={[0, 0.82, -0.34]} rotation={[0.45, 0, 0]} castShadow>
            <boxGeometry args={[0.2, 0.36, 0.2]} />
            <meshStandardMaterial color="#f59e0b" flatShading />
          </mesh>
          <mesh position={[0, 0.96, -0.14]} rotation={[1.25, 0, 0]} castShadow>
            <coneGeometry args={[0.1, 0.32, 5]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.75} flatShading />
          </mesh>
        </group>
      );

    case 'desert_mummy':
      return (
        <group>
          <mesh position={[-0.14, 0.24, 0]} castShadow>
            <boxGeometry args={[0.16, 0.48, 0.16]} />
            <meshStandardMaterial color="#fef3c7" flatShading />
          </mesh>
          <mesh position={[0.14, 0.24, 0]} castShadow>
            <boxGeometry args={[0.16, 0.48, 0.16]} />
            <meshStandardMaterial color="#fef3c7" flatShading />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[0.46, 0.52, 0.28]} />
            <meshStandardMaterial color="#fde68a" flatShading />
          </mesh>
          <mesh position={[0, 1.16, 0]} castShadow>
            <boxGeometry args={[0.34, 0.34, 0.34]} />
            <meshStandardMaterial color="#fef3c7" flatShading />
          </mesh>
          {/* Glowing Eyes */}
          <mesh position={[-0.08, 1.18, 0.17]}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.1} flatShading />
          </mesh>
          <mesh position={[0.08, 1.18, 0.17]}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.1} flatShading />
          </mesh>
          {/* Outstretched Arms */}
          <mesh position={[-0.32, 0.84, 0.28]} rotation={[1.2, 0, 0]} castShadow>
            <boxGeometry args={[0.14, 0.48, 0.14]} />
            <meshStandardMaterial color="#fde68a" flatShading />
          </mesh>
          <mesh position={[0.32, 0.84, 0.28]} rotation={[1.2, 0, 0]} castShadow>
            <boxGeometry args={[0.14, 0.48, 0.14]} />
            <meshStandardMaterial color="#fde68a" flatShading />
          </mesh>
        </group>
      );

    case 'desert_beetle':
      return (
        <group>
          {/* Shell */}
          <mesh position={[0, 0.46, 0]} scale={[1.1, 0.82, 1.3]} castShadow>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#0d9488" metalness={0.65} roughness={0.25} flatShading />
          </mesh>
          {/* Gold Trim */}
          <mesh position={[0, 0.62, 0.12]} castShadow>
            <boxGeometry args={[0.32, 0.18, 0.54]} />
            <meshStandardMaterial color="#eab308" metalness={0.7} roughness={0.25} flatShading />
          </mesh>
          {/* Horn */}
          <mesh position={[0, 0.56, 0.68]} rotation={[0.9, 0, 0]} castShadow>
            <coneGeometry args={[0.1, 0.42, 4]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.6} flatShading />
          </mesh>
          {/* Legs */}
          <mesh position={[-0.44, 0.16, 0.24]} castShadow>
            <boxGeometry args={[0.14, 0.32, 0.14]} />
            <meshStandardMaterial color="#134e4a" flatShading />
          </mesh>
          <mesh position={[0.44, 0.16, 0.24]} castShadow>
            <boxGeometry args={[0.14, 0.32, 0.14]} />
            <meshStandardMaterial color="#134e4a" flatShading />
          </mesh>
          <mesh position={[-0.44, 0.16, -0.24]} castShadow>
            <boxGeometry args={[0.14, 0.32, 0.14]} />
            <meshStandardMaterial color="#134e4a" flatShading />
          </mesh>
          <mesh position={[0.44, 0.16, -0.24]} castShadow>
            <boxGeometry args={[0.14, 0.32, 0.14]} />
            <meshStandardMaterial color="#134e4a" flatShading />
          </mesh>
        </group>
      );

    case 'ice_wisp':
      return (
        <group>
          <mesh position={[0, 0.86, 0]} castShadow>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#67e8f9"
              emissive="#06b6d4"
              emissiveIntensity={0.85}
              transparent
              opacity={0.9}
              flatShading
            />
          </mesh>
          <mesh position={[-0.48, 0.72, 0.18]} rotation={[0.4, 0.2, 0.3]} castShadow>
            <coneGeometry args={[0.12, 0.38, 4]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} flatShading />
          </mesh>
          <mesh position={[0.48, 0.96, -0.14]} rotation={[-0.3, 0.2, -0.4]} castShadow>
            <coneGeometry args={[0.12, 0.38, 4]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} flatShading />
          </mesh>
          <mesh position={[0, 0.34, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.18, 0.42, 4]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} flatShading />
          </mesh>
        </group>
      );

    case 'ice_yeti':
      return (
        <group>
          <mesh position={[-0.22, 0.22, 0]} castShadow>
            <boxGeometry args={[0.24, 0.44, 0.24]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
          <mesh position={[0.22, 0.22, 0]} castShadow>
            <boxGeometry args={[0.24, 0.44, 0.24]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
          <mesh position={[0, 0.76, 0]} castShadow>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#f8fafc" flatShading />
          </mesh>
          <mesh position={[0, 1.18, 0.14]} castShadow>
            <boxGeometry args={[0.38, 0.34, 0.34]} />
            <meshStandardMaterial color="#93c5fd" flatShading />
          </mesh>
          <mesh position={[-0.22, 1.38, 0.1]} rotation={[0, 0, 0.4]} castShadow>
            <coneGeometry args={[0.07, 0.22, 4]} />
            <meshStandardMaterial color="#38bdf8" flatShading />
          </mesh>
          <mesh position={[0.22, 1.38, 0.1]} rotation={[0, 0, -0.4]} castShadow>
            <coneGeometry args={[0.07, 0.22, 4]} />
            <meshStandardMaterial color="#38bdf8" flatShading />
          </mesh>
          <mesh position={[-0.5, 0.66, 0.1]} castShadow>
            <boxGeometry args={[0.22, 0.62, 0.22]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
          <mesh position={[0.5, 0.66, 0.1]} castShadow>
            <boxGeometry args={[0.22, 0.62, 0.22]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
        </group>
      );

    case 'ice_knight':
      return (
        <group>
          <mesh position={[-0.16, 0.24, 0]} castShadow>
            <boxGeometry args={[0.18, 0.48, 0.2]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.6} flatShading />
          </mesh>
          <mesh position={[0.16, 0.24, 0]} castShadow>
            <boxGeometry args={[0.18, 0.48, 0.2]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.6} flatShading />
          </mesh>
          <mesh position={[0, 0.76, 0]} castShadow>
            <boxGeometry args={[0.5, 0.56, 0.32]} />
            <meshStandardMaterial color="#0284c7" metalness={0.65} flatShading />
          </mesh>
          <mesh position={[0, 1.22, 0]} castShadow>
            <boxGeometry args={[0.32, 0.34, 0.32]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.7} flatShading />
          </mesh>
          {/* Shield */}
          <mesh position={[-0.38, 0.76, 0.22]} castShadow>
            <boxGeometry args={[0.1, 0.62, 0.44]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.35} flatShading />
          </mesh>
          {/* Ice Spear */}
          <mesh position={[0.38, 0.82, 0.24]} rotation={[0.45, 0, 0]} castShadow>
            <coneGeometry args={[0.09, 1.15, 4]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.55} flatShading />
          </mesh>
        </group>
      );

    // ========== MAJOR BOSSES (Height 2.4 - 2.8) ==========
    case 'boss_moss_golem':
      return (
        <group>
          {/* Pillar Legs */}
          <mesh position={[-0.46, 0.42, 0]} castShadow>
            <boxGeometry args={[0.44, 0.84, 0.46]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[0.46, 0.42, 0]} castShadow>
            <boxGeometry args={[0.44, 0.84, 0.46]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          {/* Massive Stone Torso */}
          <mesh position={[0, 1.48, 0]} castShadow>
            <dodecahedronGeometry args={[0.92, 0]} />
            <meshStandardMaterial color="#64748b" flatShading />
          </mesh>
          {/* Mossy Shoulders */}
          <mesh position={[-0.92, 1.85, 0]} castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          <mesh position={[0.92, 1.85, 0]} castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          {/* Heavy Boulder Arms */}
          <mesh position={[-1.08, 1.15, 0.2]} castShadow>
            <boxGeometry args={[0.42, 0.96, 0.42]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          <mesh position={[1.08, 1.15, 0.2]} castShadow>
            <boxGeometry args={[0.42, 0.96, 0.42]} />
            <meshStandardMaterial color="#475569" flatShading />
          </mesh>
          {/* Head */}
          <mesh position={[0, 2.32, 0.14]} castShadow>
            <boxGeometry args={[0.56, 0.46, 0.5]} />
            <meshStandardMaterial color="#334155" flatShading />
          </mesh>
          {/* Glowing Emerald Core */}
          <mesh position={[0, 1.52, 0.72]}>
            <icosahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={1.4} flatShading />
          </mesh>
        </group>
      );

    case 'boss_sand_pharaoh':
      return (
        <group>
          {/* Robed Base */}
          <mesh position={[0, 0.65, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.76, 1.3, 6]} />
            <meshStandardMaterial color="#78350f" flatShading />
          </mesh>
          {/* Golden Armored Torso */}
          <mesh position={[0, 1.58, 0]} castShadow>
            <boxGeometry args={[0.96, 0.86, 0.56]} />
            <meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.25} flatShading />
          </mesh>
          {/* Nemes Headdress & Head */}
          <mesh position={[0, 2.26, 0]} castShadow>
            <coneGeometry args={[0.56, 0.76, 4]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.5} flatShading />
          </mesh>
          <mesh position={[0, 2.24, 0.16]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.42]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} flatShading />
          </mesh>
          {/* Glowing Sun Core */}
          <mesh position={[0, 1.62, 0.34]}>
            <icosahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} flatShading />
          </mesh>
          {/* Pharaoh Staff */}
          <mesh position={[0.78, 1.4, 0.32]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
            <meshStandardMaterial color="#d97706" metalness={0.7} flatShading />
          </mesh>
          <mesh position={[0.78, 2.55, 0.32]}>
            <octahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.3} flatShading />
          </mesh>
        </group>
      );

    case 'boss_frost_giant':
      return (
        <group>
          <mesh position={[-0.42, 0.48, 0]} castShadow>
            <boxGeometry args={[0.38, 0.96, 0.4]} />
            <meshStandardMaterial color="#1e3a8a" flatShading />
          </mesh>
          <mesh position={[0.42, 0.48, 0]} castShadow>
            <boxGeometry args={[0.38, 0.96, 0.4]} />
            <meshStandardMaterial color="#1e3a8a" flatShading />
          </mesh>
          <mesh position={[0, 1.52, 0]} castShadow>
            <boxGeometry args={[1.18, 1.12, 0.68]} />
            <meshStandardMaterial color="#0284c7" flatShading />
          </mesh>
          <mesh position={[0, 2.34, 0.08]} castShadow>
            <boxGeometry args={[0.52, 0.52, 0.52]} />
            <meshStandardMaterial color="#bae6fd" flatShading />
          </mesh>
          {/* Ice Horns */}
          <mesh position={[-0.36, 2.66, 0.08]} rotation={[0, 0, 0.45]} castShadow>
            <coneGeometry args={[0.12, 0.48, 4]} />
            <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.6} flatShading />
          </mesh>
          <mesh position={[0.36, 2.66, 0.08]} rotation={[0, 0, -0.45]} castShadow>
            <coneGeometry args={[0.12, 0.48, 4]} />
            <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.6} flatShading />
          </mesh>
          {/* Glowing Glacier Core */}
          <mesh position={[0, 1.54, 0.4]}>
            <icosahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#a5f3fc" emissive="#06b6d4" emissiveIntensity={1.5} flatShading />
          </mesh>
          {/* Frost Great-Axe */}
          <mesh position={[0.88, 1.4, 0.34]} rotation={[0.25, 0, -0.15]} castShadow>
            <boxGeometry args={[0.12, 2.1, 0.12]} />
            <meshStandardMaterial color="#334155" flatShading />
          </mesh>
          <mesh position={[0.88, 2.12, 0.56]} castShadow>
            <boxGeometry args={[0.1, 0.68, 0.52]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.8} flatShading />
          </mesh>
        </group>
      );

    // ========== MEGA BOSSES (Height 3.4 - 4.0) ==========
    case 'mega_world_treant':
      return (
        <group>
          {/* Colossal Gnarled Trunk */}
          <mesh position={[0, 1.25, 0]} castShadow>
            <cylinderGeometry args={[0.78, 1.18, 2.5, 7]} />
            <meshStandardMaterial color="#78350f" roughness={0.85} flatShading />
          </mesh>
          {/* Branch Arms */}
          <mesh position={[-1.32, 1.85, 0.25]} rotation={[0.2, 0, 0.65]} castShadow>
            <cylinderGeometry args={[0.22, 0.34, 1.6, 6]} />
            <meshStandardMaterial color="#713f12" flatShading />
          </mesh>
          <mesh position={[1.32, 1.85, 0.25]} rotation={[0.2, 0, -0.65]} castShadow>
            <cylinderGeometry args={[0.22, 0.34, 1.6, 6]} />
            <meshStandardMaterial color="#713f12" flatShading />
          </mesh>
          {/* Canopy Crown */}
          <mesh position={[0, 2.85, 0]} castShadow>
            <dodecahedronGeometry args={[1.15, 0]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          <mesh position={[-0.78, 2.55, 0.2]} castShadow>
            <dodecahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial color="#166534" flatShading />
          </mesh>
          <mesh position={[0.78, 2.55, 0.2]} castShadow>
            <dodecahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial color="#166534" flatShading />
          </mesh>
          {/* Glowing Heartwood Core */}
          <mesh position={[0, 1.55, 0.85]}>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.6} flatShading />
          </mesh>
          {/* Mega Boss Golden Crown */}
          <mesh position={[0, 3.85, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.38, 0.36, 6]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.85} metalness={0.85} flatShading />
          </mesh>
        </group>
      );

    case 'mega_sun_sphinx':
      return (
        <group>
          {/* Sphinx Haunches & Body */}
          <mesh position={[0, 0.85, -0.15]} castShadow>
            <boxGeometry args={[1.65, 1.25, 1.9]} />
            <meshStandardMaterial color="#d97706" metalness={0.5} flatShading />
          </mesh>
          {/* Raised Chest */}
          <mesh position={[0, 1.85, 0.45]} castShadow>
            <boxGeometry args={[1.38, 1.25, 1.05]} />
            <meshStandardMaterial color="#eab308" metalness={0.65} flatShading />
          </mesh>
          {/* Wide Golden Wings */}
          <mesh position={[-1.45, 2.25, -0.1]} rotation={[0.15, -0.25, 0.45]} castShadow>
            <boxGeometry args={[1.65, 0.18, 0.95]} />
            <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.4} metalness={0.75} flatShading />
          </mesh>
          <mesh position={[1.45, 2.25, -0.1]} rotation={[0.15, 0.25, -0.45]} castShadow>
            <boxGeometry args={[1.65, 0.18, 0.95]} />
            <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.4} metalness={0.75} flatShading />
          </mesh>
          {/* Head */}
          <mesh position={[0, 2.85, 0.62]} castShadow>
            <dodecahedronGeometry args={[0.58, 0]} />
            <meshStandardMaterial color="#fde047" metalness={0.75} flatShading />
          </mesh>
          {/* Glowing Solar Core */}
          <mesh position={[0, 1.92, 1.04]}>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#fef9c3" emissive="#f97316" emissiveIntensity={1.7} flatShading />
          </mesh>
          {/* Mega Boss Solar Crown */}
          <mesh position={[0, 3.55, 0.62]} castShadow>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.1} metalness={0.85} flatShading />
          </mesh>
        </group>
      );

    case 'mega_frost_dragon':
      return (
        <group>
          {/* Rearing Dragon Body */}
          <mesh position={[0, 1.28, -0.1]} rotation={[0.25, 0, 0]} castShadow>
            <cylinderGeometry args={[0.72, 1.05, 2.2, 6]} />
            <meshStandardMaterial color="#0369a1" metalness={0.45} flatShading />
          </mesh>
          {/* Neck & Head */}
          <mesh position={[0, 2.65, 0.35]} rotation={[0.35, 0, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.52, 1.0, 6]} />
            <meshStandardMaterial color="#0284c7" flatShading />
          </mesh>
          <mesh position={[0, 3.22, 0.72]} castShadow>
            <boxGeometry args={[0.68, 0.56, 0.98]} />
            <meshStandardMaterial color="#38bdf8" flatShading />
          </mesh>
          {/* Wide Crystalline Wings */}
          <mesh position={[-1.65, 2.35, -0.25]} rotation={[0.2, -0.35, 0.5]} castShadow>
            <boxGeometry args={[1.95, 0.16, 1.15]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.55} flatShading />
          </mesh>
          <mesh position={[1.65, 2.35, -0.25]} rotation={[0.2, 0.35, -0.5]} castShadow>
            <boxGeometry args={[1.95, 0.16, 1.15]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.55} flatShading />
          </mesh>
          {/* Dragon Horns + Golden Crown */}
          <mesh position={[-0.38, 3.68, 0.55]} rotation={[-0.3, 0, 0.35]} castShadow>
            <coneGeometry args={[0.14, 0.72, 4]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.8} metalness={0.8} flatShading />
          </mesh>
          <mesh position={[0.38, 3.68, 0.55]} rotation={[-0.3, 0, -0.35]} castShadow>
            <coneGeometry args={[0.14, 0.72, 4]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.8} metalness={0.8} flatShading />
          </mesh>
          {/* Glowing Frost Heart */}
          <mesh position={[0, 1.85, 0.65]}>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#cffafe" emissive="#22d3ee" emissiveIntensity={1.7} flatShading />
          </mesh>
        </group>
      );
  }
}

export function EnemyModel({
  enemyId,
  tier,
  lastHitAt,
  lastAttackAt,
  lastSkillAt = 0,
  combatPhase = 'fighting',
  phaseProgress = 0,
  isTelegraphing = false,
  enemyNextIsSkill = false,
}: EnemyModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const emissiveModeRef = useRef<EmissiveMode>('none');
  const wasRespawningRef = useRef(false);
  const spawnAtRef = useRef(0);

  // Reset flash state when enemy changes
  useEffect(() => {
    emissiveModeRef.current = 'none';
  }, [enemyId]);

  useFrame((state, delta) => {
    const now = performance.now();
    const t = state.clock.elapsedTime;

    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    // Cleanly hide enemy during same-stage post-kill respawning pause
    if (combatPhase === 'respawning') {
      wasRespawningRef.current = true;
      root.visible = false;
      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
      return;
    }

    const isTransition = combatPhase === 'walking' || combatPhase === 'biome_transition';
    if (isTransition) {
      wasRespawningRef.current = false;
      spawnAtRef.current = 0;
    } else if (wasRespawningRef.current && combatPhase === 'fighting') {
      wasRespawningRef.current = false;
      spawnAtRef.current = now;
    }

    const flashPoint = combatPhase === 'biome_transition' ? 0.48 : 0.62;
    const clampedProgress = Math.max(0, Math.min(1, phaseProgress));

    // Hide enemy before portal flash while hero runs into portal on cleared stage
    if (isTransition && clampedProgress < flashPoint) {
      root.visible = false;
      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
      return;
    }

    root.visible = true;

    // Idle bobbing
    const bobSpeed = tier === 'mega_boss' ? 1.8 : tier === 'major_boss' ? 2.2 : 3.0;
    const bobAmp = enemyId === 'ice_wisp' ? 0.14 : 0.05;
    let offsetX = 0;
    let offsetY = Math.sin(t * bobSpeed) * bobAmp;
    let offsetZ = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;

    if (isTransition) {
      // Dramatic stage entry after portal flash: z = -5.4 -> -2.2 (Bosses slam down from y = 3.2 -> 0)
      const arrive = (clampedProgress - flashPoint) / (1 - flashPoint);
      const easeOut = 1 - (1 - arrive) * (1 - arrive);
      offsetZ = -3.2 * (1 - easeOut);

      if (tier === 'major_boss' || tier === 'mega_boss') {
        const dropT = Math.min(1, arrive / 0.78);
        offsetY = offsetY * arrive + 3.2 * (1 - dropT * dropT);
        if (arrive > 0.78) {
          const impact = Math.sin(((arrive - 0.78) / 0.22) * Math.PI);
          scaleX = 1 + impact * 0.16;
          scaleY = 1 - impact * 0.18;
          scaleZ = 1 + impact * 0.16;
        }
      } else {
        offsetY += Math.abs(Math.sin(t * 13)) * 0.22 * (1 - easeOut);
        bodyRotX = 0.18 * (1 - easeOut);
      }

      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    } else {
      const skillElapsed = now - lastSkillAt;
      const isSkillCast = lastSkillAt > 0 && skillElapsed >= 0 && skillElapsed < 580;
      const atkElapsed = now - lastAttackAt;
      const isMeleeAttack = !isSkillCast && lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 440;

      // Telegraph before attack/skill
      if (isTelegraphing && combatPhase === 'fighting' && !isSkillCast && !isMeleeAttack) {
        if (enemyNextIsSkill) {
          // Skill telegraph: intense shake + crouched charge
          bodyRotX = -0.34;
          offsetX = Math.sin(t * 58) * 0.11;
          bodyRotZ = Math.cos(t * 52) * 0.1;
          const throb = Math.sin(t * 32) * 0.04;
          scaleX = 1.12 + throb;
          scaleY = 0.88 - throb;
          scaleZ = 1.12 + throb;
        } else {
          // Normal telegraph: lean back & coil
          bodyRotX = -0.26;
          scaleX = 1.08;
          scaleY = 0.9;
          scaleZ = 1.08;
        }
      }

      // Monster Active Skill Cast (580ms): rear up (y + 0.6, scale 1.25), glow crimson/gold, slam forward (+1.8 Z)
      if (isSkillCast) {
        const p = skillElapsed / 580;
        if (p < 0.42) {
          const up = p / 0.42;
          const ease = 1 - (1 - up) * (1 - up);
          offsetY += 0.6 * ease;
          offsetZ -= 0.35 * ease;
          bodyRotX = -0.34 * ease;
          bodyRotZ = Math.sin(up * Math.PI * 5) * 0.08;
          const s = 1 + 0.25 * ease;
          scaleX = s;
          scaleY = s;
          scaleZ = s;
        } else if (p < 0.70) {
          const slam = (p - 0.42) / 0.28;
          const slamEase = 1 - (1 - slam) * (1 - slam);
          offsetZ = -0.35 + 2.15 * slamEase; // slams forward to offsetZ = +1.8
          offsetY += (1 - slam * slam) * 0.6;
          bodyRotX = -0.34 + slamEase * 0.74;
          bodyRotY = Math.sin(slam * Math.PI) * 0.35;
          scaleX = 1.25 - slam * 0.08;
          scaleY = 1.25 - slam * 0.25;
          scaleZ = 1.25 + slam * 0.1;
        } else {
          const ret = (p - 0.70) / 0.30;
          const inv = 1 - ret;
          offsetZ = 1.8 * inv * inv;
          bodyRotX = 0.4 * inv;
          scaleX = 1 + 0.17 * inv;
          scaleY = 1;
          scaleZ = 1 + 0.35 * inv;
        }
      } else if (isMeleeAttack) {
        // Monster Melee Charge & Swipe (440ms): charge +2.7 Z into hero (z = -2.2 -> +0.5) with ferocious body twist
        if (atkElapsed < 150) {
          const p = atkElapsed / 150;
          const lunge = 1 - (1 - p) * (1 - p);
          offsetZ += 2.7 * lunge;
          offsetY += Math.sin(p * Math.PI) * 0.24;
          bodyRotX = 0.32 * lunge;
          bodyRotY = -0.35 * (1 - lunge) + 0.65 * lunge;
          bodyRotZ = -0.26 * Math.sin(p * Math.PI);
        } else if (atkElapsed < 230) {
          const s = (atkElapsed - 150) / 80;
          offsetZ += 2.7 * (1 - s * 0.15);
          bodyRotX = 0.32 - s * 0.1;
          bodyRotY = 0.65 - s * 1.05;
          bodyRotZ = 0.24 * Math.sin(s * Math.PI);
        } else {
          const r = (atkElapsed - 230) / 210;
          const inv = 1 - r;
          offsetZ += 2.7 * 0.85 * inv * inv;
          offsetY += Math.sin(r * Math.PI) * 0.2;
          bodyRotX = 0.22 * inv;
          bodyRotY = -0.4 * inv;
          bodyRotZ = 0;
        }
      }

      // Brisk spawn arrival animation right after 'respawning' ends (320ms leap-in + landing bounce)
      const spawnElapsed = now - spawnAtRef.current;
      if (spawnAtRef.current > 0 && spawnElapsed >= 0 && spawnElapsed < 320) {
        const sp = spawnElapsed / 320;
        const easeOut = 1 - (1 - sp) * (1 - sp);
        offsetZ -= 1.85 * (1 - easeOut);
        offsetY += Math.sin(sp * Math.PI) * 0.46;
        bodyRotX += 0.22 * (1 - easeOut);
        const popScale = 0.35 + 0.65 * easeOut;
        scaleX *= popScale;
        scaleY *= popScale;
        scaleZ *= popScale;
        if (sp > 0.72) {
          const land = Math.sin(((sp - 0.72) / 0.28) * Math.PI);
          scaleX *= 1 + land * 0.14;
          scaleY *= 1 - land * 0.16;
          scaleZ *= 1 + land * 0.14;
        }
      }

      // Heavy Hit Reaction (240ms): bright white flash, violent -0.55 Z knockback, squash & backward tilt
      const hitElapsed = now - lastHitAt;
      const isHit = lastHitAt > 0 && hitElapsed >= 0 && hitElapsed < 240;
      if (isHit) {
        const hp = 1 - hitElapsed / 240;
        offsetZ -= hp * 0.55;
        bodyRotX -= hp * 0.38;
        scaleX *= 1 + hp * 0.22;
        scaleY *= 1 - hp * 0.22;
        scaleZ *= 1 + hp * 0.14;
        applyEmissiveOverride(body, 'hit', 1.3 * (0.45 + 0.55 * hp));
        emissiveModeRef.current = 'hit';
      } else if (isSkillCast) {
        const p = skillElapsed / 580;
        if (p < 0.42) {
          // Vivid crimson charge glow
          const intensity = 0.9 + 0.6 * (p / 0.42);
          applyEmissiveOverride(body, 'skill_cast', intensity, 0xf43f5e);
        } else {
          // Blazing gold slam flash
          const fade = 1 - ((p - 0.42) / 0.58) * 0.65;
          applyEmissiveOverride(body, 'skill_cast', 1.4 * fade, 0xfacc15);
        }
        emissiveModeRef.current = 'skill_cast';
      } else if (isTelegraphing && combatPhase === 'fighting') {
        if (enemyNextIsSkill) {
          const pulse = 0.65 + 0.75 * (0.5 + 0.5 * Math.sin(t * 28));
          applyEmissiveOverride(body, 'skill_telegraph', pulse);
          emissiveModeRef.current = 'skill_telegraph';
        } else {
          const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 22));
          applyEmissiveOverride(body, 'telegraph', pulse);
          emissiveModeRef.current = 'telegraph';
        }
      } else if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    }

    root.position.set(offsetX, 0, -2.2 + offsetZ);
    body.position.y = offsetY;
    body.rotation.set(bodyRotX, bodyRotY, bodyRotZ);
    body.scale.set(scaleX, scaleY, scaleZ);

    // Boss aura rings
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * (tier === 'mega_boss' ? 1.2 : 0.9);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= delta * 1.9;
    }
  });

  const isMajor = tier === 'major_boss';
  const isMega = tier === 'mega_boss';

  return (
    <group ref={rootRef} position={[0, 0, -2.2]}>
      {/* Major Boss: Single Rotating Aura Ring */}
      {isMajor && (
        <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.18, 1.46, 20]} />
          <meshStandardMaterial
            color="#f97316"
            emissive="#ea580c"
            emissiveIntensity={1.1}
            flatShading
            transparent
            opacity={0.85}
            side={2}
          />
        </mesh>
      )}

      {/* Mega Boss: Dual Counter-Rotating Aura Rings */}
      {isMega && (
        <>
          <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.65, 1.98, 24]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.25}
              flatShading
              transparent
              opacity={0.9}
              side={2}
            />
          </mesh>
          <mesh ref={innerRingRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.42, 16]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#e11d48"
              emissiveIntensity={1.2}
              flatShading
              transparent
              opacity={0.85}
              side={2}
            />
          </mesh>
        </>
      )}

      <group ref={bodyRef}>
        <EnemySilhouette enemyId={enemyId} />
      </group>
    </group>
  );
}
