import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, WeatherType } from '../../game/types';

export interface SkyConfig {
  bg: string;
  fog: string;
  dirColor: string;
  dirIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}

const SKY_MATRIX: Record<WeatherType, Record<BiomeId, SkyConfig>> = {
  sunny: {
    forest: {
      bg: '#68cbff',
      fog: '#b2e4ff',
      dirColor: '#fff8e7',
      dirIntensity: 1.75,
      hemiSky: '#bae6fd',
      hemiGround: '#3f6212',
      hemiIntensity: 0.95,
    },
    desert: {
      bg: '#f7c24e',
      fog: '#fde68a',
      dirColor: '#fef08a',
      dirIntensity: 1.85,
      hemiSky: '#fef3c7',
      hemiGround: '#9a3412',
      hemiIntensity: 0.9,
    },
    icefield: {
      bg: '#74bdff',
      fog: '#d4ecff',
      dirColor: '#e0f2fe',
      dirIntensity: 1.6,
      hemiSky: '#e0f2fe',
      hemiGround: '#1e3a8a',
      hemiIntensity: 0.98,
    },
  },
  rain: {
    forest: {
      bg: '#384e68',
      fog: '#516c88',
      dirColor: '#cbd5e1',
      dirIntensity: 1.05,
      hemiSky: '#94a3b8',
      hemiGround: '#1e3a2f',
      hemiIntensity: 0.85,
    },
    desert: {
      bg: '#4d5568',
      fog: '#687387',
      dirColor: '#e2e8f0',
      dirIntensity: 1.08,
      hemiSky: '#94a3b8',
      hemiGround: '#451a03',
      hemiIntensity: 0.85,
    },
    icefield: {
      bg: '#2f4966',
      fog: '#496889',
      dirColor: '#bae6fd',
      dirIntensity: 1.02,
      hemiSky: '#7dd3fc',
      hemiGround: '#1e293b',
      hemiIntensity: 0.88,
    },
  },
  blizzard: {
    forest: {
      bg: '#32547c',
      fog: '#89bceb',
      dirColor: '#e0f2fe',
      dirIntensity: 1.2,
      hemiSky: '#bae6fd',
      hemiGround: '#1e3a5f',
      hemiIntensity: 0.95,
    },
    desert: {
      bg: '#3f5f85',
      fog: '#99c4ea',
      dirColor: '#e0f2fe',
      dirIntensity: 1.22,
      hemiSky: '#cfe8ff',
      hemiGround: '#475569',
      hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#264674',
      fog: '#78b2e8',
      dirColor: '#dbeafe',
      dirIntensity: 1.2,
      hemiSky: '#bae6fd',
      hemiGround: '#1e3a8a',
      hemiIntensity: 0.98,
    },
  },
  volcano: {
    forest: {
      bg: '#7d2612',
      fog: '#c94312',
      dirColor: '#fdba74',
      dirIntensity: 1.65,
      hemiSky: '#fb923c',
      hemiGround: '#450a0a',
      hemiIntensity: 0.92,
    },
    desert: {
      bg: '#8c2a0e',
      fog: '#de4d10',
      dirColor: '#fde047',
      dirIntensity: 1.78,
      hemiSky: '#fb923c',
      hemiGround: '#451a03',
      hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#6d2229',
      fog: '#bd3930',
      dirColor: '#fed7aa',
      dirIntensity: 1.58,
      hemiSky: '#f97316',
      hemiGround: '#3b0764',
      hemiIntensity: 0.9,
    },
  },
};

export function getSkyConfig(biome: BiomeId, weather: WeatherType): SkyConfig {
  return SKY_MATRIX[weather][biome];
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ==================== SUNNY ====================
interface SunMoteSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  scale: number;
}

const SUN_MOTE_COUNT = 22;
const SUN_MOTE_SEEDS: SunMoteSeed[] = Array.from({ length: SUN_MOTE_COUNT }, (_, i) => ({
  x: (seededUnit(i * 3 + 1) - 0.5) * 14,
  y: 0.6 + seededUnit(i * 3 + 2) * 5.2,
  z: (seededUnit(i * 3 + 3) - 0.5) * 12,
  speed: 0.45 + seededUnit(i * 5 + 4) * 0.55,
  phase: seededUnit(i * 7 + 5) * Math.PI * 2,
  scale: 0.045 + seededUnit(i * 9 + 6) * 0.04,
}));

const INNER_RAY_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const OUTER_RAY_ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);

function SunnyWeather({ biome }: { biome: BiomeId }) {
  const sunCoreRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Group>(null);
  const motesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const sunCoreColor = biome === 'desert' ? '#fef08a' : biome === 'icefield' ? '#fffbeb' : '#fde047';
  const sunRingColor = biome === 'desert' ? '#fb923c' : biome === 'icefield' ? '#fde68a' : '#facc15';

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (sunCoreRef.current) {
      sunCoreRef.current.rotation.y += delta * 0.35;
      sunCoreRef.current.rotation.x += delta * 0.2;
      const pulse = 1 + Math.sin(t * 2.4) * 0.045;
      sunCoreRef.current.scale.setScalar(pulse);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += delta * 0.48;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= delta * 0.28;
      const haloPulse = 1 + Math.cos(t * 1.9) * 0.04;
      outerRingRef.current.scale.setScalar(haloPulse);
    }

    const motes = motesRef.current;
    if (motes) {
      for (let i = 0; i < SUN_MOTE_COUNT; i += 1) {
        const s = SUN_MOTE_SEEDS[i];
        dummy.position.set(
          s.x + Math.sin(t * s.speed + s.phase) * 0.55,
          s.y + Math.cos(t * s.speed * 0.8 + s.phase) * 0.38,
          s.z + Math.sin(t * s.speed * 0.6 + s.phase * 1.3) * 0.45,
        );
        dummy.rotation.set(t * 0.8 + s.phase, t * 0.6 + s.phase, 0);
        const shimmer = s.scale * (0.7 + 0.45 * Math.sin(t * 3.0 + s.phase));
        dummy.scale.setScalar(shimmer);
        dummy.updateMatrix();
        motes.setMatrixAt(i, dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Large glowing Low-Poly 3D Sun positioned in upper-right distant sky, angled toward camera */}
      <group position={[15.8, 4.3, -22]} rotation={[0.06, -0.56, 0]}>
        <mesh ref={sunCoreRef}>
          <icosahedronGeometry args={[1.95, 0]} />
          <meshStandardMaterial
            color={sunCoreColor}
            emissive="#facc15"
            emissiveIntensity={1.95}
            flatShading
            fog={false}
          />
        </mesh>

        {/* Inner rotating faceted golden sunbeam ring */}
        <group ref={innerRingRef}>
          <mesh>
            <torusGeometry args={[2.68, 0.14, 5, 16]} />
            <meshStandardMaterial
              color={sunRingColor}
              emissive="#f59e0b"
              emissiveIntensity={1.65}
              flatShading
              transparent
              opacity={0.92}
              fog={false}
            />
          </mesh>
          {INNER_RAY_ANGLES.map((angle, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(angle) * 3.18, Math.sin(angle) * 3.18, 0]}
              rotation={[0, 0, angle - Math.PI / 2]}
            >
              <coneGeometry args={[0.34, 1.05, 4]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={1.7}
                flatShading
                fog={false}
              />
            </mesh>
          ))}
        </group>

        {/* Outer counter-rotating sunbeam corona ring */}
        <group ref={outerRingRef}>
          <mesh>
            <torusGeometry args={[3.72, 0.09, 5, 20]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fbbf24"
              emissiveIntensity={1.45}
              flatShading
              transparent
              opacity={0.72}
              fog={false}
            />
          </mesh>
          {OUTER_RAY_ANGLES.map((angle, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(angle) * 4.28, Math.sin(angle) * 4.28, 0]}
              rotation={[0, 0, angle - Math.PI / 2]}
            >
              <coneGeometry args={[0.2, 0.78, 4]} />
              <meshStandardMaterial
                color="#fde047"
                emissive="#f59e0b"
                emissiveIntensity={1.5}
                flatShading
                transparent
                opacity={0.8}
                fog={false}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Warm drifting sunlit dust motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, SUN_MOTE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#fef9c3"
          emissive="#fde047"
          emissiveIntensity={1.5}
          flatShading
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

// ==================== RAIN ====================
interface StormCloudSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
  speed: number;
  phase: number;
}

const STORM_CLOUDS: StormCloudSpec[] = [
  // Overhead arena storm clouds (y = 7..9)
  { x: -3.2, y: 7.4, z: -2.5, scale: 1.55, speed: 0.35, phase: 0.2 },
  { x: 3.4, y: 8.1, z: -1.8, scale: 1.7, speed: 0.28, phase: 1.6 },
  { x: 0.2, y: 8.6, z: 2.2, scale: 1.45, speed: 0.32, phase: 3.1 },
  // Looming upper-sky storm cloud bank visible in default camera view
  { x: 3.0, y: 4.9, z: -14.5, scale: 2.1, speed: 0.24, phase: 0.7 },
  { x: 10.2, y: 5.1, z: -16.5, scale: 2.45, speed: 0.2, phase: 2.3 },
  { x: 17.0, y: 4.7, z: -15.5, scale: 2.0, speed: 0.26, phase: 4.2 },
  { x: -3.5, y: 5.3, z: -15.0, scale: 1.85, speed: 0.22, phase: 5.0 },
];

interface RaindropSeed {
  x: number;
  z: number;
  yOffset: number;
  speed: number;
  scaleY: number;
}

const RAINDROP_COUNT = 85;
const RAINDROP_SEEDS: RaindropSeed[] = Array.from({ length: RAINDROP_COUNT }, (_, i) => ({
  x: (seededUnit(i * 4 + 11) - 0.5) * 18,
  z: (seededUnit(i * 4 + 12) - 0.5) * 16.5,
  yOffset: seededUnit(i * 4 + 13) * 13,
  speed: 19 + seededUnit(i * 4 + 14) * 6.5,
  scaleY: 0.85 + seededUnit(i * 4 + 15) * 0.45,
}));

function RainWeather({ biome }: { biome: BiomeId }) {
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);
  const cloudRefs = useRef<(THREE.Group | null)[]>([]);
  const lightningLightRef = useRef<THREE.PointLight>(null);
  const boltGroupRef = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const cloudPrimary = biome === 'desert' ? '#3f3f46' : '#334155';
  const cloudDark = biome === 'desert' ? '#27272a' : '#1e293b';
  const dropColor = biome === 'desert' ? '#cbd5e1' : '#bae6fd';

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // 85 falling slanted 3D raindrop streaks
    const rainMesh = rainMeshRef.current;
    if (rainMesh) {
      const spanY = 13.0;
      const topY = 10.5;
      for (let i = 0; i < RAINDROP_COUNT; i += 1) {
        const d = RAINDROP_SEEDS[i];
        const fall = (t * d.speed + d.yOffset) % spanY;
        const y = topY - fall;
        const slantX = -fall * 0.16;
        dummy.position.set(d.x + slantX, y, d.z);
        dummy.rotation.set(0, 0, -0.16);
        dummy.scale.set(1, d.scaleY, 1);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Slow ominous cloud drift
    for (let i = 0; i < STORM_CLOUDS.length; i += 1) {
      const cloud = cloudRefs.current[i];
      if (!cloud) continue;
      const cfg = STORM_CLOUDS[i];
      cloud.position.x = cfg.x + Math.sin(t * cfg.speed + cfg.phase) * 1.15;
      cloud.position.y = cfg.y + Math.cos(t * cfg.speed * 0.7 + cfg.phase) * 0.18;
    }

    // Periodic dramatic lightning flash every ~4.5s
    const cycle = t % 4.5;
    let flashIntensity = 0;
    let showBolt = false;
    if (cycle < 0.1) {
      flashIntensity = 26 * (1 - cycle / 0.1);
      showBolt = true;
    } else if (cycle > 0.15 && cycle < 0.27) {
      const p = (cycle - 0.15) / 0.12;
      flashIntensity = 20 * Math.sin(p * Math.PI);
      showBolt = true;
    } else if (cycle >= 0.27 && cycle < 0.42) {
      flashIntensity = 5 * (1 - (cycle - 0.27) / 0.15);
    }

    if (lightningLightRef.current) {
      lightningLightRef.current.intensity = flashIntensity;
    }
    if (boltGroupRef.current) {
      boltGroupRef.current.visible = showBolt;
      if (showBolt) {
        const boltSlot = Math.floor(t / 4.5) % 3;
        boltGroupRef.current.position.x = boltSlot === 0 ? 5.5 : boltSlot === 1 ? 11.5 : 1.5;
      }
    }
  });

  return (
    <group>
      {/* Periodic dramatic lightning pointLight spike */}
      <pointLight
        ref={lightningLightRef}
        position={[3.5, 9.5, -5.5]}
        color="#e0f2fe"
        intensity={0}
        distance={52}
      />

      {/* Jagged low-poly 3D lightning bolt in distant sky during flash spikes */}
      <group ref={boltGroupRef} position={[8.5, 2.5, -15.5]} visible={false}>
        <mesh position={[0, 1.8, 0]} rotation={[0, 0, -0.32]}>
          <boxGeometry args={[0.24, 2.2, 0.24]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#bae6fd"
            emissiveIntensity={3.2}
            flatShading
            fog={false}
          />
        </mesh>
        <mesh position={[0.38, 0.1, 0]} rotation={[0, 0, 0.42]}>
          <boxGeometry args={[0.2, 1.9, 0.2]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#7dd3fc"
            emissiveIntensity={3.0}
            flatShading
            fog={false}
          />
        </mesh>
        <mesh position={[-0.08, -1.5, 0]} rotation={[0, 0, -0.28]}>
          <boxGeometry args={[0.16, 2.1, 0.16]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={2.8}
            flatShading
            fog={false}
          />
        </mesh>
      </group>

      {/* Low-poly dark storm clouds */}
      {STORM_CLOUDS.map((cfg, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cloudRefs.current[idx] = el;
          }}
          position={[cfg.x, cfg.y, cfg.z]}
          scale={cfg.scale}
        >
          <mesh position={[0, 0, 0]}>
            <dodecahedronGeometry args={[1.25, 0]} />
            <meshStandardMaterial color={cloudPrimary} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[1.15, -0.18, 0.25]}>
            <dodecahedronGeometry args={[0.92, 0]} />
            <meshStandardMaterial color={cloudDark} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[-1.15, -0.15, -0.15]}>
            <dodecahedronGeometry args={[0.98, 0]} />
            <meshStandardMaterial color={cloudDark} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[0.2, 0.42, -0.2]}>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#475569" flatShading roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* 85 falling slanted 3D raindrop streaks */}
      <instancedMesh ref={rainMeshRef} args={[undefined, undefined, RAINDROP_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.03, 0.75, 0.03]} />
        <meshStandardMaterial
          color={dropColor}
          emissive="#7dd3fc"
          emissiveIntensity={0.65}
          flatShading
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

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

function BlizzardWeather({ biome }: { biome: BiomeId }) {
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
            ref={(el) => {
              ribbon1Refs.current[idx] = el;
            }}
            position={[-5.5 + (idx / (AURORA_SEGMENTS - 1)) * 27, 4.5, -24]}
          >
            <boxGeometry args={[2.15, 2.6, 0.14]} />
            <meshStandardMaterial
              color={ribbon1Color}
              emissive={ribbon1Emissive}
              emissiveIntensity={1.65}
              flatShading
              transparent
              opacity={0.56}
              depthWrite={false}
              fog={false}
            />
          </mesh>
        ))}

        {AURORA_INDICES.map((idx) => (
          <mesh
            key={`a2-${idx}`}
            ref={(el) => {
              ribbon2Refs.current[idx] = el;
            }}
            position={[-4.0 + (idx / (AURORA_SEGMENTS - 1)) * 26, 5.2, -27.2]}
          >
            <boxGeometry args={[2.1, 2.35, 0.14]} />
            <meshStandardMaterial
              color={ribbon2Color}
              emissive={ribbon2Emissive}
              emissiveIntensity={1.55}
              flatShading
              transparent
              opacity={0.48}
              depthWrite={false}
              fog={false}
            />
          </mesh>
        ))}
      </group>

      {/* 85 swirling low-poly snowflakes */}
      <instancedMesh ref={snowMeshRef} args={[undefined, undefined, SNOWFLAKE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#bae6fd"
          emissiveIntensity={0.62}
          flatShading
        />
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

function VolcanoWeather({ biome }: { biome: BiomeId }) {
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
    if (craterMatRef.current) {
      craterMatRef.current.emissiveIntensity = craterPulse;
    }
    if (craterLightRef.current) {
      craterLightRef.current.intensity = 10 + Math.sin(t * 5.2) * 3.5;
    }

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
        const sc = s.baseScale * (0.55 + cycle * 1.45);
        mesh.scale.setScalar(sc);
        mesh.rotation.set(cycle * 1.8 + i, cycle * 2.1, 0);
      }
      if (mat) {
        mat.opacity = Math.sin(cycle * Math.PI) * 0.76;
      }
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
        const sc = m.scale * (0.35 + Math.sin(cycle * Math.PI) * 0.95);
        mesh.scale.setScalar(sc);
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
        const y = baseY + rise;
        const x = e.x + Math.sin(t * e.swirlFreq + e.phase) * e.swirlAmp;
        const z = e.z + Math.cos(t * e.swirlFreq * 0.85 + e.phase) * e.swirlAmp;
        const fade = Math.sin((rise / spanY) * Math.PI);
        dummy.position.set(x, y, z);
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
        const y = baseY + rise;
        const x = e.x + Math.cos(t * e.swirlFreq + e.phase) * e.swirlAmp;
        const z = e.z + Math.sin(t * e.swirlFreq * 0.9 + e.phase) * e.swirlAmp;
        const fade = Math.sin((rise / spanY) * Math.PI);
        dummy.position.set(x, y, z);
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
            <meshStandardMaterial
              color="#fb923c"
              emissive="#ef4444"
              emissiveIntensity={2.1}
              flatShading
              fog={false}
            />
          </mesh>
        </group>
        <group rotation={[0, 0.36, 0]}>
          <mesh position={[0, 4.6, 4.98]} rotation={[-0.61, 0, 0]}>
            <boxGeometry args={[0.32, 6.8, 0.22]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f97316"
              emissiveIntensity={2.0}
              flatShading
              fog={false}
            />
          </mesh>
        </group>
        <group rotation={[0, -0.52, 0]}>
          <mesh position={[0, 4.5, 5.04]} rotation={[-0.61, 0, 0]}>
            <boxGeometry args={[0.3, 6.4, 0.2]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#dc2626"
              emissiveIntensity={1.9}
              flatShading
              fog={false}
            />
          </mesh>
        </group>

        {/* Glowing lava crater lake */}
        <mesh position={[0, 8.62, 0]}>
          <cylinderGeometry args={[1.85, 1.35, 0.5, 8]} />
          <meshStandardMaterial
            ref={craterMatRef}
            color="#fef08a"
            emissive="#f97316"
            emissiveIntensity={2.3}
            flatShading
            fog={false}
          />
        </mesh>

        {/* Pulsing crater glow light */}
        <pointLight ref={craterLightRef} position={[0, 9.6, 1.5]} color="#f97316" intensity={11} distance={34} />

        {/* Erupting magma plume chunks */}
        {MAGMA_PLUME_SEEDS.map((_, idx) => (
          <mesh
            key={`magma-${idx}`}
            ref={(el) => {
              magmaRefs.current[idx] = el;
            }}
            position={[0, 9.0, 0]}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#fde047' : '#fb923c'}
              emissive={idx % 2 === 0 ? '#f97316' : '#ef4444'}
              emissiveIntensity={2.3}
              flatShading
              fog={false}
            />
          </mesh>
        ))}

        {/* Rising dark smoke & ash puffs */}
        {SMOKE_PUFF_SEEDS.map((_, idx) => (
          <mesh
            key={`smoke-${idx}`}
            ref={(el) => {
              smokeRefs.current[idx] = el;
            }}
            position={[0, 9.2, 0]}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                smokeMatRefs.current[idx] = el;
              }}
              color="#27272a"
              emissive="#7c2d12"
              emissiveIntensity={0.45}
              flatShading
              transparent
              opacity={0.7}
              depthWrite={false}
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
        <meshStandardMaterial
          color="#fde047"
          emissive="#f97316"
          emissiveIntensity={2.2}
          flatShading
          fog={false}
        />
      </instancedMesh>
      <instancedMesh ref={emberRedRef} args={[undefined, undefined, EMBER_HALF_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[0.082, 0]} />
        <meshStandardMaterial
          color="#fb923c"
          emissive="#ef4444"
          emissiveIntensity={2.1}
          flatShading
          fog={false}
        />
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
