import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, CombatPhase, WeatherType } from '../../shared/types';
import { CloudCluster, DesertProps, ForestProps, IcefieldProps } from './BiomeProps3D';
import { RuinsProps, SanctumProps, VolcanoProps } from './LateBiomeProps3D';
import { BiomePortalPillar, StageWarpPortal, WalkingDustPuffs } from './WarpPortals3D';

interface BiomeTheme {
  groundColor: string;
  rainGroundColor: string;
  rimColor: string;
  rockColor: string;
  ringColor: string;
}

const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  forest: {
    groundColor: '#4ade80',
    rainGroundColor: '#1f8046',
    rimColor: '#b45a1c',
    rockColor: '#64748b',
    ringColor: '#cbd5e1',
  },
  desert: {
    groundColor: '#f59e0b',
    rainGroundColor: '#b45a1c',
    rimColor: '#b45309',
    rockColor: '#78350f',
    ringColor: '#fed7aa',
  },
  icefield: {
    groundColor: '#f1f5f9',
    rainGroundColor: '#94a3b8',
    rimColor: '#38bdf8',
    rockColor: '#334155',
    ringColor: '#bae6fd',
  },
  volcano: {
    groundColor: '#78685e',
    rainGroundColor: '#5c4e46',
    rimColor: '#292524',
    rockColor: '#1c1917',
    ringColor: '#fb923c',
  },
  ruins: {
    groundColor: '#6e739e',
    rainGroundColor: '#545880',
    rimColor: '#312e81',
    rockColor: '#1e1b4b',
    ringColor: '#c4b5fd',
  },
  sanctum: {
    groundColor: '#ece8dc',
    rainGroundColor: '#cbd5e1',
    rimColor: '#f59e0b',
    rockColor: '#64748b',
    ringColor: '#fde047',
  },
};

const RAIN_PUDDLES: { pos: [number, number, number]; radius: number }[] = [
  { pos: [-2.1, 0.016, 1.3], radius: 0.72 },
  { pos: [2.4, 0.016, -0.6], radius: 0.85 },
  { pos: [-1.4, 0.016, -2.5], radius: 0.62 },
  { pos: [1.6, 0.016, 2.3], radius: 0.58 },
  { pos: [-3.1, 0.016, -0.7], radius: 0.55 },
];

const SNOW_DRIFTS: { pos: [number, number, number]; scale: [number, number, number] }[] = [
  { pos: [-3.8, 0.06, 2.1], scale: [1.25, 0.24, 0.95] },
  { pos: [3.6, 0.06, -1.9], scale: [1.35, 0.26, 1.05] },
  { pos: [-2.7, 0.05, -3.5], scale: [1.1, 0.22, 0.9] },
  { pos: [2.9, 0.05, 3.1], scale: [1.05, 0.2, 0.85] },
];

const LAVA_CRACKS: { pos: [number, number, number]; rotY: number; len: number }[] = [
  { pos: [-3.4, 0.018, 1.8], rotY: 0.5, len: 2.3 },
  { pos: [3.5, 0.018, -1.6], rotY: -0.65, len: 2.5 },
  { pos: [-2.6, 0.018, -3.1], rotY: 1.1, len: 2.0 },
  { pos: [2.4, 0.018, 3.0], rotY: -1.15, len: 2.1 },
];

export function FloatingIsland({
  biome,
  weather = 'sunny',
  combatPhase = 'fighting',
  phaseProgress = 0,
}: {
  biome: BiomeId;
  weather?: WeatherType;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
}) {
  const baseTheme = BIOME_THEMES[biome];
  const islandGroupRef = useRef<THREE.Group>(null);
  const propsGroupRef = useRef<THREE.Group>(null);
  const lavaRimMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Weather-reactive surface overrides
  const groundColor =
    weather === 'blizzard'
      ? '#f1f5f9'
      : weather === 'volcano'
        ? '#6f6157'
        : weather === 'rain'
          ? baseTheme.rainGroundColor
          : baseTheme.groundColor;
  const groundRoughness =
    weather === 'rain' ? 0.24 : weather === 'blizzard' ? 0.65 : weather === 'volcano' ? 0.92 : 0.85;
  const groundMetalness = weather === 'rain' ? 0.22 : weather === 'blizzard' ? 0.08 : 0.02;
  const rimColor =
    weather === 'blizzard'
      ? '#7dd3fc'
      : weather === 'volcano'
        ? '#1c1917'
        : baseTheme.rimColor;
  const rockColor =
    weather === 'volcano' ? '#18181b' : weather === 'blizzard' ? '#475569' : baseTheme.rockColor;
  const ringColor =
    weather === 'volcano'
      ? '#fb923c'
      : weather === 'blizzard'
        ? '#bae6fd'
        : weather === 'rain'
          ? '#64748b'
          : baseTheme.ringColor;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const island = islandGroupRef.current;
    const props = propsGroupRef.current;

    if (lavaRimMatRef.current) {
      lavaRimMatRef.current.emissiveIntensity = 1.65 + Math.sin(t * 2.8) * 0.45;
    }

    if (combatPhase === 'walking') {
      if (props) {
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
          <meshStandardMaterial
            color={groundColor}
            flatShading
            roughness={groundRoughness}
            metalness={groundMetalness}
          />
        </mesh>

        {/* Middle rim / earth layer */}
        <mesh position={[0, -0.95, 0]} receiveShadow>
          <cylinderGeometry args={[6.95, 5.8, 0.9, 10]} />
          <meshStandardMaterial color={rimColor} flatShading roughness={0.9} />
        </mesh>

        {/* Tapered rocky cone underside */}
        <mesh position={[0, -4.0, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[5.8, 5.2, 9]} />
          <meshStandardMaterial color={rockColor} flatShading roughness={0.95} />
        </mesh>

        {/* Secondary rocky underside clusters for richer diorama silhouette */}
        <mesh position={[-3.1, -2.5, -2.0]} rotation={[Math.PI + 0.12, 0.4, 0.08]}>
          <coneGeometry args={[1.9, 3.2, 6]} />
          <meshStandardMaterial color={rockColor} flatShading roughness={0.95} />
        </mesh>
        <mesh position={[3.2, -2.4, 1.8]} rotation={[Math.PI - 0.1, 1.1, -0.1]}>
          <coneGeometry args={[1.7, 2.9, 6]} />
          <meshStandardMaterial color={rockColor} flatShading roughness={0.95} />
        </mesh>

        {/* Subtle battle arena stone ring at y = 0.01 (radius 4.2, keeping r < 4.5 clear) */}
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[4.02, 4.25, 24]} />
          <meshStandardMaterial
            color={ringColor}
            emissive={weather === 'volcano' ? '#ea580c' : '#000000'}
            emissiveIntensity={weather === 'volcano' ? 0.65 : 0}
            flatShading
            roughness={weather === 'rain' ? 0.25 : 0.85}
            transparent
            opacity={0.7}
          />
        </mesh>

        {/* Rain weather: glossy rainwater puddles across the soaked ground */}
        {weather === 'rain' &&
          RAIN_PUDDLES.map((p, idx) => (
            <mesh key={`puddle_${idx}`} position={p.pos} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[p.radius, 12]} />
              <meshStandardMaterial
                color="#38bdf8"
                roughness={0.08}
                metalness={0.55}
                transparent
                opacity={0.42}
              />
            </mesh>
          ))}

        {/* Blizzard weather: frosted snow drifts along outer arena */}
        {weather === 'blizzard' &&
          SNOW_DRIFTS.map((d, idx) => (
            <mesh key={`snow_${idx}`} position={d.pos} scale={d.scale} receiveShadow>
              <dodecahedronGeometry args={[0.9, 0]} />
              <meshStandardMaterial color="#f8fafc" flatShading roughness={0.62} />
            </mesh>
          ))}

        {/* Volcano biome or weather: glowing lava rim moat & surface fissures */}
        {(weather === 'volcano' || biome === 'volcano') && (
          <group>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[6.15, 7.05, 18]} />
              <meshStandardMaterial
                ref={lavaRimMatRef}
                color="#f97316"
                emissive="#ea580c"
                emissiveIntensity={1.8}
                flatShading
                roughness={0.35}
              />
            </mesh>
            {LAVA_CRACKS.map((c, idx) => (
              <mesh key={`lava_${idx}`} position={c.pos} rotation={[-Math.PI / 2, 0, c.rotY]}>
                <planeGeometry args={[c.len, 0.24]} />
                <meshStandardMaterial
                  color="#fb923c"
                  emissive="#f97316"
                  emissiveIntensity={1.9}
                  roughness={0.3}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* Biome-specific outer-ring props (radius 4.9 ~ 6.6) */}
        <group ref={propsGroupRef}>
          {biome === 'forest' && <ForestProps weather={weather} />}
          {biome === 'desert' && <DesertProps />}
          {biome === 'icefield' && <IcefieldProps />}
          {biome === 'volcano' && <VolcanoProps />}
          {biome === 'ruins' && <RuinsProps />}
          {biome === 'sanctum' && <SanctumProps />}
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
