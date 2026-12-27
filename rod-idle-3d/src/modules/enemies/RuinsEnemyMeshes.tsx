import type { EnemyModelId } from '../../shared/types';
import { Box, Cone, Core, Cyl, Gem, Leg, Part, Rock, SIDES } from './meshPrimitives';

export function RuinsEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 1. Ruins Wraith (Normal Floating, H ~1.45, 11 meshes)
    case 'ruins_wraith':
      return (
        <group>
          <Part at={[0, 0.03, 0]} turn={[-Math.PI / 2, 0, 0]} color="#a855f7" glow={['#7c3aed', 0.85]} opacity={0.55}>
            <ringGeometry args={[0.24, 0.42, 12]} />
          </Part>
          <group name="rig_body" position={[0, 0.86, 0]}>
            <Cone at={[0, -0.08, 0]} turn={[Math.PI, 0, 0]} size={[0.42, 0.92, 6]} color="#312e81" />
            <Core name="rig_core" at={[0, 0.06, 0.16]} r={0.18} color="#67e8f9" glow={['#22d3ee', 1.6]} />
            <group name="rig_head" position={[0, 0.38, 0.06]}>
              <Rock at={[0, 0.08, 0]} r={0.24} color="#1e1b4b" />
              {SIDES.map((s) => (
                <Box key={s} at={[s * 0.09, 0.1, 0.2]} size={[0.08, 0.06, 0.04]} color="#e0f2fe" glow={['#38bdf8', 1.8]} />
              ))}
            </group>
            {SIDES.map((s) => (
              <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.28, 0.16, 0.06]}>
                <Box at={[s * 0.08, -0.14, 0.12]} turn={[0.5, 0, -s * 0.2]} size={[0.1, 0.36, 0.1]} color="#4338ca" />
              </group>
            ))}
          </group>
          <group name="rig_orbitA" position={[0, 0.88, 0]}>
            <Gem at={[-0.52, 0.06, 0.1]} r={0.11} color="#c084fc" glow={['#a855f7', 1.3]} />
            <Gem at={[0.52, -0.06, -0.1]} r={0.11} color="#67e8f9" glow={['#22d3ee', 1.3]} />
          </group>
          <group name="rig_orbitB" position={[0, 1.06, 0]}>
            <Gem at={[0, 0, -0.44]} r={0.09} color="#e9d5ff" glow={['#a855f7', 1.4]} />
          </group>
        </group>
      );

    // 2. Ruins Sentinel (Normal Biped, H ~1.44, 16 meshes)
    case 'ruins_sentinel':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.17, 0.5, 0]} size={[0.16, 0, 0.18]} color="#475569" hoof="#1e1b4b" />
          ))}
          <Box at={[0, 0.8, 0]} size={[0.5, 0.58, 0.34]} color="#312e81" metal={0.5} />
          <Core name="rig_core" at={[0, 0.84, 0.19]} r={0.13} color="#67e8f9" glow={['#22d3ee', 1.5]} />
          <group name="rig_head" position={[0, 1.12, 0]}>
            <Box at={[0, 0.16, 0]} size={[0.34, 0.32, 0.32]} color="#4338ca" metal={0.55} />
            <Box at={[0, 0.18, 0.17]} size={[0.24, 0.07, 0.04]} color="#67e8f9" glow={['#22d3ee', 1.7]} />
            <Cone at={[0, 0.42, 0]} size={[0.1, 0.24, 4]} color="#c084fc" glow={['#a855f7', 1.0]} />
          </group>
          <group name="rig_leftArm" position={[-0.31, 0.94, 0.04]}>
            <Box at={[-0.04, -0.18, 0.06]} size={[0.14, 0.4, 0.14]} color="#475569" />
            <Box at={[-0.1, -0.18, 0.24]} turn={[0, 0.25, 0]} size={[0.09, 0.62, 0.42]} color="#312e81" glow={['#6366f1', 0.45]} />
          </group>
          <group name="rig_rightArm" position={[0.31, 0.94, 0.04]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.5, 0, 0]} size={[0.14, 0.4, 0.14]} color="#475569" />
            <Cone at={[0.06, -0.1, 0.46]} turn={[1.15, 0, 0]} size={[0.08, 1.12, 4]} color="#c084fc" glow={['#a855f7', 1.2]} />
          </group>
          <Box at={[0, 0.56, 0]} size={[0.52, 0.09, 0.36]} color="#1e1b4b" />
          <Box at={[0, 0.86, -0.2]} size={[0.42, 0.48, 0.08]} color="#1e1b4b" />
        </group>
      );

    // 3. Ruins Stalker (Normal Quadruped, H ~1.16, 16 meshes)
    case 'ruins_stalker':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.2, 0.48, 0.32]} size={[0.12, 0, 0.14]} color="#1e1b4b" hoof="#67e8f9" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.2, 0.48, -0.34]} size={[0.12, 0, 0.14]} color="#1e1b4b" hoof="#67e8f9" />
            </group>
          ))}
          <Box at={[0, 0.62, -0.02]} size={[0.44, 0.36, 0.94]} color="#312e81" />
          <Box at={[0, 0.82, 0.04]} size={[0.16, 0.12, 0.62]} color="#a855f7" glow={['#7c3aed', 1.1]} />
          <group name="rig_head" position={[0, 0.72, 0.46]}>
            <Box at={[0, 0.08, 0.14]} size={[0.34, 0.28, 0.38]} color="#1e1b4b" />
            <group name="rig_jaw" position={[0, -0.06, 0.14]}>
              <Box at={[0, -0.03, 0.16]} size={[0.22, 0.08, 0.26]} color="#312e81" />
            </group>
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.1, 0.12, 0.34]} size={[0.07, 0.05, 0.04]} color="#67e8f9" glow={['#22d3ee', 1.8]} />
            ))}
          </group>
          <group name="rig_tail" position={[0, 0.7, -0.48]}>
            <Cone at={[0, 0.14, -0.26]} turn={[-1.1, 0, 0]} size={[0.07, 0.56, 4]} color="#c084fc" glow={['#a855f7', 1.1]} />
          </group>
        </group>
      );

    // 4. Ruins Eye (Normal Floating, H ~1.4, 11 meshes)
    case 'ruins_eye':
      return (
        <group>
          <group name="rig_body" position={[0, 0.92, 0]}>
            <Rock at={[0, 0, 0]} r={0.42} color="#312e81" />
            <group name="rig_head" position={[0, 0, 0.28]}>
              <Rock at={[0, 0, 0.04]} r={0.26} color="#e0f2fe" />
              <Core name="rig_core" at={[0, 0, 0.24]} r={0.13} color="#a855f7" glow={['#c084fc', 1.8]} />
            </group>
            {SIDES.map((s) => (
              <Cone key={s} at={[s * 0.46, 0.16, -0.04]} turn={[0, 0, s * -1.1]} size={[0.1, 0.36, 4]} color="#4338ca" />
            ))}
            <Cone at={[0, 0.48, -0.04]} size={[0.11, 0.34, 4]} color="#67e8f9" glow={['#22d3ee', 1.1]} />
            <Cone at={[0, -0.46, -0.04]} turn={[Math.PI, 0, 0]} size={[0.1, 0.32, 4]} color="#4338ca" />
          </group>
          <group name="rig_orbitA" position={[0, 0.92, 0]}>
            <Gem at={[-0.6, 0, 0.1]} r={0.1} color="#67e8f9" glow={['#22d3ee', 1.4]} />
            <Gem at={[0.6, 0, -0.1]} r={0.1} color="#c084fc" glow={['#a855f7', 1.4]} />
          </group>
          <group name="rig_orbitB" position={[0, 0.92, 0]}>
            <Gem at={[0, 0.56, 0.14]} r={0.09} color="#fde047" glow={['#f59e0b', 1.3]} />
            <Gem at={[0, -0.56, -0.14]} r={0.09} color="#67e8f9" glow={['#22d3ee', 1.3]} />
          </group>
        </group>
      );

    // 5. Ruins Gorgon (Normal Biped, H ~1.44, 14 meshes)
    case 'ruins_gorgon':
      return (
        <group>
          <Cyl at={[0, 0.28, 0]} size={[0.24, 0.44, 0.56, 7]} color="#1e1b4b" />
          <Box at={[0, 0.78, 0]} size={[0.42, 0.52, 0.28]} color="#4338ca" />
          <Core name="rig_core" at={[0, 0.82, 0.16]} r={0.11} color="#c084fc" glow={['#a855f7', 1.5]} />
          <group name="rig_head" position={[0, 1.08, 0.02]}>
            <Box at={[0, 0.14, 0]} size={[0.3, 0.28, 0.28]} color="#c7d2fe" />
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.08, 0.16, 0.15]} size={[0.07, 0.05, 0.04]} color="#67e8f9" glow={['#22d3ee', 1.7]} />
                <Cone at={[s * 0.18, 0.34, -0.02]} turn={[-0.2, 0, s * -0.45]} size={[0.07, 0.28, 4]} color="#a855f7" glow={['#7c3aed', 0.9]} />
              </group>
            ))}
            <Cone at={[0, 0.38, -0.06]} turn={[-0.35, 0, 0]} size={[0.08, 0.26, 4]} color="#67e8f9" glow={['#22d3ee', 1.0]} />
          </group>
          <group name="rig_leftArm" position={[-0.26, 0.94, 0.02]}>
            <Box at={[-0.04, -0.18, 0.04]} size={[0.11, 0.38, 0.11]} color="#818cf8" />
          </group>
          <group name="rig_rightArm" position={[0.26, 0.94, 0.02]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.4, 0, 0]} size={[0.11, 0.38, 0.11]} color="#818cf8" />
            <Cyl at={[0.08, 0.02, 0.24]} size={[0.04, 0.04, 1.12, 5]} color="#312e81" />
            <Gem at={[0.08, 0.62, 0.24]} r={0.14} color="#67e8f9" glow={['#22d3ee', 1.6]} />
          </group>
          <group name="rig_tail" position={[0, 0.14, -0.26]}>
            <Cone at={[0, 0, -0.26]} turn={[-Math.PI / 2, 0, 0]} size={[0.18, 0.56, 5]} color="#312e81" />
          </group>
        </group>
      );

    // 6. Ruins Crystal (Normal Floating, H ~1.55, 11 meshes)
    case 'ruins_crystal':
      return (
        <group>
          <Part at={[0, 0.03, 0]} turn={[-Math.PI / 2, 0, 0]} color="#67e8f9" glow={['#22d3ee', 0.85]} opacity={0.55}>
            <ringGeometry args={[0.28, 0.48, 6]} />
          </Part>
          <group name="rig_body" position={[0, 0.92, 0]}>
            <Gem at={[0, 0, 0]} r={0.48} stretch={[0.85, 1.35, 0.85]} color="#4338ca" glow={['#6366f1', 0.6]} />
            <Core name="rig_core" at={[0, 0.04, 0.26]} r={0.18} color="#67e8f9" glow={['#22d3ee', 1.75]} />
            <group name="rig_head" position={[0, 0.22, 0.24]}>
              {SIDES.map((s) => (
                <Box key={s} at={[s * 0.12, 0, 0.14]} size={[0.08, 0.07, 0.04]} color="#fef08a" glow={['#f59e0b', 1.6]} />
              ))}
            </group>
          </group>
          <group name="rig_orbitA" position={[0, 0.92, 0]}>
            <Cone at={[-0.58, 0.12, 0]} turn={[0, 0, 0.35]} size={[0.12, 0.44, 4]} color="#c084fc" glow={['#a855f7', 1.2]} />
            <Cone at={[0.58, -0.12, 0]} turn={[0, 0, -0.35]} size={[0.12, 0.44, 4]} color="#c084fc" glow={['#a855f7', 1.2]} />
          </group>
          <group name="rig_orbitB" position={[0, 1.0, 0]}>
            <Gem at={[0, 0.44, 0.36]} r={0.11} color="#67e8f9" glow={['#22d3ee', 1.5]} />
            <Gem at={[0, -0.44, -0.36]} r={0.11} color="#67e8f9" glow={['#22d3ee', 1.5]} />
            <Box at={[0, 0, -0.54]} size={[0.24, 0.24, 0.1]} color="#312e81" />
          </group>
        </group>
      );

    // 7. Major Boss: Rune Warden (Biped, H ~2.78, 19 meshes)
    case 'boss_rune_warden':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.38, 0.96, 0]} size={[0.34, 0, 0.36]} color="#312e81" hoof="#0f172a" />
          ))}
          <Box at={[0, 1.56, 0]} size={[1.14, 1.12, 0.64]} color="#4338ca" metal={0.5} />
          <Core name="rig_core" at={[0, 1.6, 0.36]} r={0.26} color="#67e8f9" glow={['#22d3ee', 1.75]} />
          {SIDES.map((s) => (
            <Rock key={s} at={[s * 0.72, 2.04, 0]} r={0.3} color="#312e81" />
          ))}
          <group name="rig_leftArm" position={[-0.7, 1.9, 0.04]}>
            <Box at={[-0.08, -0.4, 0.08]} turn={[0.2, 0, 0.1]} size={[0.26, 0.82, 0.26]} color="#475569" />
            <Gem at={[-0.12, -0.8, 0.18]} r={0.22} color="#c084fc" glow={['#a855f7', 1.4]} />
          </group>
          <group name="rig_rightArm" position={[0.7, 1.9, 0.04]}>
            <Box at={[0.08, -0.4, 0.12]} turn={[0.42, 0, -0.1]} size={[0.26, 0.82, 0.26]} color="#475569" />
            <Cyl at={[0.16, -0.2, 0.42]} turn={[0.22, 0, 0]} size={[0.09, 0.09, 2.25, 6]} color="#1e1b4b" />
            <Gem at={[0.16, 0.96, 0.66]} r={0.28} color="#67e8f9" glow={['#22d3ee', 1.7]} />
          </group>
          <group name="rig_head" position={[0, 2.16, 0.06]}>
            <Box at={[0, 0.24, 0]} size={[0.48, 0.48, 0.46]} color="#312e81" />
            <Box at={[0, 0.28, 0.24]} size={[0.34, 0.09, 0.04]} color="#67e8f9" glow={['#22d3ee', 1.8]} />
            {SIDES.map((s) => (
              <Cone key={s} at={[s * 0.28, 0.56, 0]} turn={[0, 0, s * -0.32]} size={[0.1, 0.44, 4]} color="#c084fc" glow={['#a855f7', 1.2]} />
            ))}
          </group>
          <Box at={[0, 1.56, -0.38]} size={[0.88, 0.96, 0.1]} color="#1e1b4b" />
        </group>
      );

    // 8. Secondary Major Boss: Void Scorpion (Crawler, H ~2.45, 19 meshes, arms = pincers!)
    case 'boss_void_scorpion':
      return (
        <group>
          <group name="rig_crawlLeft" position={[-0.64, 0.42, 0]}>
            {[-0.45, 0, 0.45].map((z) => (
              <Box key={z} at={[-0.28, -0.18, z]} turn={[0, 0, 0.42]} size={[0.66, 0.16, 0.16]} color="#1e1b4b" />
            ))}
          </group>
          <group name="rig_crawlRight" position={[0.64, 0.42, 0]}>
            {[-0.45, 0, 0.45].map((z) => (
              <Box key={z} at={[0.28, -0.18, z]} turn={[0, 0, -0.42]} size={[0.66, 0.16, 0.16]} color="#1e1b4b" />
            ))}
          </group>
          <Rock at={[0, 0.88, 0]} r={0.78} stretch={[1.15, 0.72, 1.45]} color="#312e81" />
          <Core name="rig_core" at={[0, 1.18, 0.62]} r={0.26} color="#c084fc" glow={['#a855f7', 1.7]} />
          <group name="rig_head" position={[0, 0.86, 0.92]}>
            <Box at={[0, 0, 0.12]} size={[0.58, 0.42, 0.44]} color="#1e1b4b" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.16, 0.08, 0.35]} size={[0.12, 0.08, 0.04]} color="#67e8f9" glow={['#22d3ee', 1.8]} />
            ))}
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.68, 0.92, 0.68]}>
              <Box at={[s * 0.16, 0, 0.32]} turn={[0, -s * 0.35, 0]} size={[0.26, 0.24, 0.72]} color="#4338ca" />
              <Rock at={[s * 0.24, 0.02, 0.76]} r={0.28} color="#c084fc" glow={['#a855f7', 1.0]} />
            </group>
          ))}
          <group name="rig_tail" position={[0, 1.16, -0.82]}>
            <Box at={[0, 0.42, -0.22]} turn={[0.42, 0, 0]} size={[0.36, 0.9, 0.36]} color="#312e81" />
            <Box at={[0, 1.02, -0.02]} turn={[-0.4, 0, 0]} size={[0.3, 0.78, 0.3]} color="#4338ca" />
            <group name="rig_tailTip" position={[0, 1.32, 0.28]}>
              <Cone at={[0, -0.06, 0.34]} turn={[1.65, 0, 0]} size={[0.16, 0.68, 5]} color="#67e8f9" glow={['#22d3ee', 1.75]} />
            </group>
          </group>
        </group>
      );

    // 9. Mega Boss: Astral Arbiter (Winged Colossus, Head < 2.8, 22 meshes)
    case 'mega_astral_arbiter':
      return (
        <group>
          <Cyl at={[0, 0.56, 0]} size={[0.56, 0.96, 1.12, 8]} color="#1e1b4b" />
          <Box at={[0, 1.56, 0]} size={[1.28, 1.18, 0.76]} color="#312e81" glow={['#4338ca', 0.3]} />
          <Core name="rig_core" at={[0, 1.62, 0.46]} r={0.34} color="#67e8f9" glow={['#22d3ee', 1.85]} />
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.8, 1.92, 0.06]}>
              <Box at={[s * 0.12, -0.44, 0.1]} turn={[0.25, 0, -s * 0.12]} size={[0.3, 0.9, 0.3]} color="#4338ca" />
              <Gem at={[s * 0.16, -0.88, 0.22]} r={0.26} color="#c084fc" glow={['#a855f7', 1.4]} />
            </group>
          ))}
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.58, 1.98, -0.24]}>
              <group rotation={[0.08, -s * 0.2, s * 0.32]}>
                <Box at={[s * 0.84, 0.04, -0.08]} size={[1.68, 0.12, 0.92]} color="#4338ca" glow={['#7c3aed', 0.65]} />
                <group position={[s * 1.56, 0.06, -0.12]} rotation={[0, -s * 0.16, s * 0.22]}>
                  <Box at={[s * 0.46, 0, -0.06]} size={[1.04, 0.1, 0.68]} color="#67e8f9" glow={['#22d3ee', 1.1]} />
                </group>
              </group>
            </group>
          ))}
          {/* Head cleanly below y = 2.85 */}
          <group name="rig_head" position={[0, 2.24, 0.22]}>
            <Box at={[0, 0.18, 0.06]} size={[0.56, 0.48, 0.54]} color="#1e1b4b" />
            <Box at={[0, 0.22, 0.34]} size={[0.42, 0.1, 0.06]} color="#67e8f9" glow={['#22d3ee', 1.85]} />
            <group name="rig_jaw" position={[0, -0.06, 0.12]}>
              <Box at={[0, -0.04, 0.14]} size={[0.36, 0.12, 0.34]} color="#312e81" />
            </group>
            {SIDES.map((s) => (
              <Cone key={s} at={[s * 0.36, 0.46, 0]} turn={[0, 0, s * -0.45]} size={[0.12, 0.52, 4]} color="#c084fc" glow={['#a855f7', 1.3]} />
            ))}
          </group>
          <group name="rig_orbitA" position={[0, 1.62, 0]}>
            <Gem at={[-1.35, 0.2, 0.3]} r={0.18} color="#67e8f9" glow={['#22d3ee', 1.6]} />
            <Gem at={[1.35, -0.2, -0.3]} r={0.18} color="#c084fc" glow={['#a855f7', 1.6]} />
          </group>
          <group name="rig_orbitB" position={[0, 2.0, 0]}>
            <Gem at={[0, 0.2, -1.15]} r={0.16} color="#fde047" glow={['#f59e0b', 1.5]} />
            <Gem at={[0, -0.2, 1.15]} r={0.16} color="#67e8f9" glow={['#22d3ee', 1.5]} />
          </group>
          <Box at={[0, 0.92, 0.42]} size={[0.92, 0.3, 0.18]} color="#c084fc" glow={['#a855f7', 0.85]} />
        </group>
      );

    default:
      return null;
  }
}
