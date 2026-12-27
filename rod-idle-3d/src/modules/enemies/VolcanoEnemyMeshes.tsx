import type { EnemyModelId } from '../../shared/types';
import { Box, Cone, Core, Cyl, Gem, Leg, Rock, SIDES } from './meshPrimitives';

export function VolcanoEnemyMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // 1. Volcano Slime (Normal, H ~1.1, 10 meshes)
    case 'volcano_slime':
      return (
        <group name="rig_body">
          <Cyl at={[0, 0.08, 0]} size={[0.56, 0.62, 0.16, 8]} color="#27272a" />
          <Rock at={[0, 0.44, 0]} r={0.52} stretch={[1.1, 0.85, 1.05]} color="#ea580c" glow={['#f97316', 0.45]} opacity={0.92} />
          <Core name="rig_core" at={[0, 0.46, 0]} r={0.22} color="#fef08a" glow={['#f59e0b', 1.6]} />
          <Cone at={[0, 0.94, -0.04]} size={[0.2, 0.34, 5]} color="#f97316" glow={['#ea580c', 0.8]} />
          <group name="rig_head" position={[0, 0.5, 0.38]}>
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.16, 0.06, 0.06]} size={[0.1, 0.11, 0.06]} color="#fef9c3" glow={['#fde047', 1.6]} />
                <Cone at={[s * 0.24, 0.26, -0.14]} turn={[0, 0, s * -0.4]} size={[0.07, 0.22, 4]} color="#18181b" />
              </group>
            ))}
            <Box at={[0, -0.12, 0.07]} size={[0.2, 0.07, 0.05]} color="#450a0a" />
          </group>
          <Rock at={[0.38, 0.2, -0.24]} r={0.14} color="#27272a" />
        </group>
      );

    // 2. Volcano Goblin (Normal, H ~1.38, 15 meshes)
    case 'volcano_goblin':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.15, 0.44, 0]} size={[0.14, 0, 0.16]} color="#3f3f46" hoof="#18181b" />
          ))}
          <Box at={[0, 0.72, 0]} size={[0.44, 0.5, 0.28]} color="#27272a" />
          <Box at={[0, 0.72, 0.15]} size={[0.28, 0.22, 0.06]} color="#f97316" glow={['#ea580c', 0.9]} />
          <group name="rig_head" position={[0, 1.0, 0.02]}>
            <Box at={[0, 0.14, 0]} size={[0.34, 0.3, 0.32]} color="#9a3412" />
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.09, 0.16, 0.17]} size={[0.08, 0.06, 0.04]} color="#fef08a" glow={['#f59e0b', 1.6]} />
                <Cone at={[s * 0.24, 0.24, 0]} turn={[0, 0, s * -0.8]} size={[0.06, 0.22, 4]} color="#7c2d12" />
              </group>
            ))}
          </group>
          <group name="rig_leftArm" position={[-0.28, 0.88, 0.02]}>
            <Box at={[-0.04, -0.18, 0.04]} size={[0.13, 0.38, 0.13]} color="#9a3412" />
          </group>
          <group name="rig_rightArm" position={[0.28, 0.88, 0.02]}>
            <Box at={[0.04, -0.18, 0.06]} turn={[0.35, 0, 0]} size={[0.13, 0.38, 0.13]} color="#9a3412" />
            <Cyl at={[0.06, -0.02, 0.38]} turn={[1.15, 0, 0]} size={[0.09, 0.05, 0.72, 6]} color="#27272a" />
            <Rock at={[0.08, 0.14, 0.66]} r={0.14} color="#fb923c" glow={['#ea580c', 1.3]} />
          </group>
        </group>
      );

    // 3. Volcano Hound (Normal Quadruped, H ~1.18, 16 meshes)
    case 'volcano_hound':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.2, 0.5, 0.32]} size={[0.13, 0, 0.14]} color="#27272a" hoof="#f97316" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.2, 0.48, -0.34]} size={[0.13, 0, 0.15]} color="#27272a" hoof="#f97316" />
            </group>
          ))}
          <Box at={[0, 0.64, -0.02]} size={[0.48, 0.4, 0.92]} color="#18181b" />
          <Cone at={[0, 0.94, 0.12]} turn={[-0.35, 0, 0]} size={[0.12, 0.34, 5]} color="#f97316" glow={['#ea580c', 1.1]} />
          <group name="rig_head" position={[0, 0.76, 0.46]}>
            <Box at={[0, 0.08, 0.14]} size={[0.36, 0.3, 0.38]} color="#27272a" />
            <group name="rig_jaw" position={[0, -0.06, 0.12]}>
              <Box at={[0, -0.03, 0.16]} size={[0.24, 0.09, 0.28]} color="#450a0a" />
            </group>
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.1, 0.12, 0.34]} size={[0.07, 0.06, 0.04]} color="#fef08a" glow={['#f59e0b', 1.6]} />
            ))}
          </group>
          <group name="rig_tail" position={[0, 0.74, -0.48]}>
            <Cone at={[0, 0.12, -0.22]} turn={[-1.05, 0, 0]} size={[0.09, 0.46, 5]} color="#f97316" glow={['#ef4444', 1.2]} />
          </group>
        </group>
      );

    // 4. Volcano Gargoyle (Normal Floating, H ~1.55, 14 meshes)
    case 'volcano_gargoyle':
      return (
        <group name="rig_body" position={[0, 0.78, 0]}>
          <Box at={[0, 0.02, 0]} size={[0.42, 0.54, 0.32]} color="#3f3f46" />
          <Core name="rig_core" at={[0, 0.06, 0.18]} r={0.14} color="#fb923c" glow={['#f97316', 1.5]} />
          <group name="rig_head" position={[0, 0.36, 0.08]}>
            <Box at={[0, 0.1, 0]} size={[0.32, 0.28, 0.3]} color="#27272a" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.14, 0.3, -0.04]} turn={[-0.25, 0, s * -0.32]} size={[0.06, 0.24, 4]} color="#18181b" />
                <Box at={[s * 0.08, 0.12, 0.16]} size={[0.07, 0.05, 0.04]} color="#fef08a" glow={['#ef4444', 1.6]} />
              </group>
            ))}
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.22, 0.18, -0.08]}>
              <Box at={[s * 0.38, 0.1, -0.04]} turn={[0.1, 0, s * 0.3]} size={[0.72, 0.08, 0.44]} color="#27272a" />
              <Box at={[s * 0.68, 0.2, -0.08]} turn={[0.1, 0, s * 0.12]} size={[0.46, 0.06, 0.3]} color="#f97316" glow={['#ea580c', 0.7]} />
            </group>
          ))}
          <group name="rig_tail" position={[0, -0.26, -0.14]}>
            <Cone at={[0, -0.16, -0.18]} turn={[Math.PI - 0.5, 0, 0]} size={[0.08, 0.42, 4]} color="#27272a" />
          </group>
          <Box at={[-0.14, -0.34, 0.06]} size={[0.12, 0.24, 0.16]} color="#18181b" />
          <Box at={[0.14, -0.34, 0.06]} size={[0.12, 0.24, 0.16]} color="#18181b" />
        </group>
      );

    // 5. Volcano Tortoise (Normal Quadruped, H ~1.28, 16 meshes)
    case 'volcano_tortoise':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.34, 0.36, 0.34]} size={[0.2, 0, 0.22]} color="#27272a" hoof="#f97316" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.34, 0.36, -0.34]} size={[0.2, 0, 0.22]} color="#27272a" hoof="#f97316" />
            </group>
          ))}
          <Rock at={[0, 0.62, 0]} r={0.58} stretch={[1.1, 0.78, 1.25]} color="#1c1917" />
          <Cone at={[0, 1.08, -0.02]} size={[0.26, 0.42, 6]} color="#ea580c" glow={['#f97316', 1.25]} />
          <Cone at={[-0.36, 0.92, -0.14]} turn={[0, 0, 0.45]} size={[0.14, 0.3, 5]} color="#52525b" />
          <Cone at={[0.36, 0.92, -0.14]} turn={[0, 0, -0.45]} size={[0.14, 0.3, 5]} color="#52525b" />
          <group name="rig_head" position={[0, 0.48, 0.62]}>
            <Box at={[0, 0, 0.16]} size={[0.36, 0.28, 0.36]} color="#44403c" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.1, 0.06, 0.35]} size={[0.07, 0.06, 0.04]} color="#fef08a" glow={['#f59e0b', 1.5]} />
            ))}
          </group>
          <Box at={[0, 0.34, 0]} size={[0.68, 0.16, 0.86]} color="#7c2d12" />
        </group>
      );

    // 6. Volcano Shroom (Normal Slime-archetype, H ~1.45, 11 meshes)
    case 'volcano_shroom':
      return (
        <group name="rig_body">
          {SIDES.map((s) => (
            <Box key={s} at={[s * 0.16, 0.07, 0.04]} size={[0.2, 0.14, 0.28]} color="#18181b" />
          ))}
          <Cyl at={[0, 0.4, 0]} size={[0.26, 0.34, 0.62, 7]} color="#44403c" />
          {SIDES.map((s) => (
            <Box key={s} at={[s * 0.11, 0.46, 0.28]} size={[0.08, 0.1, 0.05]} color="#fef08a" glow={['#f97316', 1.6]} />
          ))}
          <group name="rig_head" position={[0, 0.72, 0]}>
            <Cyl at={[0, 0.02, 0]} size={[0.58, 0.38, 0.14, 8]} color="#f97316" glow={['#ea580c', 0.85]} />
            <Cone at={[0, 0.36, 0]} size={[0.66, 0.68, 8]} color="#27272a" />
            <Rock at={[0.28, 0.34, 0.26]} r={0.13} color="#fb923c" glow={['#f97316', 1.4]} />
            <Rock at={[-0.3, 0.3, 0.22]} r={0.12} color="#fde047" glow={['#f59e0b', 1.4]} />
            <Rock at={[0.04, 0.56, -0.12]} r={0.14} color="#f97316" glow={['#ea580c', 1.3]} />
            <Core name="rig_core" at={[0, 0.74, 0]} r={0.12} color="#fef08a" glow={['#f97316', 1.6]} />
          </group>
        </group>
      );

    // 7. Major Boss: Obsidian Colossus (H ~2.75, 18 meshes)
    case 'boss_obsidian_colossus':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.42, 0.96, 0]} size={[0.38, 0, 0.42]} color="#27272a" hoof="#f97316" />
          ))}
          <Box at={[0, 1.56, 0]} size={[1.24, 1.16, 0.72]} color="#18181b" />
          <Box at={[0, 1.12, 0]} size={[1.28, 0.18, 0.76]} color="#ea580c" glow={['#f97316', 0.85]} />
          <Core name="rig_core" at={[0, 1.6, 0.42]} r={0.28} color="#fef08a" glow={['#f97316', 1.75]} />
          {SIDES.map((s) => (
            <Rock key={s} at={[s * 0.78, 2.04, 0]} r={0.34} color="#27272a" />
          ))}
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.76, 1.9, 0.04]}>
              <Box at={[s * 0.1, -0.42, 0.08]} turn={[0.18, 0, -s * 0.1]} size={[0.32, 0.88, 0.32]} color="#27272a" />
              <Rock at={[s * 0.14, -0.86, 0.16]} r={0.26} color="#ea580c" glow={['#f97316', 1.1]} />
            </group>
          ))}
          <group name="rig_head" position={[0, 2.18, 0.08]}>
            <Box at={[0, 0.24, 0]} size={[0.52, 0.48, 0.5]} color="#27272a" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.28, 0.54, 0]} turn={[0, 0, s * -0.35]} size={[0.1, 0.42, 4]} color="#f97316" glow={['#ea580c', 1.0]} />
                <Box at={[s * 0.13, 0.28, 0.26]} size={[0.11, 0.08, 0.04]} color="#fef08a" glow={['#fde047', 1.7]} />
              </group>
            ))}
          </group>
        </group>
      );

    // 8. Secondary Major Boss: Inferno Bull (Quadruped, H ~2.65, 19 meshes)
    case 'boss_inferno_bull':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.5, 1.0, 0.5]} size={[0.4, 0, 0.42]} color="#27272a" hoof="#f97316" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.44, 0.96, -0.76]} size={[0.36, 0, 0.4]} color="#27272a" hoof="#f97316" />
            </group>
          ))}
          <Box at={[0, 1.36, -0.22]} size={[1.08, 0.86, 1.6]} color="#1c1917" />
          <Rock at={[0, 1.8, 0.24]} r={0.82} stretch={[1.08, 0.98, 0.96]} color="#450a0a" />
          <Core name="rig_core" at={[0, 1.98, 0.96]} r={0.25} color="#fef08a" glow={['#f97316', 1.65]} />
          <group name="rig_head" position={[0, 1.4, 0.96]}>
            <Box at={[0, 0, 0.2]} size={[0.64, 0.6, 0.54]} color="#27272a" />
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.18, 0.08, 0.48]} size={[0.14, 0.09, 0.04]} color="#fef08a" glow={['#f59e0b', 1.7]} />
                <Box at={[s * 0.54, 0.24, 0.14]} turn={[0, 0, s * 0.24]} size={[0.56, 0.22, 0.22]} color="#ea580c" glow={['#f97316', 0.95]} />
                <Cone at={[s * 0.92, 0.56, 0.18]} turn={[0.15, 0, s * 0.18]} size={[0.14, 0.58, 5]} color="#fef08a" glow={['#f59e0b', 1.1]} />
              </group>
            ))}
          </group>
          <group name="rig_tail" position={[0, 1.5, -1.0]}>
            <Cone at={[0, -0.28, -0.14]} turn={[Math.PI - 0.28, 0, 0]} size={[0.14, 0.72, 5]} color="#f97316" glow={['#ea580c', 1.2]} />
          </group>
        </group>
      );

    // 9. Mega Boss: Balrog Overlord (Winged Colossus, Head < 2.8, 22 meshes)
    case 'mega_balrog_overlord':
      return (
        <group>
          {SIDES.map((s) => (
            <Leg key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} at={[s * 0.5, 1.0, 0.06]} size={[0.42, 0, 0.46]} color="#18181b" hoof="#f97316" />
          ))}
          <Box at={[0, 1.62, 0]} size={[1.38, 1.26, 0.84]} color="#27272a" glow={['#7c2d12', 0.25]} />
          <Box at={[0, 1.58, 0.46]} size={[0.92, 0.88, 0.16]} color="#ea580c" glow={['#f97316', 0.9]} />
          <Core name="rig_core" at={[0, 1.66, 0.58]} r={0.32} color="#fef08a" glow={['#f97316', 1.85]} />
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftArm' : 'rig_rightArm'} position={[s * 0.84, 1.98, 0.06]}>
              <Box at={[s * 0.12, -0.46, 0.1]} turn={[0.25, 0, -s * 0.12]} size={[0.34, 0.96, 0.34]} color="#18181b" />
              <Rock at={[s * 0.18, -0.92, 0.22]} r={0.28} color="#f97316" glow={['#ef4444', 1.3]} />
            </group>
          ))}
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.62, 2.02, -0.28]}>
              <group rotation={[0.1, -s * 0.22, s * 0.32]}>
                <Box at={[s * 0.82, 0.04, -0.1]} size={[1.66, 0.14, 1.02]} color="#450a0a" glow={['#dc2626', 0.55]} />
                <group position={[s * 1.56, 0.06, -0.14]} rotation={[0, -s * 0.16, s * 0.22]}>
                  <Box at={[s * 0.46, 0, -0.06]} size={[1.02, 0.1, 0.72]} color="#f97316" glow={['#ea580c', 0.95]} />
                </group>
              </group>
            </group>
          ))}
          {/* Head cleanly below y = 2.85 */}
          <group name="rig_head" position={[0, 2.26, 0.32]}>
            <Box at={[0, 0.16, 0.1]} size={[0.62, 0.46, 0.6]} color="#18181b" />
            <group name="rig_jaw" position={[0, -0.08, 0.12]}>
              <Box at={[0, -0.06, 0.18]} size={[0.46, 0.16, 0.46]} color="#450a0a" />
            </group>
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.18, 0.2, 0.41]} size={[0.14, 0.09, 0.06]} color="#fef08a" glow={['#fde047', 1.8]} />
                <Cone at={[s * 0.44, 0.42, -0.06]} turn={[-0.3, 0, s * -0.58]} size={[0.14, 0.64, 5]} color="#f97316" glow={['#ea580c', 1.1]} />
              </group>
            ))}
          </group>
          <group name="rig_tail" position={[0, 1.02, -0.44]}>
            <Cone at={[0, -0.1, -0.48]} turn={[-1.35, 0, 0]} size={[0.2, 1.05, 5]} color="#18181b" />
            <group name="rig_tailTip" position={[0, -0.2, -0.96]}>
              <Gem at={[0, 0.04, -0.22]} r={0.22} color="#fb923c" glow={['#f97316', 1.5]} />
            </group>
          </group>
        </group>
      );

    default:
      return null;
  }
}
