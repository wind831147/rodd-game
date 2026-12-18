import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, WeatherType } from '../../shared/types';
import { RainWeather, SunnyWeather, seededUnit } from './SunnyRainWeather3D';

// ==================== BLIZZARD ====================
interface SnowflakeSeed {
  x: number;
  z: number;
  yOffset: number;
  fallSpeed: number;
  driftX: number;
  swirlAmp: number;
  swirlFreq: number;
  phase: number;
  scale: number;
}

const SNOWFLAKE_COUNT = 85;
const SNOWFLAKE_SEEDS: SnowflakeSeed[] = Array.from({ length: SNOWFLAKE_COUNT }, (_, i) => ({
  x: (seededUnit(i * 5 + 21) - 0.5) * 20,
  z: (seededUnit(i * 5 + 22) - 0.5) * 17,
  yOffset: seededUnit(i * 5 + 23) * 11,
  fallSpeed: 2.4 + seededUnit(i * 5 + 24) * 2.1,
  driftX: 2.2 + seededUnit(i * 5 + 25) * 1.4,
  swirlAmp: 0.45 + seededUnit(i * 5 + 26) * 0.65,
  swirlFreq: 1.2 + seededUnit(i * 5 + 27) * 1.4,
  phase: seededUnit(i * 5 + 28) * Math.PI * 2,
  scale: 0.65 + seededUnit(i * 5 + 29) * 0.8,
}));

const AURORA_SEGMENTS = 14;
const AURORA_INDICES = Array.from({ length: AURORA_SEGMENTS }, (_, i) => i);

export function BlizzardWeather({ biome }: { biome: BiomeId }) {
  const snowMeshRef = useRef<THREE.InstancedMesh>(null);
  const ribbon1Refs = useRef<(THREE.Mesh | null)[]>([]);
  const ribbon2Refs = useRef<(THREE.Mesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const ribbon1Color = biome === 'desert' ? '#38bdf8' : '#34d399';
  const ribbon1Emissive = biome === 'desert' ? '#0ea5e9' : '#10b981';
  const ribbon2Color = biome === 'forest' ? '#22d3ee' : '#a855f7';
  const ribbon2Emissive = biome === 'forest' ? '#06b6d4' : '#7c3aed';

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // 85 swirling low-poly snowflakes drifting diagonally across the entire floating island
    const snowMesh = snowMeshRef.current;
    if (snowMesh) {
      const spanY = 11.0;
      const topY = 9.2;
      const spanX = 20.0;
      for (let i = 0; i < SNOWFLAKE_COUNT; i += 1) {
        const s = SNOWFLAKE_SEEDS[i];
        const fall = (t * s.fallSpeed + s.yOffset) % spanY;
        const y = topY - fall;
        const rawX = s.x + t * s.driftX + Math.sin(t * s.swirlFreq + s.phase) * s.swirlAmp;
        const wrappedX = ((((rawX + 10) % spanX) + spanX) % spanX) - 10;
        const z = s.z + Math.cos(t * s.swirlFreq * 0.8 + s.phase) * s.swirlAmp * 0.7;

        dummy.position.set(wrappedX, y, z);
        dummy.rotation.set(t * 1.4 + s.phase, t * 1.9 + s.phase * 0.7, t * 1.1);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        snowMesh.setMatrixAt(i, dummy.matrix);
      }
      snowMesh.instanceMatrix.needsUpdate = true;
    }

    // Undulating 3D Aurora Borealis ribbons high in the distant sky
    for (let i = 0; i < AURORA_SEGMENTS; i += 1) {
      const u = i / (AURORA_SEGMENTS - 1);
      const wave1 = Math.sin(t * 1.35 + i * 0.55);
      const wave2 = Math.cos(t * 1.1 + i * 0.48 + 1.4);

      const seg1 = ribbon1Refs.current[i];
      if (seg1) {
        const baseX = -5.5 + u * 27.0;
        const archY = 4.0 + Math.sin(u * Math.PI) * 1.15;
        seg1.position.set(baseX, archY + wave1 * 0.45, -24 + Math.sin(u * Math.PI * 2 + t * 0.5) * 1.6);
        seg1.rotation.set(0.08 * wave1, 0.25 * Math.cos(u * Math.PI * 2 + t * 0.5), 0.06 * wave2);
        seg1.scale.set(1, 0.82 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.9 + i * 0.7)), 1);
      }

      const seg2 = ribbon2Refs.current[i];
      if (seg2) {
        const baseX = -4.0 + u * 26.0;
        const archY = 4.75 + Math.sin(u * Math.PI) * 1.25;
        seg2.position.set(baseX, archY + wave2 * 0.5, -27.2 + Math.cos(u * Math.PI * 2 - t * 0.45) * 1.8);
        seg2.rotation.set(-0.07 * wave2, -0.22 * Math.sin(u * Math.PI * 2 - t * 0.45), -0.05 * wave1);
        seg2.scale.set(1, 0.78 + 0.38 * (0.5 + 0.5 * Math.cos(t * 1.7 + i * 0.6)), 1);
      }
    }
  });

  return (
    <group>
      {/* 2 glowing undulating 3D Aurora Borealis ribbons */}
      <group>
        {AURORA_INDICES.map((idx) => (
          <mesh
            key={`a1-${idx}`}
            ref={(el) => { ribbon1Refs.current[idx] = el; }}
            position={[-5.5 + (idx / (AURORA_SEGMENTS - 1)) * 27, 4.5, -24]}
          >
            <boxGeometry args={[2.15, 2.6, 0.14]} />
            <meshStandardMaterial
              color={ribbon1Color} emissive={ribbon1Emissive} emissiveIntensity={1.65}
              flatShading transparent opacity={0.56} depthWrite={false} fog={false}
            />
          </mesh>
        ))}

        {AURORA_INDICES.map((idx) => (
          <mesh
            key={`a2-${idx}`}
            ref={(el) => { ribbon2Refs.current[idx] = el; }}
            position={[-4.0 + (idx / (AURORA_SEGMENTS - 1)) * 26, 5.2, -27.2]}
          >
            <boxGeometry args={[2.1, 2.35, 0.14]} />
            <meshStandardMaterial
              color={ribbon2Color} emissive={ribbon2Emissive} emissiveIntensity={1.55}
              flatShading transparent opacity={0.48} depthWrite={false} fog={false}
            />
          </mesh>
        ))}
      </group>

      {/* 85 swirling low-poly snowflakes */}
      <instancedMesh ref={snowMeshRef} args={[undefined, undefined, SNOWFLAKE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.62} flatShading />
      </instancedMesh>
    </group>
  );
}

// ==================== VOLCANO ====================
interface SmokePuffSeed {
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
}

const SMOKE_PUFF_SEEDS: SmokePuffSeed[] = Array.from({ length: 10 }, (_, i) => ({
  phase: i / 10,
  speed: 0.24 + (i % 3) * 0.04,
  driftX: 0.9 + ((i * 7) % 5) * 0.35,
  driftZ: -0.6 + ((i * 5) % 4) * 0.35,
  baseScale: 0.95 + (i % 4) * 0.28,
}));

interface MagmaChunkSeed {
  phase: number;
  speed: number;
  angle: number;
  spread: number;
  height: number;
  scale: number;
}

const MAGMA_PLUME_SEEDS: MagmaChunkSeed[] = Array.from({ length: 8 }, (_, i) => ({
  phase: i / 8,
  speed: 0.9 + (i % 3) * 0.22,
  angle: (i / 8) * Math.PI * 2,
  spread: 0.8 + (i % 3) * 0.45,
  height: 2.3 + (i % 4) * 0.65,
  scale: 0.32 + (i % 3) * 0.14,
}));

interface EmberSeed {
  x: number;
  z: number;
  yOffset: number;
  riseSpeed: number;
  swirlAmp: number;
  swirlFreq: number;
  phase: number;
  scale: number;
}

const EMBER_HALF_COUNT = 40; // 40 bright gold-orange + 40 crimson-orange = 80 rising embers
const EMBER_GOLD_SEEDS: EmberSeed[] = Array.from({ length: EMBER_HALF_COUNT }, (_, i) => ({
  x: (seededUnit(i * 5 + 41) - 0.5) * 18,
  z: (seededUnit(i * 5 + 42) - 0.5) * 16,
  yOffset: seededUnit(i * 5 + 43) * 12,
  riseSpeed: 2.0 + seededUnit(i * 5 + 44) * 2.1,
  swirlAmp: 0.35 + seededUnit(i * 5 + 45) * 0.55,
  swirlFreq: 1.5 + seededUnit(i * 5 + 46) * 1.4,
  phase: seededUnit(i * 5 + 47) * Math.PI * 2,
  scale: 0.65 + seededUnit(i * 5 + 48) * 0.85,
}));

const EMBER_RED_SEEDS: EmberSeed[] = Array.from({ length: EMBER_HALF_COUNT }, (_, i) => ({
  x: (seededUnit(i * 5 + 91) - 0.5) * 18,
  z: (seededUnit(i * 5 + 92) - 0.5) * 16,
  yOffset: seededUnit(i * 5 + 93) * 12,
  riseSpeed: 1.8 + seededUnit(i * 5 + 94) * 2.2,
  swirlAmp: 0.4 + seededUnit(i * 5 + 95) * 0.5,
  swirlFreq: 1.4 + seededUnit(i * 5 + 96) * 1.6,
  phase: seededUnit(i * 5 + 97) * Math.PI * 2,
  scale: 0.6 + seededUnit(i * 5 + 98) * 0.8,
}));

export function VolcanoWeather({ biome }: { biome: BiomeId }) {
  const craterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const craterLightRef = useRef<THREE.PointLight>(null);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const smokeMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const magmaRefs = useRef<(THREE.Mesh | null)[]>([]);
  const emberGoldRef = useRef<THREE.InstancedMesh>(null);
  const emberRedRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const rockColor = biome === 'icefield' ? '#1e293b' : '#292524';
  const rockDark = biome === 'icefield' ? '#0f172a' : '#1c1917';

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // Pulsing lava crater glow
    const craterPulse = 2.0 + Math.sin(t * 4.5) * 0.55 + Math.cos(t * 7.8) * 0.25;
    if (craterMatRef.current) craterMatRef.current.emissiveIntensity = craterPulse;
    if (craterLightRef.current) craterLightRef.current.intensity = 10 + Math.sin(t * 5.2) * 3.5;

    // Rising dark smoke puffs from crater
    for (let i = 0; i < SMOKE_PUFF_SEEDS.length; i += 1) {
      const s = SMOKE_PUFF_SEEDS[i];
      const cycle = (t * s.speed + s.phase) % 1;
      const mesh = smokeRefs.current[i];
      const mat = smokeMatRefs.current[i];
      if (mesh) {
        mesh.position.set(
          Math.sin(cycle * Math.PI * 2 + i) * 0.45 + s.driftX * cycle * 2.2,
          8.9 + cycle * 6.2,
          s.driftZ * cycle * 1.8,
        );
        mesh.scale.setScalar(s.baseScale * (0.55 + cycle * 1.45));
        mesh.rotation.set(cycle * 1.8 + i, cycle * 2.1, 0);
      }
      if (mat) mat.opacity = Math.sin(cycle * Math.PI) * 0.76;
    }

    // Erupting glowing magma plume arching out of the crater
    for (let i = 0; i < MAGMA_PLUME_SEEDS.length; i += 1) {
      const m = MAGMA_PLUME_SEEDS[i];
      const cycle = (t * m.speed + m.phase) % 1;
      const mesh = magmaRefs.current[i];
      if (mesh) {
        const arcY = 4 * cycle * (1 - cycle) * m.height;
        mesh.position.set(
          Math.cos(m.angle) * m.spread * cycle * 2.0,
          8.65 + arcY,
          Math.sin(m.angle) * m.spread * cycle * 2.0,
        );
        mesh.rotation.set(t * 4 + i, t * 3 + i, 0);
        mesh.scale.setScalar(m.scale * (0.35 + Math.sin(cycle * Math.PI) * 0.95));
      }
    }

    // 80 rising glowing fiery lava embers floating up from beneath the island
    const spanY = 12.2;
    const baseY = -3.8;
    const goldMesh = emberGoldRef.current;
    if (goldMesh) {
      for (let i = 0; i < EMBER_HALF_COUNT; i += 1) {
        const e = EMBER_GOLD_SEEDS[i];
        const rise = (t * e.riseSpeed + e.yOffset) % spanY;
        const fade = Math.sin((rise / spanY) * Math.PI);
        dummy.position.set(
          e.x + Math.sin(t * e.swirlFreq + e.phase) * e.swirlAmp,
          baseY + rise,
          e.z + Math.cos(t * e.swirlFreq * 0.85 + e.phase) * e.swirlAmp,
        );
        dummy.rotation.set(t * 2.4 + e.phase, t * 1.8 + e.phase, 0);
        dummy.scale.setScalar(Math.max(0.01, e.scale * (0.4 + fade * 0.8)));
        dummy.updateMatrix();
        goldMesh.setMatrixAt(i, dummy.matrix);
      }
      goldMesh.instanceMatrix.needsUpdate = true;
    }

    const redMesh = emberRedRef.current;
    if (redMesh) {
      for (let i = 0; i < EMBER_HALF_COUNT; i += 1) {
        const e = EMBER_RED_SEEDS[i];
        const rise = (t * e.riseSpeed + e.yOffset) % spanY;
        const fade = Math.sin((rise / spanY) * Math.PI);
        dummy.position.set(
          e.x + Math.cos(t * e.swirlFreq + e.phase) * e.swirlAmp,
          baseY + rise,
          e.z + Math.sin(t * e.swirlFreq * 0.9 + e.phase) * e.swirlAmp,
        );
        dummy.rotation.set(t * 2.1 + e.phase, t * 2.6 + e.phase, 0);
        dummy.scale.setScalar(Math.max(0.01, e.scale * (0.4 + fade * 0.8)));
        dummy.updateMatrix();
        redMesh.setMatrixAt(i, dummy.matrix);
      }
      redMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Dramatic distant erupting Low-Poly Volcano cone framed directly behind the island */}
      <group position={[6.2, -5.2, -22.5]}>
        {/* Main faceted dark volcanic cone (base y = -5.2, crater rim y = +3.6) */}
        <mesh position={[0, 4.4, 0]}>
          <cylinderGeometry args={[2.0, 8.2, 8.8, 9]} />
          <meshStandardMaterial color={rockColor} flatShading roughness={0.95} />
        </mesh>

        {/* Jagged caldera rim ridges */}
        <mesh position={[-1.4, 8.75, 0.8]} rotation={[0.1, 0.4, 0.2]}>
          <coneGeometry args={[0.95, 1.4, 5]} />
          <meshStandardMaterial color={rockDark} flatShading roughness={0.95} />
        </mesh>
        <mesh position={[1.5, 8.7, 0.4]} rotation={[-0.1, 0.9, -0.22]}>
          <coneGeometry args={[1.05, 1.5, 5]} />
          <meshStandardMaterial color={rockDark} flatShading roughness={0.95} />
        </mesh>

        {/* Glowing molten lava fissures streaming down the front cone slope */}
        <group rotation={[0, -0.1, 0]}>
          <mesh position={[0, 4.7, 4.92]} rotation={[-0.61, 0, 0]}>
            <boxGeometry args={[0.42, 7.6, 0.24]} />
            <meshStandardMaterial color="#fb923c" emissive="#ef4444" emissiveIntensity={2.1} flatShading fog={false} />
          </mesh>
        </group>
        <group rotation={[0, 0.36, 0]}>
          <mesh position={[0, 4.6, 4.98]} rotation={[-0.61, 0, 0]}>
            <boxGeometry args={[0.32, 6.8, 0.22]} />
            <meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={2.0} flatShading fog={false} />
          </mesh>
        </group>
        <group rotation={[0, -0.52, 0]}>
          <mesh position={[0, 4.5, 5.04]} rotation={[-0.61, 0, 0]}>
            <boxGeometry args={[0.3, 6.4, 0.2]} />
            <meshStandardMaterial color="#f97316" emissive="#dc2626" emissiveIntensity={1.9} flatShading fog={false} />
          </mesh>
        </group>

        {/* Glowing lava crater lake */}
        <mesh position={[0, 8.62, 0]}>
          <cylinderGeometry args={[1.85, 1.35, 0.5, 8]} />
          <meshStandardMaterial
            ref={craterMatRef} color="#fef08a" emissive="#f97316" emissiveIntensity={2.3} flatShading fog={false}
          />
        </mesh>

        {/* Pulsing crater glow light */}
        <pointLight ref={craterLightRef} position={[0, 9.6, 1.5]} color="#f97316" intensity={11} distance={34} />

        {/* Erupting magma plume chunks */}
        {MAGMA_PLUME_SEEDS.map((_, idx) => (
          <mesh key={`magma-${idx}`} ref={(el) => { magmaRefs.current[idx] = el; }} position={[0, 9.0, 0]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#fde047' : '#fb923c'}
              emissive={idx % 2 === 0 ? '#f97316' : '#ef4444'}
              emissiveIntensity={2.3} flatShading fog={false}
            />
          </mesh>
        ))}

        {/* Rising dark smoke & ash puffs */}
        {SMOKE_PUFF_SEEDS.map((_, idx) => (
          <mesh key={`smoke-${idx}`} ref={(el) => { smokeRefs.current[idx] = el; }} position={[0, 9.2, 0]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => { smokeMatRefs.current[idx] = el; }}
              color="#27272a" emissive="#7c2d12" emissiveIntensity={0.45}
              flatShading transparent opacity={0.7} depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Secondary flanking volcanic ridges for wide horizon silhouette */}
      <mesh position={[-4.2, -1.8, -24.5]}>
        <coneGeometry args={[6.4, 7.6, 7]} />
        <meshStandardMaterial color={rockDark} flatShading roughness={0.95} />
      </mesh>
      <mesh position={[17.2, -2.0, -24.0]}>
        <coneGeometry args={[6.0, 7.2, 7]} />
        <meshStandardMaterial color={rockDark} flatShading roughness={0.95} />
      </mesh>

      {/* 80 rising glowing fiery lava embers (40 gold-orange + 40 crimson-orange) */}
      <instancedMesh ref={emberGoldRef} args={[undefined, undefined, EMBER_HALF_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.095, 0]} />
        <meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={2.2} flatShading fog={false} />
      </instancedMesh>
      <instancedMesh ref={emberRedRef} args={[undefined, undefined, EMBER_HALF_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.082, 0]} />
        <meshStandardMaterial color="#fb923c" emissive="#ef4444" emissiveIntensity={2.1} flatShading fog={false} />
      </instancedMesh>
    </group>
  );
}

export function WeatherSystem({ weather, biome }: { weather: WeatherType; biome: BiomeId }) {
  switch (weather) {
    case 'sunny':
      return <SunnyWeather biome={biome} />;
    case 'rain':
      return <RainWeather biome={biome} />;
    case 'blizzard':
      return <BlizzardWeather biome={biome} />;
    case 'volcano':
      return <VolcanoWeather biome={biome} />;
  }
}
