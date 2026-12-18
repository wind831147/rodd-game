import type { EnemyModelId } from '../../shared/types';

export function NormalEnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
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

    default:
      return null;
  }
}
