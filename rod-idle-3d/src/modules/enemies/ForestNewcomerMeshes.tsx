import type { ReactNode } from 'react';
import type { EnemyModelId } from '../../shared/types';

type Vec3 = [number, number, number];

interface PartProps {
  at: Vec3;
  color: string;
  turn?: Vec3;
  stretch?: Vec3;
  /** Glow; above 1 it takes part in the Boss wind-up pulse */
  glow?: [string, number];
  opacity?: number;
  name?: string;
  children: ReactNode;
}

function Part({ at, color, turn, stretch, glow, opacity, name, children }: PartProps) {
  return (
    <mesh name={name} position={at} rotation={turn} scale={stretch} castShadow={!glow && !opacity}>
      {children}
      <meshStandardMaterial
        color={color}
        flatShading
        {...(glow ? { emissive: glow[0], emissiveIntensity: glow[1] } : {})}
        {...(opacity ? { transparent: true, opacity, depthWrite: false } : {})}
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

function Leg({ name, at, size, color, hoof }: { name: string; at: Vec3; size: Vec3; color: string; hoof?: string }) {
  const hoofH = hoof ? at[1] * 0.22 : 0;
  return (
    <group name={name} position={at}>
      <Box at={[0, -(at[1] - hoofH) / 2 + (hoof ? 0 : 0.02), 0]} size={[size[0], at[1] - hoofH + 0.04, size[2]]} color={color} />
      {hoof && <Box at={[0, -at[1] + hoofH / 2, 0.03]} size={[size[0] * 1.18, hoofH, size[2] * 1.22]} color={hoof} />}
    </group>
  );
}

const NEWCOMERS = new Set<EnemyModelId>(['forest_wasp', 'forest_boar', 'forest_mushroom', 'boss_horn_bison']);

export function isForestNewcomer(enemyId: EnemyModelId): boolean {
  return NEWCOMERS.has(enemyId);
}

/** V7.21: three normal monsters and the second Boss of the forest */
export function ForestNewcomerMeshes({ enemyId }: { enemyId: EnemyModelId }) {
  switch (enemyId) {
    // Wasp (Normal, floats, top at ~1.75, 14 meshes): the only flying silhouette of the forest
    case 'forest_wasp':
      return (
        <group scale={1.35}>
        <group name="rig_body" position={[0, 0.78, 0]}>
          <Rock at={[0, 0, 0.06]} r={0.24} color="#78350f" />
          <Rock at={[0, -0.04, -0.24]} r={0.27} color="#facc15" stretch={[1, 1, 0.8]} />
          <Rock at={[0, -0.14, -0.46]} r={0.24} color="#292524" stretch={[1, 1, 0.7]} />
          <Rock at={[0, -0.25, -0.62]} r={0.18} color="#facc15" />
          <Cone at={[0, -0.42, -0.7]} turn={[Math.PI - 0.35, 0, 0]} size={[0.07, 0.34, 5]} color="#fef3c7" />
          <group name="rig_head" position={[0, 0.08, 0.32]}>
            <Rock at={[0, 0, 0.04]} r={0.21} color="#facc15" />
            {SIDES.map((s) => (
              <group key={s}>
                <Rock at={[s * 0.13, 0.05, 0.16]} r={0.09} color="#fecaca" glow={['#ef4444', 0.9]} />
                <Box at={[s * 0.09, 0.25, 0.08]} turn={[0.4, 0, s * -0.35]} size={[0.035, 0.24, 0.035]} color="#292524" />
              </group>
            ))}
          </group>
          {SIDES.map((s) => (
            <group key={s} name={s < 0 ? 'rig_leftWing' : 'rig_rightWing'} position={[s * 0.12, 0.2, 0.02]}>
              <Box at={[s * 0.36, 0.06, 0]} turn={[0, s * 0.2, s * 0.15]} size={[0.7, 0.025, 0.26]} color="#e0f2fe" opacity={0.72} />
              <Box at={[s * 0.26, 0.02, -0.2]} turn={[0, s * 0.55, 0]} size={[0.48, 0.025, 0.2]} color="#bae6fd" opacity={0.72} />
            </group>
          ))}
        </group>
        </group>
      );

    // Boar (Normal, H ~1.6 with its spikes, 18 meshes): low wedge, tusks first
    case 'forest_boar':
      return (
        <group scale={1.22}>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.24, 0.4, 0.28]} size={[0.17, 0, 0.18]} color="#7c2d12" hoof="#1c1917" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.22, 0.4, -0.34]} size={[0.16, 0, 0.18]} color="#7c2d12" hoof="#1c1917" />
            </group>
          ))}
          <Box at={[0, 0.58, -0.08]} size={[0.62, 0.48, 0.92]} color="#a16207" />
          <Rock at={[0, 0.74, 0.14]} r={0.4} color="#92400e" stretch={[0.95, 0.9, 1]} />
          {[0.12, -0.24].map((z) => (
            <Cone key={z} at={[0, z > 0 ? 1.12 : 0.94, z]} turn={[-0.45, 0, 0]} size={[0.1, 0.36, 4]} color="#fcd34d" />
          ))}
          <group name="rig_head" position={[0, 0.6, 0.46]}>
            <Box at={[0, 0, 0.14]} size={[0.46, 0.42, 0.4]} color="#b45309" />
            <Box at={[0, -0.08, 0.42]} size={[0.26, 0.2, 0.22]} color="#fda4af" />
            {SIDES.map((s) => (
              <group key={s}>
                <Cone at={[s * 0.27, 0.0, 0.5]} turn={[0.45, 0, s * -0.45]} size={[0.085, 0.42, 5]} color="#fffbeb" />
                <Box at={[s * 0.15, 0.1, 0.35]} size={[0.08, 0.06, 0.04]} color="#fef08a" glow={['#f59e0b', 0.9]} />
              </group>
            ))}
          </group>
        </group>
      );

    // Spore cap (Normal, H ~1.5, 13 meshes): top-heavy, swells before it bursts
    case 'forest_mushroom':
      return (
        <group name="rig_body">
          {SIDES.map((s) => (
            <Box key={s} at={[s * 0.17, 0.07, 0.06]} size={[0.22, 0.14, 0.32]} color="#a16207" />
          ))}
          <Part at={[0, 0.42, 0]} color="#fef3c7"><cylinderGeometry args={[0.27, 0.35, 0.64, 7]} /></Part>
          {SIDES.map((s) => (
            <Box key={s} at={[s * 0.12, 0.48, 0.29]} size={[0.08, 0.12, 0.05]} color="#f5d0fe" glow={['#c026d3', 0.9]} />
          ))}
          <Box at={[0, 0.32, 0.31]} size={[0.16, 0.05, 0.04]} color="#451a03" />
          <group name="rig_head" position={[0, 0.72, 0]}>
            <Part at={[0, 0.02, 0]} color="#fce7f3"><cylinderGeometry args={[0.6, 0.42, 0.12, 9]} /></Part>
            <Part at={[0, 0.06, 0]} color="#a21caf" stretch={[1, 0.88, 1]}>
              <sphereGeometry args={[0.68, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </Part>
            {([[0, 0.62, 0.12, 0.15], [0.36, 0.42, 0.32, 0.12], [-0.4, 0.36, 0.34, 0.14], [0.44, 0.34, -0.3, 0.12], [-0.3, 0.48, -0.28, 0.11]] as const).map(([x, y, z, r]) => (
              <Rock key={x} at={[x, y, z]} r={r} color="#fdf4ff" />
            ))}
          </group>
        </group>
      );

    // Major Boss: Bramblehorn Bison (H ~2.65, W ~2.4, 21 meshes): wide and four-legged against the upright golem
    case 'boss_horn_bison':
      return (
        <group>
          {SIDES.map((s) => (
            <group key={s}>
              <Leg name={s < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'} at={[s * 0.5, 1.0, 0.5]} size={[0.42, 0, 0.44]} color="#78350f" hoof="#292524" />
              <Leg name={s < 0 ? 'rig_backLeftLeg' : 'rig_backRightLeg'} at={[s * 0.42, 0.97, -0.78]} size={[0.36, 0, 0.4]} color="#78350f" />
            </group>
          ))}
          <Box at={[0, 1.34, -0.24]} size={[1.06, 0.84, 1.62]} color="#92400e" />
          <Rock at={[0, 1.78, 0.24]} r={0.82} color="#b45309" stretch={[1.08, 1, 0.95]} />
          <Rock at={[0, 2.18, 0.02]} r={0.62} color="#4d7c0f" stretch={[1.2, 0.72, 1.05]} />
          <Part name="rig_core" at={[0, 2.02, 0.98]} color="#fde68a" glow={['#f59e0b', 1.45]}>
            <icosahedronGeometry args={[0.24, 0]} />
          </Part>
          <group name="rig_head" position={[0, 1.38, 0.98]}>
            <Box at={[0, 0, 0.2]} size={[0.66, 0.62, 0.56]} color="#78350f" />
            <Box at={[0, -0.18, 0.56]} size={[0.44, 0.34, 0.28]} color="#d6a15c" />
            {SIDES.map((s) => (
              <group key={s}>
                <Box at={[s * 0.2, 0.08, 0.495]} size={[0.14, 0.09, 0.04]} color="#fef3c7" glow={['#f59e0b', 1.5]} />
                <Box at={[s * 0.52, 0.22, 0.16]} turn={[0, 0, s * 0.15]} size={[0.52, 0.27, 0.27]} color="#fcd34d" />
                <Box at={[s * 0.9, 0.38, 0.2]} turn={[0, 0, s * 0.75]} size={[0.46, 0.21, 0.21]} color="#fde68a" />
                <Cone at={[s * 1.07, 0.74, 0.24]} turn={[0.12, 0, s * 0.12]} size={[0.13, 0.56, 5]} color="#fffbeb" />
              </group>
            ))}
          </group>
          <group name="rig_tail" position={[0, 1.5, -1.0]}>
            <Cone at={[0, -0.3, -0.12]} turn={[Math.PI - 0.25, 0, 0]} size={[0.13, 0.7, 5]} color="#4d7c0f" />
          </group>
        </group>
      );

    default:
      return null;
  }
}
