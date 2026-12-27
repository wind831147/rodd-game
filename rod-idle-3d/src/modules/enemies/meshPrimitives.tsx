import type { ReactNode } from 'react';

export type Vec3 = [number, number, number];

export interface PartProps {
  at: Vec3;
  color: string;
  turn?: Vec3;
  stretch?: Vec3;
  glow?: [string, number];
  opacity?: number;
  metal?: number;
  name?: string;
  children: ReactNode;
}

export function Part({ at, color, turn, stretch, glow, opacity, metal, name, children }: PartProps) {
  return (
    <mesh name={name} position={at} rotation={turn} scale={stretch} castShadow={!glow && !opacity}>
      {children}
      <meshStandardMaterial
        color={color}
        flatShading
        {...(glow ? { emissive: glow[0], emissiveIntensity: glow[1] } : {})}
        {...(opacity ? { transparent: true, opacity, depthWrite: false } : {})}
        {...(metal ? { metalness: metal } : {})}
      />
    </mesh>
  );
}

export const Box = ({ size, ...rest }: Omit<PartProps, 'children'> & { size: Vec3 }) => (
  <Part {...rest}><boxGeometry args={size} /></Part>
);
export const Rock = ({ r, ...rest }: Omit<PartProps, 'children'> & { r: number }) => (
  <Part {...rest}><dodecahedronGeometry args={[r, 0]} /></Part>
);
export const Cone = ({ size, ...rest }: Omit<PartProps, 'children'> & { size: [number, number, number] }) => (
  <Part {...rest}><coneGeometry args={size} /></Part>
);
export const Cyl = ({ size, ...rest }: Omit<PartProps, 'children'> & { size: [number, number, number, number] }) => (
  <Part {...rest}><cylinderGeometry args={size} /></Part>
);
export const Gem = ({ r, ...rest }: Omit<PartProps, 'children'> & { r: number }) => (
  <Part {...rest}><octahedronGeometry args={[r, 0]} /></Part>
);
export const Core = ({ r, ...rest }: Omit<PartProps, 'children'> & { r: number }) => (
  <Part {...rest}><icosahedronGeometry args={[r, 0]} /></Part>
);

export const SIDES = [-1, 1] as const;

export function Leg({
  name,
  at,
  size,
  color,
  hoof,
}: {
  name: string;
  at: Vec3;
  size: Vec3;
  color: string;
  hoof?: string;
}) {
  const hoofH = hoof ? at[1] * 0.24 : 0;
  return (
    <group name={name} position={at}>
      <Box
        at={[0, -(at[1] - hoofH) / 2 + (hoof ? 0 : 0.02), 0]}
        size={[size[0], at[1] - hoofH + 0.04, size[2]]}
        color={color}
      />
      {hoof && (
        <Box
          at={[0, -at[1] + hoofH / 2, 0.04]}
          size={[size[0] * 1.16, hoofH, size[2] * 1.24]}
          color={hoof}
        />
      )}
    </group>
  );
}
