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

const ICEFIELD_NEWCOMERS = new Set<EnemyModelId>([
  'ice_owl',
  'ice_shaman',
  'ice_mammoth',
  'boss_fenrir_wolf',
]);

export function isIcefieldNewcomer(enemyId: EnemyModelId): boolean {
  return ICEFIELD_NEWCOMERS.has(enemyId);
}

/** V8.0 Phase 1: three normal monsters and the second Major Boss of the icefield */
export function IcefieldNewcomerMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // Frostwing Snow Owl (Normal Floating, 15 meshes): crisp glacier-cyan & snow silhouette
    case 'ice_owl':
      return (
        <group name="rig_body" position={[0, 0.94, 0]}>
          <Rock at={[0, 0, 0]} r={0.3} color="#e2e8f0" stretch={[0.95, 1.1, 0.9]} />
          <Box at={[0, -0.02, 0.22]} size={[0.36, 0.32, 0.16]} color="#38bdf8" />
          <group name="rig_tail" position={[0, -0.24, -0.22]}>
            <Box at={[0, -0.04, -0.14]} turn={[-0.3, 0, 0]} size={[0.3, 0.06, 0.34]} color="#1e3a8a" />
          </group>
          {SIDES.map((s) => (
            <Cone key={s} at={[s * 0.12, -0.34, 0.04]} turn={[Math.PI, 0, 0]} size={[0.06, 0.18, 4]} color="#1e3a8a" />
          ))}
          <group name="rig_head" position={[0, 0.24, 0.08]}>
            <Rock at={[0, 0, 0]} r={0.22} color="#f8fafc" />
            <Cone at={[0, -0.02, 0.22]} turn={[1.65, 0, 0]} size={[0.06, 0.16, 4]} color="#1e293b" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.16, 0.22, 0]} turn={[0, 0, s * -0.4]} size={[0.06, 0.2, 4]} color="#0284c7" />
                <Box at={[s * 0.1, 0.04, 0.18]} size={[0.08, 0.07, 0.04]} color="#e0f2fe" glow={['#38bdf8', 1.3]} />
              </group>
            ))}
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.24, 0.08, 0]}>
              <Box at={[s * 0.27, 0, -0.04]} size={[0.54, 0.07, 0.32]} color="#bae6fd" />
              <group position={[s * 0.5, 0, -0.05]} rotation={[0, -s * 0.14, s * 0.22]}>
                <Box at={[s * 0.2, 0, -0.02]} size={[0.42, 0.05, 0.24]} color="#0284c7" />
              </group>
            </group>
          ))}
        </group>
      );

    // Aurora Ice Shaman (Normal Biped, H ~1.48, 16 meshes): deep-navy boots + aurora prism staff
    case 'ice_shaman':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftLeg' : 'rig_rightLeg'} position={[s * 0.14, 0.46, 0]}>
              <Box at={[0, -0.18, 0]} size={[0.15, 0.36, 0.15]} color="#1e3a8a" />
              <Box at={[0, -0.4, 0.03]} size={[0.18, 0.12, 0.24]} color="#0f172a" />
            </group>
          ))}
          <Box at={[0, 0.74, 0]} size={[0.46, 0.56, 0.3]} color="#0369a1" />
          <Box at={[0, 0.98, 0.02]} size={[0.54, 0.14, 0.36]} color="#e2e8f0" />
          <group name="rig_head" position={[0, 1.06, 0]}>
            <Box at={[0, 0.16, 0.04]} size={[0.3, 0.3, 0.3]} color="#1e293b" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.18, 0.38, 0]} turn={[0, 0, s * -0.45]} size={[0.055, 0.32, 4]} color="#7dd3fc" />
                <Box at={[s * 0.08, 0.18, 0.2]} size={[0.07, 0.05, 0.04]} color="#cffafe" glow={['#22d3ee', 1.35]} />
              </group>
            ))}
          </group>
          <group name="rig_leftArm" position={[-0.28, 0.92, 0.04]}>
            <Box at={[-0.04, -0.18, 0.06]} turn={[0.35, 0, 0.1]} size={[0.13, 0.42, 0.13]} color="#0284c7" />
            <Part at={[-0.06, -0.36, 0.18]} color="#bae6fd" glow={['#38bdf8', 1.3]}>
              <octahedronGeometry args={[0.1, 0]} />
            </Part>
          </group>
          <group name="rig_rightArm" position={[0.28, 0.92, 0.04]}>
            <Box at={[0.04, -0.18, 0.08]} turn={[0.45, 0, -0.1]} size={[0.13, 0.42, 0.13]} color="#0284c7" />
            <Part at={[0.08, -0.02, 0.22]} color="#1e3a8a"><cylinderGeometry args={[0.035, 0.035, 1.32, 5]} /></Part>
            <Part at={[0.08, 0.68, 0.22]} color="#e0f2fe" glow={['#38bdf8', 1.45]}>
              <octahedronGeometry args={[0.15, 0]} />
            </Part>
          </group>
        </group>
      );

    // Tundra Mammoth (Normal Quadruped, H ~1.48, 18 meshes): dark slate hooves + sweeping ivory tusks
    case 'ice_mammoth':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <group name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} position={[s * 0.28, 0.48, 0.3]}>
                <Box at={[0, -0.19, 0]} size={[0.2, 0.38, 0.22]} color="#334155" />
                <Box at={[0, -0.42, 0.02]} size={[0.23, 0.12, 0.26]} color="#0f172a" />
              </group>
              <group name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} position={[s * 0.26, 0.48, -0.36]}>
                <Box at={[0, -0.19, 0]} size={[0.2, 0.38, 0.22]} color="#334155" />
                <Box at={[0, -0.42, 0.02]} size={[0.23, 0.12, 0.26]} color="#0f172a" />
              </group>
            </group>
          ))}
          <Box at={[0, 0.72, -0.04]} size={[0.74, 0.58, 0.96]} color="#475569" />
          <Rock at={[0, 0.98, 0.12]} r={0.44} color="#cbd5e1" stretch={[0.95, 0.85, 1.0]} />
          <group name="rig_head" position={[0, 0.84, 0.48]}>
            <Box at={[0, 0.04, 0.14]} size={[0.5, 0.46, 0.42]} color="#334155" />
            <Box at={[0, -0.24, 0.36]} turn={[0.28, 0, 0]} size={[0.16, 0.46, 0.18]} color="#475569" />
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.18, 0.12, 0.36]} size={[0.08, 0.06, 0.04]} color="#bae6fd" glow={['#38bdf8', 1.1]} />
                <Cone at={[s * 0.24, -0.06, 0.56]} turn={[0.88, 0, s * -0.32]} size={[0.085, 0.62, 5]} color="#f8fafc" />
                <Box at={[s * 0.32, 0.08, 0.08]} size={[0.14, 0.3, 0.1]} color="#64748b" />
              </group>
            ))}
          </group>
        </group>
      );

    // Major Boss: Fenrir Frostfang Wolf (H ~2.45, 20 meshes): quadruped dire-wolf against upright Frost Giant
    case 'boss_fenrir_wolf':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <group name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} position={[s * 0.48, 0.98, 0.56]}>
                <Box at={[0, -0.39, 0]} size={[0.34, 0.78, 0.38]} color="#1e3a8a" />
                <Box at={[0, -0.87, 0.08]} size={[0.4, 0.22, 0.48]} color="#0f172a" />
              </group>
              <group name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} position={[s * 0.46, 0.94, -0.72]}>
                <Box at={[0, -0.37, 0]} size={[0.34, 0.74, 0.42]} color="#1e3a8a" />
                <Box at={[0, -0.83, 0.08]} size={[0.4, 0.22, 0.48]} color="#0f172a" />
              </group>
            </group>
          ))}
          <Box at={[0, 1.32, -0.14]} size={[1.04, 0.82, 1.68]} color="#0369a1" />
          <Rock at={[0, 1.72, 0.42]} r={0.78} color="#bae6fd" stretch={[1.06, 0.92, 0.95]} />
          <Cone at={[0, 2.1, -0.18]} turn={[-0.4, 0, 0]} size={[0.24, 0.62, 4]} color="#38bdf8" />
          <Part name="rig_core" at={[0, 1.62, 1.06]} color="#cffafe" glow={['#22d3ee', 1.6]}>
            <icosahedronGeometry args={[0.25, 0]} />
          </Part>
          <group name="rig_head" position={[0, 1.68, 0.98]}>
            <Box at={[0, 0.12, 0.2]} size={[0.64, 0.52, 0.64]} color="#0284c7" />
            <Box at={[0, 0.06, 0.64]} size={[0.38, 0.24, 0.44]} color="#38bdf8" />
            <group name="rig_jaw" position={[0, -0.08, 0.42]}>
              <Box at={[0, -0.06, 0.22]} size={[0.32, 0.16, 0.46]} color="#1e3a8a" />
            </group>
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.24, 0.56, 0.06]} turn={[0, 0, s * -0.22]} size={[0.13, 0.46, 4]} color="#0f172a" />
                <Box at={[s * 0.2, 0.2, 0.52]} size={[0.14, 0.09, 0.05]} color="#e0f2fe" glow={['#67e8f9', 1.65]} />
              </group>
            ))}
          </group>
          <group name="rig_tail" position={[0, 1.52, -0.96]}>
            <Cone at={[0, 0.2, -0.4]} turn={[-1.05, 0, 0]} size={[0.26, 0.96, 5]} color="#bae6fd" />
          </group>
        </group>
      );

    default:
      return null;
  }
}
