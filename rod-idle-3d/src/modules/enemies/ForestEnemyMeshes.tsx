import type { EnemyModelId } from '../../shared/types';

export function ForestEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 1. Forest Slime (Normal, H ~1.05, 10 meshes)
    case 'forest_slime':
      return (
        <group>
          {/* Grounded slime puddle rim (y = 0..0.06) */}
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.64, 0.06, 8]} />
            <meshStandardMaterial color="#16a34a" roughness={0.25} transparent opacity={0.78} flatShading />
          </mesh>

          {/* Elastic Jelly Body */}
          <group name="rig_body" position={[0, 0.04, 0]}>
            <mesh position={[0, 0.42, 0]} scale={[1.12, 0.86, 1.08]} castShadow>
              <dodecahedronGeometry args={[0.54, 0]} />
              <meshStandardMaterial color="#22c55e" roughness={0.2} transparent opacity={0.86} flatShading />
            </mesh>
            {/* Glowing Nucleus Core */}
            <mesh name="rig_core" position={[0, 0.38, 0]}>
              <icosahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color="#bef264" emissive="#4ade80" emissiveIntensity={0.75} flatShading />
            </mesh>
            {/* Cute Sprout Leaf Crest */}
            <group name="rig_head" position={[0, 0.86, 0.02]}>
              <mesh position={[0, 0.06, 0]} castShadow>
                <cylinderGeometry args={[0.025, 0.035, 0.14, 5]} />
                <meshStandardMaterial color="#15803d" flatShading />
              </mesh>
              <mesh position={[0.1, 0.14, 0.02]} rotation={[0.2, 0, -0.65]} castShadow>
                <coneGeometry args={[0.08, 0.22, 4]} />
                <meshStandardMaterial color="#84cc16" flatShading />
              </mesh>
            </group>
            {/* Expressive Eyes + White Specular Highlights */}
            <mesh position={[-0.18, 0.5, 0.46]}>
              <boxGeometry args={[0.11, 0.14, 0.08]} />
              <meshStandardMaterial color="#0f172a" flatShading />
            </mesh>
            <mesh position={[0.18, 0.5, 0.46]}>
              <boxGeometry args={[0.11, 0.14, 0.08]} />
              <meshStandardMaterial color="#0f172a" flatShading />
            </mesh>
            <mesh position={[-0.15, 0.54, 0.505]}>
              <boxGeometry args={[0.04, 0.04, 0.02]} />
              <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} flatShading />
            </mesh>
            <mesh position={[0.21, 0.54, 0.505]}>
              <boxGeometry args={[0.04, 0.04, 0.02]} />
              <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} flatShading />
            </mesh>
            {/* Cute Smile */}
            <mesh position={[0, 0.36, 0.49]}>
              <boxGeometry args={[0.16, 0.045, 0.04]} />
              <meshStandardMaterial color="#14532d" flatShading />
            </mesh>
          </group>
        </group>
      );

    // 2. Forest Goblin (Normal, H ~1.22, 16 meshes — leather boots contrast grass!)
    case 'forest_goblin':
      return (
        <group>
          {/* Left Leg + Boot (hip y = 0.38, boot bottom y = 0) */}
          <group name="rig_leftLeg" position={[-0.14, 0.38, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <boxGeometry args={[0.13, 0.26, 0.14]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
            <mesh position={[0, -0.32, 0.03]} castShadow>
              <boxGeometry args={[0.15, 0.12, 0.22]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>
          {/* Right Leg + Boot (hip y = 0.38, boot bottom y = 0) */}
          <group name="rig_rightLeg" position={[0.14, 0.38, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <boxGeometry args={[0.13, 0.26, 0.14]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
            <mesh position={[0, -0.32, 0.03]} castShadow>
              <boxGeometry args={[0.15, 0.12, 0.22]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>

          {/* Torso & Leather Belt */}
          <mesh position={[0, 0.6, 0]} castShadow>
            <boxGeometry args={[0.42, 0.44, 0.28]} />
            <meshStandardMaterial color="#78350f" flatShading />
          </mesh>
          <mesh position={[0, 0.43, 0]} castShadow>
            <boxGeometry args={[0.45, 0.09, 0.3]} />
            <meshStandardMaterial color="#d97706" metalness={0.55} flatShading />
          </mesh>

          {/* Head + Ears + Nose + Glowing Eyes */}
          <group name="rig_head" position={[0, 0.84, 0.02]}>
            <mesh position={[0, 0.16, 0.02]} castShadow>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color="#65a30d" flatShading />
            </mesh>
            <mesh position={[-0.28, 0.2, 0]} rotation={[0, 0, 1.1]} castShadow>
              <coneGeometry args={[0.075, 0.26, 4]} />
              <meshStandardMaterial color="#65a30d" flatShading />
            </mesh>
            <mesh position={[0.28, 0.2, 0]} rotation={[0, 0, -1.1]} castShadow>
              <coneGeometry args={[0.075, 0.26, 4]} />
              <meshStandardMaterial color="#65a30d" flatShading />
            </mesh>
            <mesh position={[0, 0.14, 0.24]} rotation={[1.25, 0, 0]} castShadow>
              <coneGeometry args={[0.055, 0.14, 4]} />
              <meshStandardMaterial color="#4d7c0f" flatShading />
            </mesh>
            <mesh position={[-0.09, 0.2, 0.22]}>
              <boxGeometry args={[0.07, 0.065, 0.05]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.85} flatShading />
            </mesh>
            <mesh position={[0.09, 0.2, 0.22]}>
              <boxGeometry args={[0.07, 0.065, 0.05]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.85} flatShading />
            </mesh>
          </group>

          {/* Connected Left Arm (shoulder overlaps torso at x = -0.24) */}
          <group name="rig_leftArm" position={[-0.24, 0.74, 0.02]}>
            <mesh position={[-0.04, -0.14, 0.06]} rotation={[0.35, 0, 0.14]} castShadow>
              <boxGeometry args={[0.12, 0.34, 0.12]} />
              <meshStandardMaterial color="#65a30d" flatShading />
            </mesh>
          </group>

          {/* Connected Right Arm + Studded War Club (attached to hand!) */}
          <group name="rig_rightArm" position={[0.24, 0.74, 0.02]}>
            <mesh position={[0.04, -0.14, 0.06]} rotation={[0.45, 0, -0.12]} castShadow>
              <boxGeometry args={[0.12, 0.34, 0.12]} />
              <meshStandardMaterial color="#65a30d" flatShading />
            </mesh>
            <mesh position={[0.06, -0.18, 0.3]} rotation={[1.05, 0, -0.12]} castShadow>
              <cylinderGeometry args={[0.09, 0.04, 0.66, 5]} />
              <meshStandardMaterial color="#92400e" flatShading />
            </mesh>
            <mesh position={[0.09, -0.05, 0.56]} castShadow>
              <dodecahedronGeometry args={[0.1, 0]} />
              <meshStandardMaterial color="#475569" metalness={0.5} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 3. Forest Wolf (Normal, H ~1.22, 16 meshes — 4 grounded legs + jaw + mane + tail)
    case 'forest_wolf':
      return (
        <group>
          {/* 4 Articulated Legs (hip y = 0.48, paw bottom y = 0) */}
          <group name="rig_frontLeftLeg" position={[-0.19, 0.48, 0.32]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.13, 0.4, 0.14]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.43, 0.03]} castShadow>
              <boxGeometry args={[0.14, 0.1, 0.18]} />
              <meshStandardMaterial color="#1e293b" flatShading />
            </mesh>
          </group>
          <group name="rig_frontRightLeg" position={[0.19, 0.48, 0.32]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.13, 0.4, 0.14]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.43, 0.03]} castShadow>
              <boxGeometry args={[0.14, 0.1, 0.18]} />
              <meshStandardMaterial color="#1e293b" flatShading />
            </mesh>
          </group>
          <group name="rig_backLeftLeg" position={[-0.19, 0.48, -0.32]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.14, 0.4, 0.16]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.43, 0.03]} castShadow>
              <boxGeometry args={[0.14, 0.1, 0.18]} />
              <meshStandardMaterial color="#1e293b" flatShading />
            </mesh>
          </group>
          <group name="rig_backRightLeg" position={[0.19, 0.48, -0.32]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.14, 0.4, 0.16]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.43, 0.03]} castShadow>
              <boxGeometry args={[0.14, 0.1, 0.18]} />
              <meshStandardMaterial color="#1e293b" flatShading />
            </mesh>
          </group>

          {/* Torso + Shaggy Chest Mane */}
          <mesh position={[0, 0.58, -0.02]} castShadow>
            <boxGeometry args={[0.48, 0.38, 0.92]} />
            <meshStandardMaterial color="#64748b" flatShading />
          </mesh>
          <mesh position={[0, 0.64, 0.36]} castShadow>
            <dodecahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color="#cbd5e1" flatShading />
          </mesh>

          {/* Head + Snout + Ears + Fierce Glowing Eyes + Hinged Jaw */}
          <group name="rig_head" position={[0, 0.78, 0.46]}>
            <mesh position={[0, 0.06, 0.08]} castShadow>
              <boxGeometry args={[0.36, 0.32, 0.36]} />
              <meshStandardMaterial color="#94a3b8" flatShading />
            </mesh>
            <mesh position={[0, 0.02, 0.34]} castShadow>
              <boxGeometry args={[0.2, 0.14, 0.24]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <group name="rig_jaw" position={[0, -0.05, 0.2]}>
              <mesh position={[0, -0.03, 0.12]} castShadow>
                <boxGeometry args={[0.17, 0.07, 0.22]} />
                <meshStandardMaterial color="#334155" flatShading />
              </mesh>
            </group>
            <mesh position={[-0.12, 0.28, 0.04]} castShadow>
              <coneGeometry args={[0.07, 0.22, 4]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0.12, 0.28, 0.04]} castShadow>
              <coneGeometry args={[0.07, 0.22, 4]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[-0.11, 0.12, 0.26]}>
              <boxGeometry args={[0.07, 0.055, 0.04]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.9} flatShading />
            </mesh>
            <mesh position={[0.11, 0.12, 0.26]}>
              <boxGeometry args={[0.07, 0.055, 0.04]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.9} flatShading />
            </mesh>
          </group>

          {/* Articulated Bushy Tail */}
          <group name="rig_tail" position={[0, 0.66, -0.46]}>
            <mesh position={[0, 0.1, -0.2]} rotation={[-0.85, 0, 0]} castShadow>
              <coneGeometry args={[0.11, 0.5, 5]} />
              <meshStandardMaterial color="#cbd5e1" flatShading />
            </mesh>
          </group>
        </group>
      );

    // 4. Major Boss: Moss Golem (H ~2.65, 19 meshes — grounded feet, connected boulder arms, glowing eyes)
    case 'boss_moss_golem':
      return (
        <group>
          {/* Left Stone Pillar Leg + Foot (hip y = 0.86, bottom y = 0) */}
          <group name="rig_leftLeg" position={[-0.46, 0.86, 0]}>
            <mesh position={[0, -0.36, 0]} castShadow>
              <boxGeometry args={[0.42, 0.72, 0.44]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.76, 0.08]} castShadow>
              <boxGeometry args={[0.48, 0.2, 0.56]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>
          {/* Right Stone Pillar Leg + Foot */}
          <group name="rig_rightLeg" position={[0.46, 0.86, 0]}>
            <mesh position={[0, -0.36, 0]} castShadow>
              <boxGeometry args={[0.42, 0.72, 0.44]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0, -0.76, 0.08]} castShadow>
              <boxGeometry args={[0.48, 0.2, 0.56]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>

          {/* Pelvis & Massive Stone Torso */}
          <mesh position={[0, 0.96, 0]} castShadow>
            <boxGeometry args={[1.05, 0.34, 0.62]} />
            <meshStandardMaterial color="#334155" flatShading />
          </mesh>
          <mesh position={[0, 1.54, 0]} castShadow>
            <dodecahedronGeometry args={[0.92, 0]} />
            <meshStandardMaterial color="#64748b" flatShading />
          </mesh>
          {/* Mossy Mantle & Glowing Emerald Core */}
          <mesh position={[0, 2.02, -0.14]} scale={[1.25, 0.55, 0.9]} castShadow>
            <dodecahedronGeometry args={[0.62, 0]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          <mesh name="rig_core" position={[0, 1.54, 0.74]}>
            <icosahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={1.45} flatShading />
          </mesh>

          {/* Connected Left Boulder Arm (shoulder overlaps torso at x = -0.84) */}
          <group name="rig_leftArm" position={[-0.84, 1.84, 0.04]}>
            <mesh position={[-0.1, 0.04, 0]} castShadow>
              <dodecahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color="#15803d" flatShading />
            </mesh>
            <mesh position={[-0.18, -0.44, 0.1]} castShadow>
              <boxGeometry args={[0.38, 0.72, 0.38]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[-0.2, -0.92, 0.16]} castShadow>
              <dodecahedronGeometry args={[0.3, 0]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>

          {/* Connected Right Boulder Arm */}
          <group name="rig_rightArm" position={[0.84, 1.84, 0.04]}>
            <mesh position={[0.1, 0.04, 0]} castShadow>
              <dodecahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color="#15803d" flatShading />
            </mesh>
            <mesh position={[0.18, -0.44, 0.1]} castShadow>
              <boxGeometry args={[0.38, 0.72, 0.38]} />
              <meshStandardMaterial color="#475569" flatShading />
            </mesh>
            <mesh position={[0.2, -0.92, 0.16]} castShadow>
              <dodecahedronGeometry args={[0.3, 0]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
          </group>

          {/* Head + Glowing Emerald Visor Eyes */}
          <group name="rig_head" position={[0, 2.26, 0.16]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.58, 0.46, 0.5]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
            <mesh position={[0, 0.38, 0.04]} castShadow>
              <boxGeometry args={[0.64, 0.12, 0.54]} />
              <meshStandardMaterial color="#166534" flatShading />
            </mesh>
            <mesh position={[-0.14, 0.16, 0.255]}>
              <boxGeometry args={[0.12, 0.09, 0.04]} />
              <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.5} flatShading />
            </mesh>
            <mesh position={[0.14, 0.16, 0.255]}>
              <boxGeometry args={[0.12, 0.09, 0.04]} />
              <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.5} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 5. Mega Boss: World Treant (H ~3.95, 22 meshes — 4 grounded roots, articulated branch arms, roaring bark face)
    case 'mega_world_treant':
      return (
        <group>
          {/* 4 Massive Grounded Root-Legs (splaying outward into y = 0) */}
          <group name="rig_frontLeftLeg" position={[-0.56, 0.48, 0.4]}>
            <mesh position={[-0.18, -0.24, 0.18]} rotation={[-0.45, 0, -0.45]} castShadow>
              <boxGeometry args={[0.34, 0.62, 0.36]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>
          <group name="rig_frontRightLeg" position={[0.56, 0.48, 0.4]}>
            <mesh position={[0.18, -0.24, 0.18]} rotation={[-0.45, 0, 0.45]} castShadow>
              <boxGeometry args={[0.34, 0.62, 0.36]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>
          <group name="rig_backLeftLeg" position={[-0.56, 0.48, -0.4]}>
            <mesh position={[-0.18, -0.24, -0.18]} rotation={[0.45, 0, -0.45]} castShadow>
              <boxGeometry args={[0.34, 0.62, 0.36]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>
          <group name="rig_backRightLeg" position={[0.56, 0.48, -0.4]}>
            <mesh position={[0.18, -0.24, -0.18]} rotation={[0.45, 0, 0.45]} castShadow>
              <boxGeometry args={[0.34, 0.62, 0.36]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>

          {/* Colossal Gnarled Trunk (bottom cleanly at y = 0.08 into roots) */}
          <mesh position={[0, 1.32, 0]} castShadow>
            <cylinderGeometry args={[0.78, 1.08, 2.48, 7]} />
            <meshStandardMaterial color="#78350f" roughness={0.85} flatShading />
          </mesh>
          {/* Glowing Heartwood Core */}
          <mesh name="rig_core" position={[0, 1.32, 0.84]}>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.65} flatShading />
          </mesh>

          {/* Sculpted Ancient Bark Face + Glowing Eyes + Roaring Jaw */}
          <group name="rig_head" position={[0, 2.08, 0.72]}>
            <mesh position={[0, 0.14, 0.04]} castShadow>
              <boxGeometry args={[0.92, 0.18, 0.24]} />
              <meshStandardMaterial color="#451a03" flatShading />
            </mesh>
            <mesh position={[-0.24, 0.02, 0.1]}>
              <boxGeometry args={[0.18, 0.12, 0.08]} />
              <meshStandardMaterial color="#fef08a" emissive="#4ade80" emissiveIntensity={1.6} flatShading />
            </mesh>
            <mesh position={[0.24, 0.02, 0.1]}>
              <boxGeometry args={[0.18, 0.12, 0.08]} />
              <meshStandardMaterial color="#fef08a" emissive="#4ade80" emissiveIntensity={1.6} flatShading />
            </mesh>
            <group name="rig_jaw" position={[0, -0.22, 0.04]}>
              <mesh position={[0, -0.06, 0.04]} castShadow>
                <boxGeometry args={[0.56, 0.16, 0.2]} />
                <meshStandardMaterial color="#451a03" flatShading />
              </mesh>
            </group>
          </group>

          {/* Connected Left Branch Arm (Upper Branch -> Mossy Elbow Knot -> Forearm Claw) */}
          <group name="rig_leftArm" position={[-0.78, 1.98, 0.1]}>
            <mesh position={[-0.36, -0.18, 0.1]} rotation={[0.22, 0, -0.92]} castShadow>
              <cylinderGeometry args={[0.24, 0.3, 1.02, 6]} />
              <meshStandardMaterial color="#713f12" flatShading />
            </mesh>
            <mesh position={[-0.74, -0.38, 0.22]} castShadow>
              <dodecahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial color="#166534" flatShading />
            </mesh>
            <mesh position={[-0.86, -0.86, 0.38]} rotation={[0.32, 0, -0.16]} castShadow>
              <cylinderGeometry args={[0.26, 0.2, 0.94, 6]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>

          {/* Connected Right Branch Arm (Upper Branch -> Mossy Elbow Knot -> Forearm Claw) */}
          <group name="rig_rightArm" position={[0.78, 1.98, 0.1]}>
            <mesh position={[0.36, -0.18, 0.1]} rotation={[0.22, 0, 0.92]} castShadow>
              <cylinderGeometry args={[0.24, 0.3, 1.02, 6]} />
              <meshStandardMaterial color="#713f12" flatShading />
            </mesh>
            <mesh position={[0.74, -0.38, 0.22]} castShadow>
              <dodecahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial color="#166534" flatShading />
            </mesh>
            <mesh position={[0.86, -0.86, 0.38]} rotation={[0.32, 0, 0.16]} castShadow>
              <cylinderGeometry args={[0.26, 0.2, 0.94, 6]} />
              <meshStandardMaterial color="#5c3a21" flatShading />
            </mesh>
          </group>

          {/* Multi-Cluster Canopy Crown + Golden Mega Crown (framed cleanly below HP HUD) */}
          <mesh position={[0, 2.74, 0]} castShadow>
            <dodecahedronGeometry args={[1.08, 0]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          <mesh position={[-0.82, 2.5, 0.18]} castShadow>
            <dodecahedronGeometry args={[0.64, 0]} />
            <meshStandardMaterial color="#166534" flatShading />
          </mesh>
          <mesh position={[0.82, 2.5, 0.18]} castShadow>
            <dodecahedronGeometry args={[0.64, 0]} />
            <meshStandardMaterial color="#166534" flatShading />
          </mesh>
          <mesh position={[0, 2.6, -0.62]} castShadow>
            <dodecahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial color="#22c55e" flatShading />
          </mesh>
          <mesh position={[0, 3.62, 0]} castShadow>
            <cylinderGeometry args={[0.48, 0.36, 0.34, 6]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.85} metalness={0.85} flatShading />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}
