import type { EnemyModelId } from '../../shared/types';

export function IcefieldEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 11. Ice Wisp (Normal Floating, H ~1.35, 11 meshes — ground shimmer disc, hovering crystal + eyes + orbiting shards)
    case 'ice_wisp':
      return (
        <group>
          {/* Subtle Ground Anchor Frost Shimmer (y = 0.03) */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.42, 12]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.7}
              transparent
              opacity={0.55}
              side={2}
              flatShading
            />
          </mesh>

          {/* Hovering Crystal Core Body */}
          <group name="rig_body" position={[0, 0.88, 0]}>
            <mesh castShadow>
              <icosahedronGeometry args={[0.38, 0]} />
              <meshStandardMaterial
                color="#67e8f9"
                emissive="#06b6d4"
                emissiveIntensity={0.8}
                transparent
                opacity={0.9}
                flatShading
              />
            </mesh>
            <mesh name="rig_core">
              <octahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.4} flatShading />
            </mesh>
            {/* Expressive Face Crest + High-Contrast Dark Mask & Glowing Eyes */}
            <group name="rig_head" position={[0, 0.04, 0.24]}>
              <mesh position={[0, 0.34, -0.18]} castShadow>
                <coneGeometry args={[0.14, 0.34, 4]} />
                <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.55} flatShading />
              </mesh>
              <mesh position={[0, 0.02, 0.11]}>
                <boxGeometry args={[0.36, 0.15, 0.06]} />
                <meshStandardMaterial color="#0f172a" flatShading />
              </mesh>
              <mesh position={[-0.1, 0.02, 0.15]}>
                <boxGeometry args={[0.08, 0.09, 0.04]} />
                <meshStandardMaterial color="#ffffff" emissive="#38bdf8" emissiveIntensity={1.7} flatShading />
              </mesh>
              <mesh position={[0.1, 0.02, 0.15]}>
                <boxGeometry args={[0.08, 0.09, 0.04]} />
                <meshStandardMaterial color="#ffffff" emissive="#38bdf8" emissiveIntensity={1.7} flatShading />
              </mesh>
            </group>
            {/* Lower Icicle Tail */}
            <group name="rig_tail" position={[0, -0.34, 0]}>
              <mesh position={[0, -0.18, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                <coneGeometry args={[0.18, 0.44, 5]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} flatShading />
              </mesh>
            </group>
          </group>

          {/* Counter-Orbiting Frost Shards */}
          <group name="rig_orbitA" position={[0, 0.82, 0]}>
            <mesh position={[-0.54, 0.06, 0.16]} rotation={[0.4, 0.2, 0.35]} castShadow>
              <coneGeometry args={[0.11, 0.38, 4]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.65} flatShading />
            </mesh>
            <mesh position={[0.54, -0.06, -0.16]} rotation={[-0.4, 0.2, -0.35]} castShadow>
              <coneGeometry args={[0.11, 0.38, 4]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.65} flatShading />
            </mesh>
          </group>
          <group name="rig_orbitB" position={[0, 1.04, 0]}>
            <mesh position={[0.46, 0, 0.28]} rotation={[0.3, 0, -0.45]} castShadow>
              <octahedronGeometry args={[0.1, 0]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.9} flatShading />
            </mesh>
            <mesh position={[-0.46, 0, -0.28]} rotation={[-0.3, 0, 0.45]} castShadow>
              <octahedronGeometry args={[0.1, 0]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.9} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 12. Ice Yeti (Normal, H ~1.40, 17 meshes — navy-slate paws contrast snow, connected arms, fierce eyes + jaw)
    case 'ice_yeti':
      return (
        <group>
          {/* Grounded Dark Slate Legs + Feet (hip y = 0.46, bottom y = 0) */}
          {(['left', 'right'] as const).map((side) => (
            <group key={side} name={side === 'left' ? 'rig_leftLeg' : 'rig_rightLeg'} position={[side === 'left' ? -0.22 : 0.22, 0.46, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow>
                <boxGeometry args={[0.24, 0.36, 0.24]} />
                <meshStandardMaterial color="#cbd5e1" flatShading />
              </mesh>
              <mesh position={[0, -0.39, 0.05]} castShadow>
                <boxGeometry args={[0.26, 0.14, 0.32]} />
                <meshStandardMaterial color="#1e3a8a" flatShading />
              </mesh>
            </group>
          ))}

          {/* Broad White-Fur Barrel Torso */}
          <mesh position={[0, 0.78, 0]} castShadow>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#f8fafc" flatShading />
          </mesh>
          <mesh position={[0, 0.84, 0.32]} castShadow>
            <boxGeometry args={[0.44, 0.34, 0.2]} />
            <meshStandardMaterial color="#dbeafe" flatShading />
          </mesh>

          {/* Connected Heavy Fur Arms + Shoulder Caps + Claws (zero armpit gap) */}
          {(['left', 'right'] as const).map((side) => {
            const sx = side === 'left' ? -1 : 1;
            return (
              <group key={side} name={side === 'left' ? 'rig_leftArm' : 'rig_rightArm'} position={[sx * 0.36, 0.94, 0.04]}>
                <mesh position={[sx * 0.04, 0.02, 0]} castShadow>
                  <dodecahedronGeometry args={[0.17, 0]} />
                  <meshStandardMaterial color="#f1f5f9" flatShading />
                </mesh>
                <mesh position={[sx * 0.08, -0.24, 0.06]} rotation={[0.2, 0, -sx * 0.1]} castShadow>
                  <boxGeometry args={[0.22, 0.56, 0.22]} />
                  <meshStandardMaterial color="#e2e8f0" flatShading />
                </mesh>
                <mesh position={[sx * 0.1, -0.52, 0.12]} castShadow>
                  <boxGeometry args={[0.24, 0.14, 0.26]} />
                  <meshStandardMaterial color="#1e3a8a" flatShading />
                </mesh>
              </group>
            );
          })}

          {/* Head + Cyan Horns + Glowing Eyes + Roaring Jaw */}
          <group name="rig_head" position={[0, 1.12, 0.12]}>
            <mesh position={[0, 0.1, 0.04]} castShadow>
              <boxGeometry args={[0.4, 0.34, 0.36]} />
              <meshStandardMaterial color="#93c5fd" flatShading />
            </mesh>
            <mesh position={[-0.22, 0.3, 0]} rotation={[0, 0, 0.42]} castShadow>
              <coneGeometry args={[0.075, 0.24, 4]} />
              <meshStandardMaterial color="#0284c7" flatShading />
            </mesh>
            <mesh position={[0.22, 0.3, 0]} rotation={[0, 0, -0.42]} castShadow>
              <coneGeometry args={[0.075, 0.24, 4]} />
              <meshStandardMaterial color="#0284c7" flatShading />
            </mesh>
            <mesh position={[-0.1, 0.14, 0.225]}>
              <boxGeometry args={[0.075, 0.065, 0.04]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} flatShading />
            </mesh>
            <mesh position={[0.1, 0.14, 0.225]}>
              <boxGeometry args={[0.075, 0.065, 0.04]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} flatShading />
            </mesh>
            <group name="rig_jaw" position={[0, -0.04, 0.12]}>
              <mesh position={[0, -0.04, 0.06]} castShadow>
                <boxGeometry args={[0.26, 0.1, 0.18]} />
                <meshStandardMaterial color="#1e3a8a" flatShading />
              </mesh>
            </group>
          </group>
        </group>
      );

    // 13. Ice Knight (Normal, H ~1.46, 18 meshes — connected arms gripping Shield & Ice Spear, visor eyes, cape)
    case 'ice_knight':
      return (
        <group>
          {/* Armored Legs + Boots (hip y = 0.50, bottom y = 0) */}
          {(['left', 'right'] as const).map((side) => (
            <group key={side} name={side === 'left' ? 'rig_leftLeg' : 'rig_rightLeg'} position={[side === 'left' ? -0.16 : 0.16, 0.5, 0]}>
              <mesh position={[0, -0.2, 0]} castShadow>
                <boxGeometry args={[0.17, 0.4, 0.2]} />
                <meshStandardMaterial color="#1e3a8a" metalness={0.6} flatShading />
              </mesh>
              <mesh position={[0, -0.44, 0.04]} castShadow>
                <boxGeometry args={[0.19, 0.12, 0.26]} />
                <meshStandardMaterial color="#0f172a" metalness={0.65} flatShading />
              </mesh>
            </group>
          ))}

          {/* Frost-Steel Chestplate + Belt + Back Cape */}
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[0.52, 0.56, 0.34]} />
            <meshStandardMaterial color="#0284c7" metalness={0.65} flatShading />
          </mesh>
          <mesh position={[0, 0.54, 0]} castShadow>
            <boxGeometry args={[0.54, 0.09, 0.36]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} flatShading />
          </mesh>
          <group name="rig_tail" position={[0, 1.0, -0.18]}>
            <mesh position={[0, -0.36, -0.06]} rotation={[0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.46, 0.74, 0.05]} />
              <meshStandardMaterial color="#1d4ed8" flatShading />
            </mesh>
          </group>

          {/* Horned Frost Helm + Glowing Cyan Visor Eyes */}
          <group name="rig_head" position={[0, 1.08, 0]}>
            <mesh position={[0, 0.18, 0]} castShadow>
              <boxGeometry args={[0.34, 0.36, 0.34]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.7} flatShading />
            </mesh>
            <mesh position={[0, 0.18, 0.175]}>
              <boxGeometry args={[0.26, 0.09, 0.04]} />
              <meshStandardMaterial color="#0f172a" flatShading />
            </mesh>
            <mesh position={[-0.07, 0.18, 0.2]}>
              <boxGeometry args={[0.065, 0.045, 0.02]} />
              <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.5} flatShading />
            </mesh>
            <mesh position={[0.07, 0.18, 0.2]}>
              <boxGeometry args={[0.065, 0.045, 0.02]} />
              <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.5} flatShading />
            </mesh>
            <mesh position={[-0.2, 0.36, 0]} rotation={[0, 0, 0.45]} castShadow>
              <coneGeometry args={[0.055, 0.22, 4]} />
              <meshStandardMaterial color="#bae6fd" flatShading />
            </mesh>
            <mesh position={[0.2, 0.36, 0]} rotation={[0, 0, -0.45]} castShadow>
              <coneGeometry args={[0.055, 0.22, 4]} />
              <meshStandardMaterial color="#bae6fd" flatShading />
            </mesh>
          </group>

          {/* Connected Left Arm + Faceted Frost Kite Shield */}
          <group name="rig_leftArm" position={[-0.31, 0.94, 0.04]}>
            <mesh position={[-0.04, -0.18, 0.08]} rotation={[0.35, 0, 0.1]} castShadow>
              <boxGeometry args={[0.15, 0.4, 0.15]} />
              <meshStandardMaterial color="#1e3a8a" metalness={0.6} flatShading />
            </mesh>
            <mesh position={[-0.1, -0.18, 0.26]} rotation={[0, 0.28, 0]} castShadow>
              <boxGeometry args={[0.1, 0.64, 0.46]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.4} metalness={0.5} flatShading />
            </mesh>
          </group>

          {/* Connected Right Arm + Glowing Ice Lance */}
          <group name="rig_rightArm" position={[0.31, 0.94, 0.04]}>
            <mesh position={[0.04, -0.18, 0.1]} rotation={[0.55, 0, -0.08]} castShadow>
              <boxGeometry args={[0.15, 0.4, 0.15]} />
              <meshStandardMaterial color="#1e3a8a" metalness={0.6} flatShading />
            </mesh>
            <mesh position={[0.06, -0.12, 0.48]} rotation={[1.15, 0, 0]} castShadow>
              <coneGeometry args={[0.09, 1.18, 4]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.65} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 14. Major Boss: Frost Giant (H ~2.82, 21 meshes — grounded boots, connected arms holding Great-Axe, glowing eyes)
    case 'boss_frost_giant':
      return (
        <group>
          {/* Armored Giant Legs + Boots (hip y = 0.96, bottom y = 0) */}
          {(['left', 'right'] as const).map((side) => (
            <group key={side} name={side === 'left' ? 'rig_leftLeg' : 'rig_rightLeg'} position={[side === 'left' ? -0.42 : 0.42, 0.96, 0]}>
              <mesh position={[0, -0.4, 0]} castShadow>
                <boxGeometry args={[0.38, 0.8, 0.4]} />
                <meshStandardMaterial color="#1e3a8a" flatShading />
              </mesh>
              <mesh position={[0, -0.86, 0.08]} castShadow>
                <boxGeometry args={[0.44, 0.2, 0.52]} />
                <meshStandardMaterial color="#0f172a" metalness={0.55} flatShading />
              </mesh>
            </group>
          ))}

          {/* Broad Glacier Torso + Iron-Gold Belt + Fur Shoulder Pads + Glowing Glacier Core */}
          <mesh position={[0, 1.54, 0]} castShadow>
            <boxGeometry args={[1.18, 1.12, 0.68]} />
            <meshStandardMaterial color="#0284c7" flatShading />
          </mesh>
          <mesh position={[0, 1.06, 0]} castShadow>
            <boxGeometry args={[1.24, 0.2, 0.74]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} flatShading />
          </mesh>
          <mesh position={[0, 1.06, 0.39]} castShadow>
            <boxGeometry args={[0.28, 0.24, 0.08]} />
            <meshStandardMaterial color="#facc15" metalness={0.75} flatShading />
          </mesh>
          <mesh position={[-0.74, 2.02, 0]} castShadow>
            <dodecahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
          <mesh position={[0.74, 2.02, 0]} castShadow>
            <dodecahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial color="#e2e8f0" flatShading />
          </mesh>
          <mesh name="rig_core" position={[0, 1.56, 0.4]}>
            <icosahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#a5f3fc" emissive="#06b6d4" emissiveIntensity={1.55} flatShading />
          </mesh>

          {/* Connected Left Giant Arm + Iron Gauntlet */}
          <group name="rig_leftArm" position={[-0.72, 1.88, 0.04]}>
            <mesh position={[-0.1, -0.42, 0.08]} rotation={[0.2, 0, 0.12]} castShadow>
              <boxGeometry args={[0.3, 0.86, 0.3]} />
              <meshStandardMaterial color="#0369a1" flatShading />
            </mesh>
            <mesh position={[-0.14, -0.84, 0.16]} castShadow>
              <boxGeometry args={[0.34, 0.28, 0.34]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} flatShading />
            </mesh>
          </group>

          {/* Connected Right Giant Arm + Frost Great-Axe */}
          <group name="rig_rightArm" position={[0.72, 1.88, 0.04]}>
            <mesh position={[0.1, -0.42, 0.14]} rotation={[0.42, 0, -0.1]} castShadow>
              <boxGeometry args={[0.3, 0.86, 0.3]} />
              <meshStandardMaterial color="#0369a1" flatShading />
            </mesh>
            <mesh position={[0.14, -0.78, 0.32]} castShadow>
              <boxGeometry args={[0.34, 0.28, 0.34]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} flatShading />
            </mesh>
            {/* Great-Axe Shaft + Dual Crystalline Blade */}
            <mesh position={[0.18, -0.34, 0.42]} rotation={[0.32, 0, -0.1]} castShadow>
              <boxGeometry args={[0.12, 2.2, 0.12]} />
              <meshStandardMaterial color="#334155" flatShading />
            </mesh>
            <mesh position={[0.22, 0.42, 0.68]} rotation={[0.32, 0, -0.1]} castShadow>
              <boxGeometry args={[0.11, 0.72, 0.56]} />
              <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.85} flatShading />
            </mesh>
          </group>

          {/* Bearded Frost Giant Head + Ice Horns + Glowing Cyan Eyes */}
          <group name="rig_head" position={[0, 2.14, 0.08]}>
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[0.54, 0.52, 0.52]} />
              <meshStandardMaterial color="#bae6fd" flatShading />
            </mesh>
            <mesh position={[0, -0.02, 0.22]} castShadow>
              <coneGeometry args={[0.26, 0.36, 4]} />
              <meshStandardMaterial color="#f1f5f9" flatShading />
            </mesh>
            <mesh position={[-0.36, 0.56, 0]} rotation={[0, 0, 0.45]} castShadow>
              <coneGeometry args={[0.12, 0.5, 4]} />
              <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.65} flatShading />
            </mesh>
            <mesh position={[0.36, 0.56, 0]} rotation={[0, 0, -0.45]} castShadow>
              <coneGeometry args={[0.12, 0.5, 4]} />
              <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.65} flatShading />
            </mesh>
            <mesh position={[-0.14, 0.28, 0.265]}>
              <boxGeometry args={[0.11, 0.08, 0.04]} />
              <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={1.6} flatShading />
            </mesh>
            <mesh position={[0.14, 0.28, 0.265]}>
              <boxGeometry args={[0.11, 0.08, 0.04]} />
              <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={1.6} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 15. Mega Boss: Frost Dragon (Predatory crouched dragon stance, seamless sweeping crystal wings, head framed cleanly below HP HUD!)
    case 'mega_frost_dragon':
      return (
        <group>
          {/* 4 Grounded Armored Dragon Legs + Dark Glacier Claws (claw bottom y = 0) */}
          {(
            [
              ['rig_frontLeftLeg', -0.64, 0.96, 0.5, 0.36, 0.72, 0.42, -0.36, -0.83, 0.14, '#0284c7'],
              ['rig_frontRightLeg', 0.64, 0.96, 0.5, 0.36, 0.72, 0.42, -0.36, -0.83, 0.14, '#0284c7'],
              ['rig_backLeftLeg', -0.7, 0.92, -0.62, 0.42, 0.7, 0.52, -0.34, -0.79, 0.12, '#0369a1'],
              ['rig_backRightLeg', 0.7, 0.92, -0.62, 0.42, 0.7, 0.52, -0.34, -0.79, 0.12, '#0369a1'],
            ] as const
          ).map(([name, x, y, z, lw, lh, ld, ly, py, pz, color]) => (
            <group key={name} name={name} position={[x, y, z]}>
              <mesh position={[0, ly, 0]} castShadow>
                <boxGeometry args={[lw, lh, ld]} />
                <meshStandardMaterial color={color} emissive="#0369a1" emissiveIntensity={0.22} metalness={0.35} flatShading />
              </mesh>
              <mesh position={[0, py, pz]} castShadow>
                <boxGeometry args={[0.44, 0.26, 0.54]} />
                <meshStandardMaterial color="#1e293b" flatShading />
              </mesh>
            </group>
          ))}

          {/* Predatory Angled Dragon Torso + Pale Ice Chest Scales + Glowing Frost Heart */}
          <mesh position={[0, 1.32, -0.06]} rotation={[0.98, 0, 0]} castShadow>
            <cylinderGeometry args={[0.68, 0.88, 1.98, 6]} />
            <meshStandardMaterial color="#0ea5e9" emissive="#0369a1" emissiveIntensity={0.25} metalness={0.35} flatShading />
          </mesh>
          <mesh position={[0, 1.48, 0.58]} rotation={[0.35, 0, 0]} castShadow>
            <boxGeometry args={[0.94, 0.82, 0.78]} />
            <meshStandardMaterial color="#bae6fd" emissive="#0284c7" emissiveIntensity={0.22} flatShading />
          </mesh>
          <mesh name="rig_core" position={[0, 1.54, 0.98]}>
            <icosahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial color="#cffafe" emissive="#22d3ee" emissiveIntensity={1.75} flatShading />
          </mesh>
          {/* Forward-Craning Arched Dragon Neck */}
          <mesh position={[0, 2.04, 0.78]} rotation={[0.65, 0, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.46, 0.96, 6]} />
            <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.25} flatShading />
          </mesh>

          {/* Seamlessly Joined Sweeping Crystalline Dragon Wings (shoulder hub -> inner wing -> nested outer wing) */}
          {(['left', 'right'] as const).map((side) => {
            const sx = side === 'left' ? -1 : 1;
            return (
              <group key={side} name={side === 'left' ? 'rig_leftWing' : 'rig_rightWing'} position={[sx * 0.58, 1.72, 0.14]}>
                <group rotation={[0.12, -sx * 0.22, sx * 0.3]}>
                  <mesh castShadow>
                    <dodecahedronGeometry args={[0.28, 0]} />
                    <meshStandardMaterial color="#0284c7" flatShading />
                  </mesh>
                  <mesh position={[sx * 0.84, 0, -0.1]} castShadow>
                    <boxGeometry args={[1.76, 0.16, 1.06]} />
                    <meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.55} flatShading />
                  </mesh>
                  <group position={[sx * 1.62, 0.02, -0.14]} rotation={[0, -sx * 0.18, sx * 0.26]}>
                    <mesh position={[sx * 0.5, 0, -0.06]} castShadow>
                      <boxGeometry args={[1.1, 0.12, 0.78]} />
                      <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.72} flatShading />
                    </mesh>
                  </group>
                </group>
              </group>
            );
          })}

          {/* Fierce Horned Dragon Head + Glowing Eyes + Hinged Roaring Jaw + Golden Crown Horns (100% below Mega-Boss HP HUD!) */}
          <group name="rig_head" position={[0, 2.34, 1.08]}>
            <mesh position={[0, 0.12, 0.16]} castShadow>
              <boxGeometry args={[0.64, 0.4, 0.88]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.3} flatShading />
            </mesh>
            <group name="rig_jaw" position={[0, -0.06, 0.08]}>
              <mesh position={[0, -0.07, 0.28]} castShadow>
                <boxGeometry args={[0.5, 0.16, 0.74]} />
                <meshStandardMaterial color="#0284c7" flatShading />
              </mesh>
            </group>
            <mesh position={[-0.26, 0.2, 0.59]}>
              <boxGeometry args={[0.18, 0.11, 0.1]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.7} flatShading />
            </mesh>
            <mesh position={[0.26, 0.2, 0.59]}>
              <boxGeometry args={[0.18, 0.11, 0.1]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.7} flatShading />
            </mesh>
            <mesh position={[-0.34, 0.52, -0.08]} rotation={[-0.45, 0, 0.34]} castShadow>
              <coneGeometry args={[0.13, 0.66, 4]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.9} metalness={0.8} flatShading />
            </mesh>
            <mesh position={[0.34, 0.52, -0.08]} rotation={[-0.45, 0, -0.34]} castShadow>
              <coneGeometry args={[0.13, 0.66, 4]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.9} metalness={0.8} flatShading />
            </mesh>
          </group>

          {/* Sweeping Spiked Dragon Tail */}
          <group name="rig_tail" position={[0, 0.96, -0.92]}>
            <mesh position={[0, -0.08, -0.48]} rotation={[-1.4, 0, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.38, 1.05, 5]} />
              <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.22} flatShading />
            </mesh>
            <group name="rig_tailTip" position={[0, -0.18, -0.96]}>
              <mesh position={[0, 0.08, -0.44]} rotation={[-1.38, 0, 0]} castShadow>
                <coneGeometry args={[0.22, 0.94, 5]} />
                <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.68} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      );

    default:
      return null;
  }
}
