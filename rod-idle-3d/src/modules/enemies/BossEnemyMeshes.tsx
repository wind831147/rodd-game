import type { EnemyModelId } from '../../shared/types';

export function BossEnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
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

    default:
      return null;
  }
}
