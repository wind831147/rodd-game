import type { ReactNode } from 'react';
import type { EnemyModelId } from '../../shared/types';

type Vec3 = [number, number, number];

interface PartProps {
  at: Vec3;
  color: string;
  turn?: Vec3;
  stretch?: Vec3;
  glow?: [string, number];
  metal?: number;
  name?: string;
  children: ReactNode;
}

function Part({ at, color, turn, stretch, glow, metal, name, children }: PartProps) {
  return (
    <mesh name={name} position={at} rotation={turn} scale={stretch} castShadow={!glow}>
      {children}
      <meshStandardMaterial
        color={color}
        flatShading
        {...(metal ? { metalness: metal } : {})}
        {...(glow ? { emissive: glow[0], emissiveIntensity: glow[1] } : {})}
      />
    </mesh>
  );
}

const Box = ({ size, ...rest }: Omit<PartProps, 'children'> & { size: Vec3 }) => (
  <Part {...rest}><boxGeometry args={size} /></Part>
);
const Rock = ({ r, ...rest }: Omit<PartProps, 'children'> & { r: number }) => (
  <Part {...rest}><dodecahedronGeometry args={[r, 0]} /></Part>
);
const Cone = ({ size, ...rest }: Omit<PartProps, 'children'> & { size: [number, number, number] }) => (
  <Part {...rest}><coneGeometry args={size} /></Part>
);

const SIDES = [-1, 1] as const;

const DESERT_NEWCOMERS = new Set<EnemyModelId>([
  'desert_vulture',
  'desert_priest',
  'desert_worm',
  'boss_anubis_warden',
]);

export function isDesertNewcomer(enemyId: EnemyModelId): boolean {
  return DESERT_NEWCOMERS.has(enemyId);
}

/** V8.0 Phase 1: three normal monsters and the second Major Boss of the desert */
export function DesertNewcomerMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // Sandstorm Vulture (Normal Floating, 13 meshes): dark bronze & crimson scavenger
    case 'desert_vulture':
      return (
        <group name="rig_body" position={[0, 0.92, 0]}>
          <Rock at={[0, 0, 0]} r={0.28} color="#5c2c0e" stretch={[0.95, 0.85, 1.35]} />
          <Rock at={[0, 0.08, 0.24]} r={0.22} color="#fef3c7" />
          <group name="rig_tail" position={[0, -0.04, -0.34]}>
            <Box at={[0, 0, -0.14]} turn={[0.15, 0, 0]} size={[0.36, 0.05, 0.34]} color="#292524" />
          </group>
          {SIDES.map((s) => (
            <Cone key={s} at={[s * 0.12, -0.26, 0.06]} turn={[Math.PI, 0, 0]} size={[0.06, 0.2, 4]} color="#1c1917" />
          ))}
          <group name="rig_head" position={[0, 0.14, 0.36]}>
            <Rock at={[0, 0, 0]} r={0.18} color="#b91c1c" />
            <Cone at={[0, -0.02, 0.22]} turn={[1.75, 0, 0]} size={[0.075, 0.28, 4]} color="#facc15" />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.11, 0.05, 0.14]} size={[0.06, 0.05, 0.04]} color="#fef08a" glow={['#f59e0b', 1.2]} />
            ))}
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.2, 0.1, 0.06]}>
              <Box at={[s * 0.28, 0, -0.04]} size={[0.56, 0.06, 0.34]} color="#451a03" />
              <group position={[s * 0.52, 0, -0.06]} rotation={[0, -s * 0.16, s * 0.22]}>
                <Box at={[s * 0.22, 0, -0.02]} size={[0.46, 0.045, 0.24]} color="#1c1917" />
              </group>
            </group>
          ))}
        </group>
      );

    // Soul-Eater Scarab Priest (Normal Biped, H ~1.48, 15 meshes): violet & gold desert caster
    case 'desert_priest':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} position={[s * 0.14, 0.46, 0]}>
              <Box at={[0, -0.18, 0]} size={[0.15, 0.36, 0.15]} color="#312e81" />
              <Box at={[0, -0.4, 0.03]} size={[0.18, 0.12, 0.24]} color="#1e1b4b" />
            </group>
          ))}
          <Box at={[0, 0.74, 0]} size={[0.46, 0.56, 0.3]} color="#581c87" />
          <Box at={[0, 0.96, 0.02]} size={[0.54, 0.14, 0.34]} color="#eab308" metal={0.65} />
          <group name="rig_head" position={[0, 1.04, 0]}>
            <Cone at={[0, 0.22, -0.02]} size={[0.3, 0.48, 5]} color="#3b0764" />
            <Box at={[0, 0.16, 0.08]} size={[0.28, 0.28, 0.26]} color="#eab308" metal={0.7} />
            {SIDES.map((s) => (
              <Box key={s} at={[s * 0.08, 0.18, 0.22]} size={[0.07, 0.05, 0.04]} color="#f5d0fe" glow={['#a855f7', 1.3]} />
            ))}
          </group>
          <group name="rig_leftArm" position={[-0.28, 0.9, 0.04]}>
            <Box at={[-0.04, -0.18, 0.06]} turn={[0.35, 0, 0.1]} size={[0.13, 0.42, 0.13]} color="#581c87" />
            <Part at={[-0.06, -0.36, 0.18]} color="#e9d5ff" glow={['#a855f7', 1.2]}>
              <octahedronGeometry args={[0.11, 0]} />
            </Part>
          </group>
          <group name="rig_rightArm" position={[0.28, 0.9, 0.04]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.45, 0, -0.1]} size={[0.13, 0.42, 0.13]} color="#581c87" />
            <Part at={[0.08, -0.02, 0.22]} color="#451a03"><cylinderGeometry args={[0.035, 0.035, 1.28, 5]} /></Part>
            <Part at={[0.08, 0.66, 0.22]} color="#f5d0fe" glow={['#c084fc', 1.4]}>
              <octahedronGeometry args={[0.14, 0]} />
            </Part>
          </group>
        </group>
      );

    // Boulder Sandworm (Normal Burrower/Slime, H ~1.42, 14 meshes): grounded basalt ring + fanged maw
    case 'desert_worm':
      return (
        <group name="rig_body">
          <Part at={[0, 0.13, 0]} color="#451a03"><cylinderGeometry args={[0.56, 0.68, 0.26, 7]} /></Part>
          <Part at={[0, 0.42, -0.06]} color="#92400e"><cylinderGeometry args={[0.44, 0.52, 0.42, 7]} /></Part>
          <Part at={[0, 0.66, -0.02]} color="#d97706"><cylinderGeometry args={[0.46, 0.48, 0.18, 7]} /></Part>
          <Part at={[0, 0.9, 0.08]} turn={[0.24, 0, 0]} color="#b45309"><cylinderGeometry args={[0.38, 0.44, 0.4, 7]} /></Part>
          <Rock at={[0, 0.64, -0.38]} r={0.2} color="#78350f" />
          <Rock at={[0, 0.96, -0.26]} r={0.18} color="#78350f" />
          <group name="rig_head" position={[0, 1.08, 0.22]}>
            <Part at={[0, 0.06, 0.14]} turn={[1.15, 0, 0]} color="#78350f"><cylinderGeometry args={[0.36, 0.34, 0.24, 7]} /></Part>
            <Part name="rig_core" at={[0, 0.04, 0.2]} color="#fed7aa" glow={['#f97316', 1.25]}>
              <icosahedronGeometry args={[0.2, 0]} />
            </Part>
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.2, 0.16, 0.28]} turn={[1.1, 0, s * -0.35]} size={[0.065, 0.28, 4]} color="#fef3c7" />
                <Cone at={[s * 0.18, -0.06, 0.3]} turn={[1.45, 0, s * -0.25]} size={[0.06, 0.24, 4]} color="#fef3c7" />
                <Box at={[s * 0.18, 0.24, 0.22]} size={[0.08, 0.07, 0.05]} color="#fef08a" glow={['#fbbf24', 1.2]} />
              </group>
            ))}
          </group>
        </group>
      );

    // Major Boss: Anubis Warden (H ~2.76, 21 meshes): obsidian jackal guardian with halberd & buckler
    case 'boss_anubis_warden':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} position={[s * 0.34, 0.92, 0]}>
              <Box at={[0, -0.37, 0]} size={[0.28, 0.74, 0.3]} color="#1e293b" />
              <Box at={[0, -0.82, 0.06]} size={[0.34, 0.2, 0.42]} color="#0f172a" metal={0.55} />
            </group>
          ))}
          <Part at={[0, 1.0, 0]} color="#1d4ed8" metal={0.45}><cylinderGeometry args={[0.46, 0.56, 0.42, 6]} /></Part>
          <Box at={[0, 1.58, 0]} size={[1.02, 0.92, 0.58]} color="#1e293b" />
          <Box at={[0, 1.96, 0.02]} size={[1.14, 0.22, 0.64]} color="#eab308" metal={0.75} />
          <Part name="rig_core" at={[0, 1.62, 0.36]} color="#fef08a" glow={['#f59e0b', 1.55]}>
            <icosahedronGeometry args={[0.24, 0]} />
          </Part>
          <group name="rig_leftArm" position={[-0.64, 1.84, 0.04]}>
            <Box at={[-0.08, -0.34, 0.08]} turn={[0.22, 0, 0.12]} size={[0.24, 0.74, 0.24]} color="#1e293b" />
            <Box at={[-0.12, -0.68, 0.16]} size={[0.28, 0.24, 0.28]} color="#facc15" metal={0.75} />
            <Box at={[-0.26, -0.58, 0.24]} size={[0.12, 0.82, 0.54]} color="#1d4ed8" metal={0.5} />
          </group>
          <group name="rig_rightArm" position={[0.64, 1.84, 0.04]}>
            <Box at={[0.08, -0.34, 0.12]} turn={[0.42, 0, -0.1]} size={[0.24, 0.74, 0.24]} color="#1e293b" />
            <Box at={[0.12, -0.64, 0.26]} size={[0.28, 0.24, 0.28]} color="#facc15" metal={0.75} />
            <Part at={[0.16, -0.16, 0.42]} turn={[0.85, 0, 0]} color="#78350f">
              <cylinderGeometry args={[0.06, 0.06, 2.3, 6]} />
            </Part>
            <Box at={[0.16, 0.42, 1.04]} turn={[0.85, 0, 0]} size={[0.1, 0.72, 0.46]} color="#fde047" glow={['#f59e0b', 0.9]} metal={0.7} />
          </group>
          <group name="rig_head" position={[0, 2.08, 0.06]}>
            <Box at={[0, 0.22, 0.04]} size={[0.46, 0.42, 0.48]} color="#0f172a" />
            <Box at={[0, 0.14, 0.4]} size={[0.26, 0.22, 0.44]} color="#1e293b" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.16, 0.66, -0.02]} turn={[0, 0, s * -0.1]} size={[0.11, 0.52, 4]} color="#0f172a" />
                <Box at={[s * 0.14, 0.26, 0.3]} size={[0.11, 0.07, 0.04]} color="#fef9c3" glow={['#f59e0b', 1.6]} />
              </group>
            ))}
          </group>
        </group>
      );

    default:
      return null;
  }
}
