import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, CombatPhase } from '../../shared/types';
import { CloudCluster, DesertProps, ForestProps, IcefieldProps } from './BiomeProps3D';
import { BiomePortalPillar, StageWarpPortal, WalkingDustPuffs } from './WarpPortals3D';

interface BiomeTheme {
  groundColor: string;
  rimColor: string;
  rockColor: string;
  ringColor: string;
}

const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  forest: {
    groundColor: '#4ade80',
    rimColor: '#92400e',
    rockColor: '#64748b',
    ringColor: '#cbd5e1',
  },
  desert: {
    groundColor: '#f59e0b',
    rimColor: '#b45309',
    rockColor: '#78350f',
    ringColor: '#fed7aa',
  },
  icefield: {
    groundColor: '#f1f5f9',
    rimColor: '#38bdf8',
    rockColor: '#334155',
    ringColor: '#bae6fd',
  },
};

export function FloatingIsland({
  biome,
  combatPhase = 'fighting',
  phaseProgress = 0,
}: {
  biome: BiomeId;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
}) {
  const theme = BIOME_THEMES[biome];
  const islandGroupRef = useRef<THREE.Group>(null);
  const propsGroupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const island = islandGroupRef.current;
    const props = propsGroupRef.current;

    if (combatPhase === 'walking') {
      if (props) {
        // Keep tall outer props out of the front-left camera sightline corridor
        props.rotation.y += (0 - props.rotation.y) * Math.min(1, delta * 8);
        props.position.y = Math.sin(t * 14) * 0.035;
      }
      if (island) {
        island.position.y = Math.sin(t * 11) * 0.038;
      }
    } else if (combatPhase === 'biome_transition') {
      if (props) {
        props.rotation.y += (0 - props.rotation.y) * Math.min(1, delta * 6);
        props.position.y = Math.sin(t * 6) * 0.05;
      }
      if (island) {
        island.position.y = Math.sin(t * 4.5) * 0.08;
      }
    } else {
      if (props) {
        props.rotation.y += (0 - props.rotation.y) * Math.min(1, delta * 8);
        props.position.y += (0 - props.position.y) * Math.min(1, delta * 8);
      }
      if (island) {
        island.position.y += (0 - island.position.y) * Math.min(1, delta * 8);
      }
    }
  });

  return (
    <group>
      <group ref={islandGroupRef}>
        {/* Floating island top surface: exact top face at y = 0 */}
        <mesh position={[0, -0.25, 0]} receiveShadow>
          <cylinderGeometry args={[7.2, 7.0, 0.5, 10]} />
          <meshStandardMaterial color={theme.groundColor} flatShading roughness={0.85} />
        </mesh>

        {/* Middle rim / earth layer */}
        <mesh position={[0, -0.95, 0]} receiveShadow>
          <cylinderGeometry args={[6.95, 5.8, 0.9, 10]} />
          <meshStandardMaterial color={theme.rimColor} flatShading roughness={0.9} />
        </mesh>

        {/* Tapered rocky cone underside */}
        <mesh position={[0, -4.0, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[5.8, 5.2, 9]} />
          <meshStandardMaterial color={theme.rockColor} flatShading roughness={0.95} />
        </mesh>

        {/* Secondary rocky underside clusters for richer diorama silhouette */}
        <mesh position={[-3.1, -2.5, -2.0]} rotation={[Math.PI + 0.12, 0.4, 0.08]}>
          <coneGeometry args={[1.9, 3.2, 6]} />
          <meshStandardMaterial color={theme.rockColor} flatShading roughness={0.95} />
        </mesh>
        <mesh position={[3.2, -2.4, 1.8]} rotation={[Math.PI - 0.1, 1.1, -0.1]}>
          <coneGeometry args={[1.7, 2.9, 6]} />
          <meshStandardMaterial color={theme.rockColor} flatShading roughness={0.95} />
        </mesh>

        {/* Subtle battle arena stone ring at y = 0.01 (radius 4.2, keeping r < 4.5 clear) */}
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[4.02, 4.25, 24]} />
          <meshStandardMaterial
            color={theme.ringColor}
            flatShading
            roughness={0.85}
            transparent
            opacity={0.65}
          />
        </mesh>

        {/* Biome-specific outer-ring props (radius 4.9 ~ 6.6) */}
        <group ref={propsGroupRef}>
          {biome === 'forest' && <ForestProps />}
          {biome === 'desert' && <DesertProps />}
          {biome === 'icefield' && <IcefieldProps />}
        </group>
      </group>

      {/* Walking footstep dust puffs trailing hero from A (z=2.2) into Portal (z=-3.4) */}
      {(combatPhase === 'walking' || combatPhase === 'biome_transition') && (
        <WalkingDustPuffs combatPhase={combatPhase} phaseProgress={phaseProgress} />
      )}

      {/* A -> Portal -> B vertical Stage Warp Portal Ring standing at [0, 1.35, -3.4] */}
      {combatPhase === 'walking' && phaseProgress < 0.72 && (
        <StageWarpPortal phaseProgress={phaseProgress} />
      )}

      {/* Colossal World-Gate Light Pillar + Dual Rotating Rune Rings at [0, 0, -3.4] */}
      {combatPhase === 'biome_transition' && <BiomePortalPillar phaseProgress={phaseProgress} />}

      {/* Drifting Low-Poly cloud clusters below and around the island */}
      <CloudCluster />
    </group>
  );
}
