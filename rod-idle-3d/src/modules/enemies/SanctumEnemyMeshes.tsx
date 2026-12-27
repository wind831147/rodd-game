import type { EnemyModelId } from '../../shared/types';
import { Box, Cone, Core, Cyl, Gem, Leg, Part, Rock, SIDES } from './meshPrimitives';

export function SanctumEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 1. Sanctum Seraph (Normal Floating, H ~1.52, 14 meshes)
    case 'sanctum_seraph':
      return (
        <group name="rig_body" position={[0, 0.84, 0]}>
          <Cyl at={[0, -0.06, 0]} size={[0.24, 0.36, 0.68, 7]} color="#f8fafc" />
          <Core name="rig_core" at={[0, 0.08, 0.22]} r={0.14} color="#7dd3fc" glow={['#38bdf8', 1.6]} />
          <group name="rig_head" position={[0, 0.38, 0.04]}>
            <Rock at={[0, 0.08, 0]} r={0.2} color="#1e3a8a" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.07, 0.1, 0.18]} size={[0.06, 0.05, 0.04]} color="#fef08a" glow={['#f59e0b', 1.8]} />
            ))}
            <Part at={[0, 0.34, 0]} turn={[Math.PI / 2, 0, 0]} color="#fef08a" glow={['#f59e0b', 1.5]}>
              <torusGeometry args={[0.2, 0.035, 6, 12]} />
            </Part>
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.2, 0.2, -0.06]}>
              <Box at={[s * 0.38, 0.08, -0.04]} turn={[0.08, 0, s * 0.28]} size={[0.72, 0.06, 0.34]} color="#f8fafc" />
              <Box at={[s * 0.66, 0.18, -0.06]} turn={[0.08, 0, s * 0.1]} size={[0.42, 0.05, 0.24]} color="#fbbf24" glow={['#f59e0b', 0.85]} />
            </group>
          ))}
          <group name="rig_leftArm" position={[-0.24, 0.18, 0.06]}>
            <Box at={[-0.04, -0.14, 0.08]} size={[0.1, 0.32, 0.1]} color="#fbbf24" metal={0.65} />
          </group>
          <group name="rig_rightArm" position={[0.24, 0.18, 0.06]}>
            <Box at={[0.04, -0.14, 0.08]} size={[0.1, 0.32, 0.1]} color="#fbbf24" metal={0.65} />
            <Cone at={[0.06, -0.06, 0.42]} turn={[1.2, 0, 0]} size={[0.07, 0.86, 4]} color="#fef08a" glow={['#f59e0b', 1.4]} />
          </group>
        </group>
      );

    // 2. Sanctum Paladin (Normal Biped, H ~1.46, 16 meshes)
    case 'sanctum_paladin':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.16, 0.5, 0]} size={[0.16, 0, 0.18]} color="#1e3a8a" hoof="#0f172a" />
          ))}
          <Box at={[0, 0.8, 0]} size={[0.5, 0.56, 0.34]} color="#f8fafc" metal={0.45} />
          <Box at={[0, 0.82, 0.18]} size={[0.24, 0.24, 0.06]} color="#fbbf24" glow={['#f59e0b', 0.9]} />
          <group name="rig_head" position={[0, 1.1, 0]}>
            <Box at={[0, 0.17, 0]} size={[0.34, 0.34, 0.34]} color="#fbbf24" metal={0.7} />
            <Box at={[0, 0.18, 0.18]} size={[0.24, 0.08, 0.04]} color="#38bdf8" glow={['#0ea5e9', 1.7]} />
            <Cone at={[0, 0.44, -0.04]} turn={[-0.25, 0, 0]} size={[0.09, 0.28, 4]} color="#f8fafc" />
          </group>
          <group name="rig_leftArm" position={[-0.31, 0.94, 0.04]}>
            <Box at={[-0.04, -0.18, 0.06]} size={[0.14, 0.4, 0.14]} color="#1e3a8a" />
            <Box at={[-0.1, -0.18, 0.24]} turn={[0, 0.26, 0]} size={[0.1, 0.64, 0.44]} color="#fbbf24" metal={0.65} />
          </group>
          <group name="rig_rightArm" position={[0.31, 0.94, 0.04]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.52, 0, 0]} size={[0.14, 0.4, 0.14]} color="#1e3a8a" />
            <Cone at={[0.06, -0.1, 0.48]} turn={[1.15, 0, 0]} size={[0.08, 1.18, 4]} color="#7dd3fc" glow={['#38bdf8', 1.3]} />
          </group>
          <Box at={[0, 0.56, 0]} size={[0.54, 0.09, 0.36]} color="#1e3a8a" />
          <Box at={[0, 0.86, -0.2]} size={[0.44, 0.62, 0.06]} color="#0284c7" />
        </group>
      );

    // 3. Sanctum Pegasus (Normal Quadruped, H ~1.36, 17 meshes)
    case 'sanctum_pegasus':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.2, 0.54, 0.32]} size={[0.13, 0, 0.14]} color="#e2e8f0" hoof="#1e3a8a" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.2, 0.52, -0.34]} size={[0.13, 0, 0.15]} color="#e2e8f0" hoof="#1e3a8a" />
            </group>
          ))}
          <Box at={[0, 0.72, -0.02]} size={[0.46, 0.42, 0.92]} color="#f8fafc" />
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.24, 0.88, 0.04]}>
              <Box at={[s * 0.34, 0.1, -0.04]} turn={[0.08, 0, s * 0.32]} size={[0.66, 0.06, 0.36]} color="#fef08a" glow={['#f59e0b', 0.7]} />
            </group>
          ))}
          <group name="rig_head" position={[0, 0.94, 0.44]}>
            <Box at={[0, 0.12, 0.14]} size={[0.3, 0.3, 0.4]} color="#f8fafc" />
            <Cone at={[0, 0.32, 0.36]} turn={[0.75, 0, 0]} size={[0.06, 0.34, 4]} color="#fbbf24" glow={['#f59e0b', 1.3]} />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.1, 0.16, 0.34]} size={[0.06, 0.06, 0.04]} color="#38bdf8" glow={['#0ea5e9', 1.7]} />
            ))}
          </group>
          <group name="rig_tail" position={[0, 0.76, -0.48]}>
            <Cone at={[0, -0.14, -0.2]} turn={[Math.PI - 0.55, 0, 0]} size={[0.09, 0.48, 5]} color="#fbbf24" />
          </group>
        </group>
      );

    // 4. Sanctum Wheel (Normal Floating, H ~1.48, 10 meshes)
    case 'sanctum_wheel':
      return (
        <group>
          <group name="rig_body" position={[0, 0.92, 0]}>
            <Core name="rig_core" at={[0, 0, 0]} r={0.28} color="#7dd3fc" glow={['#38bdf8', 1.75]} />
            <group name="rig_head" position={[0, 0, 0.24]}>
              <Box at={[0, 0, 0.06]} size={[0.22, 0.12, 0.06]} color="#1e3a8a" />
              <Box at={[0, 0, 0.1]} size={[0.12, 0.07, 0.04]} color="#fef08a" glow={['#f59e0b', 1.8]} />
            </group>
          </group>
          <group name="rig_orbitA" position={[0, 0.92, 0]}>
            <Part at={[0, 0, 0]} color="#fbbf24" glow={['#f59e0b', 0.95]} metal={0.7}>
              <torusGeometry args={[0.56, 0.07, 6, 12]} />
            </Part>
            {SIDES.map((s) => (
              <Cone key={s} at={[s * 0.66, 0, 0]} turn={[0, 0, s * -Math.PI / 2]} size={[0.09, 0.26, 4]} color="#fef08a" glow={['#f59e0b', 1.2]} />
            ))}
          </group>
          <group name="rig_orbitB" position={[0, 0.92, 0]}>
            <Part at={[0, 0, 0]} turn={[Math.PI / 2, 0, 0]} color="#7dd3fc" glow={['#38bdf8', 1.0]}>
              <torusGeometry args={[0.46, 0.055, 6, 12]} />
            </Part>
            <Gem at={[0, 0.56, 0]} r={0.1} color="#fef08a" glow={['#f59e0b', 1.5]} />
            <Gem at={[0, -0.56, 0]} r={0.1} color="#fef08a" glow={['#f59e0b', 1.5]} />
          </group>
          <Part at={[0, 0.03, 0]} turn={[-Math.PI / 2, 0, 0]} color="#fbbf24" glow={['#f59e0b', 0.8]} opacity={0.5}>
            <ringGeometry args={[0.26, 0.44, 12]} />
          </Part>
        </group>
      );

    // 5. Sanctum Griffin (Normal Quadruped, H ~1.36, 17 meshes)
    case 'sanctum_griffin':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.24, 0.5, 0.34]} size={[0.16, 0, 0.18]} color="#f59e0b" hoof="#1e3a8a" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.24, 0.48, -0.34]} size={[0.16, 0, 0.18]} color="#d97706" hoof="#1e3a8a" />
            </group>
          ))}
          <Box at={[0, 0.72, -0.02]} size={[0.56, 0.46, 0.96]} color="#f59e0b" />
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.28, 0.92, 0.06]}>
              <Box at={[s * 0.38, 0.12, -0.04]} turn={[0.1, 0, s * 0.3]} size={[0.74, 0.07, 0.42]} color="#f8fafc" />
            </group>
          ))}
          <group name="rig_head" position={[0, 0.96, 0.48]}>
            <Box at={[0, 0.1, 0.12]} size={[0.38, 0.34, 0.38]} color="#f8fafc" />
            <Cone at={[0, 0.04, 0.4]} turn={[Math.PI / 2 + 0.15, 0, 0]} size={[0.11, 0.3, 4]} color="#fbbf24" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.12, 0.16, 0.32]} size={[0.07, 0.06, 0.04]} color="#38bdf8" glow={['#0ea5e9', 1.7]} />
            ))}
          </group>
          <group name="rig_tail" position={[0, 0.76, -0.5]}>
            <Cone at={[0, 0.08, -0.22]} turn={[-1.1, 0, 0]} size={[0.1, 0.5, 5]} color="#b45309" />
          </group>
        </group>
      );

    // 6. Sanctum Mage (Normal Biped, H ~1.44, 14 meshes)
    case 'sanctum_mage':
      return (
        <group>
          <Cyl at={[0, 0.28, 0]} size={[0.24, 0.42, 0.56, 7]} color="#1e3a8a" />
          <Box at={[0, 0.78, 0]} size={[0.44, 0.52, 0.3]} color="#f8fafc" />
          <Core name="rig_core" at={[0, 0.82, 0.17]} r={0.11} color="#38bdf8" glow={['#0ea5e9', 1.6]} />
          <group name="rig_head" position={[0, 1.08, 0.02]}>
            <Box at={[0, 0.14, 0]} size={[0.3, 0.28, 0.28]} color="#1e293b" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.08, 0.16, 0.15]} size={[0.07, 0.05, 0.04]} color="#fef08a" glow={['#f59e0b', 1.8]} />
            ))}
            <Cone at={[0, 0.38, 0]} size={[0.26, 0.36, 5]} color="#fbbf24" metal={0.65} />
          </group>
          <group name="rig_leftArm" position={[-0.27, 0.94, 0.02]}>
            <Box at={[-0.04, -0.18, 0.04]} size={[0.12, 0.38, 0.12]} color="#0284c7" />
          </group>
          <group name="rig_rightArm" position={[0.27, 0.94, 0.02]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.42, 0, 0]} size={[0.12, 0.38, 0.12]} color="#0284c7" />
            <Cyl at={[0.08, 0.02, 0.24]} size={[0.04, 0.04, 1.15, 5]} color="#fbbf24" metal={0.7} />
            <Gem at={[0.08, 0.64, 0.24]} r={0.15} color="#7dd3fc" glow={['#38bdf8', 1.7]} />
          </group>
          <Box at={[0, 0.56, 0]} size={[0.48, 0.1, 0.34]} color="#fbbf24" metal={0.65} />
          <Box at={[0, 0.86, -0.18]} size={[0.4, 0.56, 0.06]} color="#0284c7" />
        </group>
      );

    // 7. Major Boss: Sky Templar (Biped, H ~2.78, 19 meshes)
    case 'boss_sky_templar':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.38, 0.96, 0]} size={[0.34, 0, 0.38]} color="#1e3a8a" hoof="#0f172a" />
          ))}
          <Box at={[0, 1.56, 0]} size={[1.16, 1.12, 0.66]} color="#f8fafc" metal={0.45} />
          <Core name="rig_core" at={[0, 1.6, 0.38]} r={0.26} color="#7dd3fc" glow={['#38bdf8', 1.75]} />
          {SIDES.map((s) => (
            <Rock key={s} at={[s * 0.74, 2.04, 0]} r={0.32} color="#fbbf24" metal={0.7} />
          ))}
          <group name="rig_leftArm" position={[-0.72, 1.9, 0.04]}>
            <Box at={[-0.08, -0.4, 0.08]} turn={[0.2, 0, 0.1]} size={[0.28, 0.82, 0.28]} color="#1e3a8a" />
            <Box at={[-0.18, -0.48, 0.34]} turn={[0, 0.28, 0]} size={[0.16, 1.15, 0.78]} color="#fbbf24" metal={0.7} />
          </group>
          <group name="rig_rightArm" position={[0.72, 1.9, 0.04]}>
            <Box at={[0.08, -0.4, 0.12]} turn={[0.44, 0, -0.1]} size={[0.28, 0.82, 0.28]} color="#1e3a8a" />
            <Box at={[0.18, -0.1, 0.54]} turn={[0.32, 0, -0.08]} size={[0.18, 2.1, 0.28]} color="#fef08a" glow={['#f59e0b', 1.25]} />
          </group>
          <group name="rig_head" position={[0, 2.16, 0.06]}>
            <Box at={[0, 0.24, 0]} size={[0.5, 0.48, 0.48]} color="#fbbf24" metal={0.7} />
            <Box at={[0, 0.28, 0.25]} size={[0.34, 0.09, 0.04]} color="#38bdf8" glow={['#0ea5e9', 1.8]} />
            <Part at={[0, 0.62, 0]} turn={[Math.PI / 2, 0, 0]} color="#fef08a" glow={['#f59e0b', 1.5]}>
              <torusGeometry args={[0.32, 0.05, 6, 12]} />
            </Part>
          </group>
          <Box at={[0, 1.54, -0.38]} size={[0.92, 1.08, 0.08]} color="#0284c7" />
          <Box at={[0, 1.08, 0]} size={[1.2, 0.18, 0.7]} color="#fbbf24" metal={0.65} />
        </group>
      );

    // 8. Secondary Major Boss: Celestial Titan (Biped, H ~2.8, 18 meshes)
    case 'boss_celestial_titan':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.44, 0.96, 0]} size={[0.4, 0, 0.42]} color="#334155" hoof="#0f172a" />
          ))}
          <Box at={[0, 1.58, 0]} size={[1.28, 1.18, 0.74]} color="#e2e8f0" metal={0.5} />
          <Box at={[0, 1.12, 0]} size={[1.32, 0.18, 0.78]} color="#fbbf24" metal={0.7} />
          <Core name="rig_core" at={[0, 1.62, 0.42]} r={0.28} color="#fef08a" glow={['#f59e0b', 1.75]} />
          {SIDES.map((s) => (
            <Rock key={s} at={[s * 0.8, 2.06, 0]} r={0.34} color="#38bdf8" glow={['#0ea5e9', 0.6]} />
          ))}
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.78, 1.9, 0.04]}>
              <Box at={[s * 0.1, -0.42, 0.08]} turn={[0.18, 0, -s * 0.1]} size={[0.32, 0.88, 0.32]} color="#cbd5e1" />
              <Rock at={[s * 0.14, -0.86, 0.16]} r={0.26} color="#fbbf24" metal={0.7} />
            </group>
          ))}
          <group name="rig_head" position={[0, 2.2, 0.08]}>
            <Box at={[0, 0.24, 0]} size={[0.52, 0.48, 0.5]} color="#f8fafc" />
            <Box at={[0, 0.28, 0.26]} size={[0.36, 0.1, 0.04]} color="#38bdf8" glow={['#0ea5e9', 1.85]} />
            {SIDES.map((s) => (
              <Cone key={s} at={[s * 0.32, 0.52, 0]} turn={[0, 0, s * -0.4]} size={[0.1, 0.44, 4]} color="#fbbf24" glow={['#f59e0b', 1.1]} />
            ))}
          </group>
        </group>
      );

    // 9. Mega Boss: Genesis Dragon (Winged Colossus, Head < 2.8, 23 meshes)
    case 'mega_genesis_dragon':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.64, 0.96, 0.5]} size={[0.36, 0, 0.42]} color="#f8fafc" hoof="#1e3a8a" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.68, 0.92, -0.62]} size={[0.4, 0, 0.5]} color="#e2e8f0" hoof="#1e3a8a" />
            </group>
          ))}
          <Cyl at={[0, 1.32, -0.06]} turn={[0.98, 0, 0]} size={[0.68, 0.88, 1.98, 6]} color="#f8fafc" glow={['#f59e0b', 0.22]} />
          <Box at={[0, 1.48, 0.58]} turn={[0.35, 0, 0]} size={[0.94, 0.82, 0.78]} color="#fbbf24" metal={0.65} />
          <Core name="rig_core" at={[0, 1.54, 0.98]} r={0.34} color="#7dd3fc" glow={['#38bdf8', 1.85]} />
          <Cyl at={[0, 2.04, 0.78]} turn={[0.65, 0, 0]} size={[0.32, 0.46, 0.96, 6]} color="#f8fafc" />
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.58, 1.72, 0.14]}>
              <group rotation={[0.12, -s * 0.22, s * 0.3]}>
                <Box at={[s * 0.84, 0, -0.1]} size={[1.76, 0.15, 1.04]} color="#fbbf24" glow={['#f59e0b', 0.65]} />
                <group position={[s * 1.62, 0.02, -0.14]} rotation={[0, -s * 0.18, s * 0.26]}>
                  <Box at={[s * 0.5, 0, -0.06]} size={[1.1, 0.12, 0.78]} color="#fef08a" glow={['#38bdf8', 0.9]} />
                </group>
              </group>
            </group>
          ))}
          {/* Head cleanly below y = 2.85 */}
          <group name="rig_head" position={[0, 2.34, 1.08]}>
            <Box at={[0, 0.12, 0.16]} size={[0.64, 0.4, 0.88]} color="#f8fafc" />
            <group name="rig_jaw" position={[0, -0.06, 0.08]}>
              <Box at={[0, -0.07, 0.28]} size={[0.5, 0.16, 0.74]} color="#fbbf24" />
            </group>
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.26, 0.2, 0.59]} size={[0.18, 0.11, 0.1]} color="#7dd3fc" glow={['#38bdf8', 1.85]} />
                <Cone at={[s * 0.34, 0.5, -0.08]} turn={[-0.45, 0, s * -0.34]} size={[0.13, 0.64, 4]} color="#fbbf24" glow={['#f59e0b', 1.2]} />
              </group>
            ))}
          </group>
          <group name="rig_tail" position={[0, 0.96, -0.92]}>
            <Cyl at={[0, -0.08, -0.48]} turn={[-1.4, 0, 0]} size={[0.22, 0.38, 1.05, 5]} color="#f8fafc" />
            <group name="rig_tailTip" position={[0, -0.18, -0.96]}>
              <Cone at={[0, 0.08, -0.44]} turn={[-1.38, 0, 0]} size={[0.22, 0.94, 5]} color="#fbbf24" glow={['#f59e0b', 1.2]} />
            </group>
          </group>
        </group>
      );

    default:
      return null;
  }
}
