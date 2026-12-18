import type { EnemyModelId } from '../../shared/types';

export function DesertEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 6. Desert Scorpion (Normal, H ~1.16, 18 meshes — 6 grounded legs, connected pincers, articulated curved tail)
    case 'desert_scorpion':
      return (
        <group>
          {/* 6 Grounded Legs (3 per side, connected to carapace, tips touch y = 0) */}
          {(['left', 'right'] as const).map((side) => {
            const sx = side === 'left' ? -1 : 1;
            return (
              <group key={side} name={side === 'left' ? 'rig_crawlLeft' : 'rig_crawlRight'} position={[0, 0.26, 0]}>
                {[0.24, -0.02, -0.28].map((z, idx) => (
                  <mesh key={idx} position={[sx * (idx === 1 ? 0.45 : 0.42), -0.11, z]} rotation={[0, 0, -sx * 0.46]} castShadow>
                    <boxGeometry args={[0.1, 0.36, 0.1]} />
                    <meshStandardMaterial color="#451a03" flatShading />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Segmented Carapace Body */}
          <mesh position={[0, 0.34, -0.04]} castShadow>
            <boxGeometry args={[0.64, 0.28, 0.82]} />
            <meshStandardMaterial color="#b45309" roughness={0.4} flatShading />
          </mesh>
          <mesh position={[0, 0.46, -0.06]} castShadow>
            <boxGeometry args={[0.46, 0.1, 0.66]} />
            <meshStandardMaterial color="#d97706" flatShading />
          </mesh>

          {/* Head Plate + Glowing Ruby Eyes */}
          <group name="rig_head" position={[0, 0.38, 0.4]}>
            <mesh position={[0, 0, 0.04]} castShadow>
              <boxGeometry args={[0.44, 0.22, 0.24]} />
              <meshStandardMaterial color="#92400e" flatShading />
            </mesh>
            <mesh position={[-0.12, 0.04, 0.16]}>
              <boxGeometry args={[0.07, 0.06, 0.04]} />
              <meshStandardMaterial color="#fca5a5" emissive="#ef4444" emissiveIntensity={1.1} flatShading />
            </mesh>
            <mesh position={[0.12, 0.04, 0.16]}>
              <boxGeometry args={[0.07, 0.06, 0.04]} />
              <meshStandardMaterial color="#fca5a5" emissive="#ef4444" emissiveIntensity={1.1} flatShading />
            </mesh>
          </group>

          {/* Connected Left Pincer Arm & Claw */}
          <group name="rig_leftArm" position={[-0.28, 0.34, 0.36]}>
            <mesh position={[-0.08, 0, 0.18]} rotation={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[0.14, 0.14, 0.38]} />
              <meshStandardMaterial color="#b45309" flatShading />
            </mesh>
            <mesh position={[-0.14, 0.02, 0.42]} rotation={[0, 0.25, 0]} castShadow>
              <dodecahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color="#dc2626" flatShading />
            </mesh>
          </group>

          {/* Connected Right Pincer Arm & Claw */}
          <group name="rig_rightArm" position={[0.28, 0.34, 0.36]}>
            <mesh position={[0.08, 0, 0.18]} rotation={[0, -0.42, 0]} castShadow>
              <boxGeometry args={[0.14, 0.14, 0.38]} />
              <meshStandardMaterial color="#b45309" flatShading />
            </mesh>
            <mesh position={[0.14, 0.02, 0.42]} rotation={[0, -0.25, 0]} castShadow>
              <dodecahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color="#dc2626" flatShading />
            </mesh>
          </group>

          {/* Articulated Arched Stinger Tail */}
          <group name="rig_tail" position={[0, 0.42, -0.4]}>
            <mesh position={[0, 0.18, -0.06]} rotation={[-0.38, 0, 0]} castShadow>
              <boxGeometry args={[0.22, 0.42, 0.22]} />
              <meshStandardMaterial color="#d97706" flatShading />
            </mesh>
            <group name="rig_tailTip" position={[0, 0.38, -0.1]}>
              <mesh position={[0, 0.16, 0.08]} rotation={[0.45, 0, 0]} castShadow>
                <boxGeometry args={[0.18, 0.36, 0.18]} />
                <meshStandardMaterial color="#f59e0b" flatShading />
              </mesh>
              <mesh position={[0, 0.3, 0.26]} rotation={[1.3, 0, 0]} castShadow>
                <coneGeometry args={[0.095, 0.34, 5]} />
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.85} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      );

    // 7. Desert Mummy (Normal, H ~1.40, 16 meshes — grounded sandals, connected outstretched arms, royal collar)
    case 'desert_mummy':
      return (
        <group>
          {/* Left Leg + Bronze Sandal (hip y = 0.50, bottom y = 0) */}
          <group name="rig_leftLeg" position={[-0.14, 0.5, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.16, 0.4, 0.16]} />
              <meshStandardMaterial color="#fef3c7" flatShading />
            </mesh>
            <mesh position={[0, -0.44, 0.03]} castShadow>
              <boxGeometry args={[0.18, 0.12, 0.24]} />
              <meshStandardMaterial color="#78350f" flatShading />
            </mesh>
          </group>
          {/* Right Leg + Bronze Sandal */}
          <group name="rig_rightLeg" position={[0.14, 0.5, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <boxGeometry args={[0.16, 0.4, 0.16]} />
              <meshStandardMaterial color="#fef3c7" flatShading />
            </mesh>
            <mesh position={[0, -0.44, 0.03]} castShadow>
              <boxGeometry args={[0.18, 0.12, 0.24]} />
              <meshStandardMaterial color="#78350f" flatShading />
            </mesh>
          </group>

          {/* Wrapped Torso + Royal Lapis & Gold Scarab Collar */}
          <mesh position={[0, 0.74, 0]} castShadow>
            <boxGeometry args={[0.48, 0.52, 0.3]} />
            <meshStandardMaterial color="#fde68a" flatShading />
          </mesh>
          <mesh position={[0, 0.94, 0.02]} castShadow>
            <boxGeometry args={[0.52, 0.12, 0.34]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.45} flatShading />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[0.5, 0.08, 0.32]} />
            <meshStandardMaterial color="#d97706" flatShading />
          </mesh>

          {/* Head + Dark Eye Recess + Glowing Cyan Soul Eyes + Trailing Bandage */}
          <group name="rig_head" position={[0, 1.02, 0]}>
            <mesh position={[0, 0.18, 0]} castShadow>
              <boxGeometry args={[0.36, 0.36, 0.36]} />
              <meshStandardMaterial color="#fef3c7" flatShading />
            </mesh>
            <mesh position={[0, 0.18, 0.165]}>
              <boxGeometry args={[0.28, 0.11, 0.05]} />
              <meshStandardMaterial color="#1e293b" flatShading />
            </mesh>
            <mesh position={[-0.08, 0.18, 0.195]}>
              <boxGeometry args={[0.07, 0.06, 0.03]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.25} flatShading />
            </mesh>
            <mesh position={[0.08, 0.18, 0.195]}>
              <boxGeometry args={[0.07, 0.06, 0.03]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.25} flatShading />
            </mesh>
          </group>

          {/* Trailing Back Bandage Tail */}
          <group name="rig_tail" position={[0, 0.92, -0.16]}>
            <mesh position={[0, -0.22, -0.06]} rotation={[0.28, 0, 0]} castShadow>
              <boxGeometry args={[0.14, 0.44, 0.05]} />
              <meshStandardMaterial color="#fde68a" flatShading />
            </mesh>
          </group>

          {/* Connected Left Outstretched Arm + Hanging Wrap */}
          <group name="rig_leftArm" position={[-0.28, 0.9, 0.04]}>
            <mesh position={[-0.02, -0.02, 0.22]} rotation={[1.45, 0, 0.08]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.14]} />
              <meshStandardMaterial color="#fde68a" flatShading />
            </mesh>
            <mesh position={[-0.02, -0.18, 0.34]} castShadow>
              <boxGeometry args={[0.08, 0.24, 0.05]} />
              <meshStandardMaterial color="#fef3c7" flatShading />
            </mesh>
          </group>

          {/* Connected Right Outstretched Arm + Hanging Wrap */}
          <group name="rig_rightArm" position={[0.28, 0.9, 0.04]}>
            <mesh position={[0.02, -0.02, 0.22]} rotation={[1.45, 0, -0.08]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.14]} />
              <meshStandardMaterial color="#fde68a" flatShading />
            </mesh>
            <mesh position={[0.02, -0.18, 0.34]} castShadow>
              <boxGeometry args={[0.08, 0.24, 0.05]} />
              <meshStandardMaterial color="#fef3c7" flatShading />
            </mesh>
          </group>
        </group>
      );

    // 8. Desert Beetle (Normal, H ~1.05, 16 meshes — 6 grounded obsidian legs, metallic shell, eyes + golden horn)
    case 'desert_beetle':
      return (
        <group>
          {/* 6 Grounded Legs (3 per side, connected into lower shell, bottom y = 0) */}
          {(['left', 'right'] as const).map((side) => {
            const sx = side === 'left' ? -1 : 1;
            return (
              <group key={side} name={side === 'left' ? 'rig_crawlLeft' : 'rig_crawlRight'} position={[0, 0.24, 0]}>
                {[0.26, 0, -0.26].map((z, idx) => (
                  <mesh key={idx} position={[sx * (idx === 1 ? 0.48 : 0.44), -0.1, z]} rotation={[0, 0, -sx * 0.42]} castShadow>
                    <boxGeometry args={[0.11, 0.34, 0.11]} />
                    <meshStandardMaterial color="#0f172a" flatShading />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Iridescent Turquoise Shell + Royal Gold Dorsal Crest & Rim */}
          <mesh position={[0, 0.44, -0.04]} scale={[1.08, 0.8, 1.24]} castShadow>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#0d9488" metalness={0.65} roughness={0.25} flatShading />
          </mesh>
          <mesh position={[0, 0.65, 0.04]} castShadow>
            <boxGeometry args={[0.32, 0.16, 0.64]} />
            <meshStandardMaterial color="#facc15" emissive="#b45309" emissiveIntensity={0.35} metalness={0.8} roughness={0.2} flatShading />
          </mesh>
          <mesh position={[0, 0.27, -0.02]} castShadow>
            <boxGeometry args={[0.74, 0.13, 0.86]} />
            <meshStandardMaterial color="#eab308" metalness={0.7} flatShading />
          </mesh>

          {/* Armored Head + Glowing Amber Eyes + Golden Horn + Mandibles */}
          <group name="rig_head" position={[0, 0.4, 0.48]}>
            <mesh position={[0, 0, 0.06]} castShadow>
              <boxGeometry args={[0.44, 0.28, 0.28]} />
              <meshStandardMaterial color="#115e59" metalness={0.55} flatShading />
            </mesh>
            <mesh position={[0, 0.18, 0.26]} rotation={[0.85, 0, 0]} castShadow>
              <coneGeometry args={[0.1, 0.48, 4]} />
              <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.35} metalness={0.75} flatShading />
            </mesh>
            <mesh position={[-0.14, 0.05, 0.2]}>
              <boxGeometry args={[0.08, 0.08, 0.05]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.0} flatShading />
            </mesh>
            <mesh position={[0.14, 0.05, 0.2]}>
              <boxGeometry args={[0.08, 0.08, 0.05]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.0} flatShading />
            </mesh>
            <mesh position={[-0.12, -0.08, 0.24]} rotation={[0, 0.35, 0]} castShadow>
              <coneGeometry args={[0.05, 0.2, 4]} />
              <meshStandardMaterial color="#eab308" metalness={0.7} flatShading />
            </mesh>
            <mesh position={[0.12, -0.08, 0.24]} rotation={[0, -0.35, 0]} castShadow>
              <coneGeometry args={[0.05, 0.2, 4]} />
              <meshStandardMaterial color="#eab308" metalness={0.7} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 9. Major Boss: Sand Pharaoh (H ~2.78, 21 meshes — grounded robe + sandals, connected arms holding Staff!)
    case 'boss_sand_pharaoh':
      return (
        <group>
          {/* Grounded Dark-Bronze Royal Robe Base (y = 0..1.24) + Gilded Hem + Sandals */}
          <mesh position={[0, 0.62, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.78, 1.24, 6]} />
            <meshStandardMaterial color="#451a03" flatShading />
          </mesh>
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.76, 0.82, 0.18, 6]} />
            <meshStandardMaterial color="#d97706" metalness={0.65} flatShading />
          </mesh>
          <mesh position={[-0.26, 0.08, 0.6]} castShadow>
            <boxGeometry args={[0.24, 0.16, 0.32]} />
            <meshStandardMaterial color="#1e293b" flatShading />
          </mesh>
          <mesh position={[0.26, 0.08, 0.6]} castShadow>
            <boxGeometry args={[0.24, 0.16, 0.32]} />
            <meshStandardMaterial color="#1e293b" flatShading />
          </mesh>

          {/* Gilded Chestplate + Lapis Pauldrons + Glowing Solar Core */}
          <mesh position={[0, 1.56, 0]} castShadow>
            <boxGeometry args={[0.98, 0.88, 0.56]} />
            <meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.25} flatShading />
          </mesh>
          <mesh position={[-0.6, 1.88, 0]} rotation={[0, 0, 0.25]} castShadow>
            <boxGeometry args={[0.36, 0.24, 0.46]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.55} flatShading />
          </mesh>
          <mesh position={[0.6, 1.88, 0]} rotation={[0, 0, -0.25]} castShadow>
            <boxGeometry args={[0.36, 0.24, 0.46]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.55} flatShading />
          </mesh>
          <mesh name="rig_core" position={[0, 1.6, 0.34]}>
            <icosahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.55} flatShading />
          </mesh>

          {/* Connected Left Arm + Golden Bracer */}
          <group name="rig_leftArm" position={[-0.62, 1.78, 0.04]}>
            <mesh position={[-0.08, -0.34, 0.08]} rotation={[0.25, 0, 0.12]} castShadow>
              <boxGeometry args={[0.24, 0.72, 0.24]} />
              <meshStandardMaterial color="#78350f" flatShading />
            </mesh>
            <mesh position={[-0.12, -0.62, 0.18]} castShadow>
              <boxGeometry args={[0.28, 0.22, 0.28]} />
              <meshStandardMaterial color="#facc15" metalness={0.8} flatShading />
            </mesh>
          </group>

          {/* Connected Right Arm + Pharaoh Sun Staff (firmly gripped!) */}
          <group name="rig_rightArm" position={[0.62, 1.78, 0.04]}>
            <mesh position={[0.08, -0.34, 0.12]} rotation={[0.45, 0, -0.1]} castShadow>
              <boxGeometry args={[0.24, 0.72, 0.24]} />
              <meshStandardMaterial color="#78350f" flatShading />
            </mesh>
            <mesh position={[0.12, -0.58, 0.28]} castShadow>
              <boxGeometry args={[0.28, 0.22, 0.28]} />
              <meshStandardMaterial color="#facc15" metalness={0.8} flatShading />
            </mesh>
            {/* Staff Shaft & Radiant Sun Crystal */}
            <mesh position={[0.16, -0.18, 0.34]} castShadow>
              <cylinderGeometry args={[0.065, 0.065, 2.25, 6]} />
              <meshStandardMaterial color="#d97706" metalness={0.7} flatShading />
            </mesh>
            <mesh position={[0.16, 0.98, 0.34]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.4} flatShading />
            </mesh>
          </group>

          {/* Pharaoh Death Mask Head + Nemes Headdress + Glowing Eyes + Chin Beard */}
          <group name="rig_head" position={[0, 2.04, 0.04]}>
            <mesh position={[0, 0.28, -0.04]} castShadow>
              <coneGeometry args={[0.6, 0.82, 4]} />
              <meshStandardMaterial color="#1d4ed8" metalness={0.5} flatShading />
            </mesh>
            <mesh position={[0, 0.24, 0.14]} castShadow>
              <boxGeometry args={[0.44, 0.46, 0.42]} />
              <meshStandardMaterial color="#facc15" metalness={0.8} flatShading />
            </mesh>
            <mesh position={[0, -0.06, 0.32]} castShadow>
              <boxGeometry args={[0.12, 0.24, 0.1]} />
              <meshStandardMaterial color="#1d4ed8" metalness={0.55} flatShading />
            </mesh>
            <mesh position={[-0.11, 0.28, 0.36]}>
              <boxGeometry args={[0.1, 0.07, 0.04]} />
              <meshStandardMaterial color="#fef9c3" emissive="#38bdf8" emissiveIntensity={1.5} flatShading />
            </mesh>
            <mesh position={[0.11, 0.28, 0.36]}>
              <boxGeometry args={[0.1, 0.07, 0.04]} />
              <meshStandardMaterial color="#fef9c3" emissive="#38bdf8" emissiveIntensity={1.5} flatShading />
            </mesh>
          </group>
        </group>
      );

    // 10. Mega Boss: Sun Sphinx (H ~3.88, 25 meshes — 4 grounded lion legs/claws, wings, lion head+jaw, tail, solar crown)
    case 'mega_sun_sphinx':
      return (
        <group>
          {/* 4 Grounded Golden Lion Legs + Dark Obsidian Claws (paw bottom y = 0) */}
          {(
            [
              ['rig_frontLeftLeg', -0.64, 1.04, 0.56, 0.38, 0.82, 0.42, -0.4, -0.91, 0.12, '#eab308', 0.65],
              ['rig_frontRightLeg', 0.64, 1.04, 0.56, 0.38, 0.82, 0.42, -0.4, -0.91, 0.12, '#eab308', 0.65],
              ['rig_backLeftLeg', -0.7, 0.96, -0.68, 0.42, 0.76, 0.54, -0.36, -0.83, 0.1, '#d97706', 0.55],
              ['rig_backRightLeg', 0.7, 0.96, -0.68, 0.42, 0.76, 0.54, -0.36, -0.83, 0.1, '#d97706', 0.55],
            ] as const
          ).map(([name, x, y, z, lw, lh, ld, ly, py, pz, color, met]) => (
            <group key={name} name={name} position={[x, y, z]}>
              <mesh position={[0, ly, 0]} castShadow>
                <boxGeometry args={[lw, lh, ld]} />
                <meshStandardMaterial color={color} metalness={met} flatShading />
              </mesh>
              <mesh position={[0, py, pz]} castShadow>
                <boxGeometry args={[0.44, 0.26, 0.56]} />
                <meshStandardMaterial color="#451a03" flatShading />
              </mesh>
            </group>
          ))}

          {/* Leonine Body + Raised Gilded Chest + Blazing Solar Core */}
          <mesh position={[0, 1.24, -0.14]} castShadow>
            <boxGeometry args={[1.46, 0.96, 1.72]} />
            <meshStandardMaterial color="#d97706" metalness={0.5} flatShading />
          </mesh>
          <mesh position={[0, 1.88, 0.44]} castShadow>
            <boxGeometry args={[1.34, 1.08, 0.98]} />
            <meshStandardMaterial color="#eab308" metalness={0.68} flatShading />
          </mesh>
          <mesh name="rig_core" position={[0, 1.9, 0.98]}>
            <icosahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial color="#fef9c3" emissive="#f97316" emissiveIntensity={1.75} flatShading />
          </mesh>

          {/* Seamlessly Joined Articulated Golden Wings (root hub -> inner wing -> nested outer wing) */}
          <group name="rig_leftWing" position={[-0.6, 2.02, 0.18]}>
            <group rotation={[0.1, 0.18, -0.26]}>
              <mesh position={[0, 0, 0]} castShadow>
                <dodecahedronGeometry args={[0.26, 0]} />
                <meshStandardMaterial color="#eab308" metalness={0.75} flatShading />
              </mesh>
              <mesh position={[-0.78, 0, -0.08]} castShadow>
                <boxGeometry args={[1.66, 0.18, 0.94]} />
                <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.45} metalness={0.75} flatShading />
              </mesh>
              <group position={[-1.52, 0.02, -0.1]} rotation={[0, 0.12, -0.22]}>
                <mesh position={[-0.46, 0, -0.04]} castShadow>
                  <boxGeometry args={[1.05, 0.13, 0.72]} />
                  <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.6} metalness={0.8} flatShading />
                </mesh>
              </group>
            </group>
          </group>

          <group name="rig_rightWing" position={[0.6, 2.02, 0.18]}>
            <group rotation={[0.1, -0.18, 0.26]}>
              <mesh position={[0, 0, 0]} castShadow>
                <dodecahedronGeometry args={[0.26, 0]} />
                <meshStandardMaterial color="#eab308" metalness={0.75} flatShading />
              </mesh>
              <mesh position={[0.78, 0, -0.08]} castShadow>
                <boxGeometry args={[1.66, 0.18, 0.94]} />
                <meshStandardMaterial color="#facc15" emissive="#d97706" emissiveIntensity={0.45} metalness={0.75} flatShading />
              </mesh>
              <group position={[1.52, 0.02, -0.1]} rotation={[0, -0.12, 0.22]}>
                <mesh position={[0.46, 0, -0.04]} castShadow>
                  <boxGeometry args={[1.05, 0.13, 0.72]} />
                  <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.6} metalness={0.8} flatShading />
                </mesh>
              </group>
            </group>
          </group>

          {/* Pharaoh-Lion Head + Lapis Mane + Glowing Eyes + Roaring Jaw + Solar Crown (framed cleanly below HP HUD) */}
          <group name="rig_head" position={[0, 2.36, 0.64]}>
            <mesh position={[0, 0.22, -0.08]} castShadow>
              <coneGeometry args={[0.76, 0.88, 5]} />
              <meshStandardMaterial color="#1d4ed8" metalness={0.5} flatShading />
            </mesh>
            <mesh position={[0, 0.18, 0.1]} castShadow>
              <dodecahedronGeometry args={[0.5, 0]} />
              <meshStandardMaterial color="#fde047" metalness={0.75} flatShading />
            </mesh>
            <mesh position={[0, 0.1, 0.5]} castShadow>
              <boxGeometry args={[0.36, 0.22, 0.34]} />
              <meshStandardMaterial color="#eab308" metalness={0.7} flatShading />
            </mesh>
            <group name="rig_jaw" position={[0, -0.04, 0.36]}>
              <mesh position={[0, -0.06, 0.16]} castShadow>
                <boxGeometry args={[0.3, 0.14, 0.32]} />
                <meshStandardMaterial color="#b45309" flatShading />
              </mesh>
            </group>
            <mesh position={[-0.18, 0.26, 0.48]}>
              <boxGeometry args={[0.13, 0.09, 0.06]} />
              <meshStandardMaterial color="#fef9c3" emissive="#f97316" emissiveIntensity={1.6} flatShading />
            </mesh>
            <mesh position={[0.18, 0.26, 0.48]}>
              <boxGeometry args={[0.13, 0.09, 0.06]} />
              <meshStandardMaterial color="#fef9c3" emissive="#f97316" emissiveIntensity={1.6} flatShading />
            </mesh>
            {/* Mega Boss Solar Crown */}
            <mesh position={[0, 0.84, 0.04]} castShadow>
              <octahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.85} flatShading />
            </mesh>
          </group>

          {/* Articulated Lion Tail + Blazing Tuft */}
          <group name="rig_tail" position={[0, 1.38, -0.96]}>
            <mesh position={[0, 0.22, -0.34]} rotation={[-0.92, 0, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.13, 0.9, 5]} />
              <meshStandardMaterial color="#d97706" metalness={0.5} flatShading />
            </mesh>
            <group name="rig_tailTip" position={[0, 0.5, -0.68]}>
              <mesh position={[0, 0.06, -0.06]} castShadow>
                <dodecahedronGeometry args={[0.24, 0]} />
                <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={0.85} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      );

    default:
      return null;
  }
}
