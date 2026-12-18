import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, WeatherType } from '../../shared/types';

export interface SkyConfig {
  bg: string;
  fog: string;
  dirColor: string;
  dirIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}

export const SKY_MATRIX: Record<WeatherType, Record<BiomeId, SkyConfig>> = {
  sunny: {
    forest: {
      bg: '#68cbff', fog: '#b2e4ff', dirColor: '#fff8e7', dirIntensity: 1.75,
      hemiSky: '#bae6fd', hemiGround: '#3f6212', hemiIntensity: 0.95,
    },
    desert: {
      bg: '#f7c24e', fog: '#fde68a', dirColor: '#fef08a', dirIntensity: 1.85,
      hemiSky: '#fef3c7', hemiGround: '#9a3412', hemiIntensity: 0.9,
    },
    icefield: {
      bg: '#74bdff', fog: '#d4ecff', dirColor: '#e0f2fe', dirIntensity: 1.6,
      hemiSky: '#e0f2fe', hemiGround: '#1e3a8a', hemiIntensity: 0.98,
    },
  },
  rain: {
    forest: {
      bg: '#384e68', fog: '#516c88', dirColor: '#cbd5e1', dirIntensity: 1.05,
      hemiSky: '#94a3b8', hemiGround: '#1e3a2f', hemiIntensity: 0.85,
    },
    desert: {
      bg: '#4d5568', fog: '#687387', dirColor: '#e2e8f0', dirIntensity: 1.08,
      hemiSky: '#94a3b8', hemiGround: '#451a03', hemiIntensity: 0.85,
    },
    icefield: {
      bg: '#2f4966', fog: '#496889', dirColor: '#bae6fd', dirIntensity: 1.02,
      hemiSky: '#7dd3fc', hemiGround: '#1e293b', hemiIntensity: 0.88,
    },
  },
  blizzard: {
    forest: {
      bg: '#32547c', fog: '#89bceb', dirColor: '#e0f2fe', dirIntensity: 1.2,
      hemiSky: '#bae6fd', hemiGround: '#1e3a5f', hemiIntensity: 0.95,
    },
    desert: {
      bg: '#3f5f85', fog: '#99c4ea', dirColor: '#e0f2fe', dirIntensity: 1.22,
      hemiSky: '#cfe8ff', hemiGround: '#475569', hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#264674', fog: '#78b2e8', dirColor: '#dbeafe', dirIntensity: 1.2,
      hemiSky: '#bae6fd', hemiGround: '#1e3a8a', hemiIntensity: 0.98,
    },
  },
  volcano: {
    forest: {
      bg: '#7d2612', fog: '#c94312', dirColor: '#fdba74', dirIntensity: 1.65,
      hemiSky: '#fb923c', hemiGround: '#450a0a', hemiIntensity: 0.92,
    },
    desert: {
      bg: '#8c2a0e', fog: '#de4d10', dirColor: '#fde047', dirIntensity: 1.78,
      hemiSky: '#fb923c', hemiGround: '#451a03', hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#6d2229', fog: '#bd3930', dirColor: '#fed7aa', dirIntensity: 1.58,
      hemiSky: '#f97316', hemiGround: '#3b0764', hemiIntensity: 0.9,
    },
  },
};

export function getSkyConfig(biome: BiomeId, weather: WeatherType): SkyConfig {
  return SKY_MATRIX[weather][biome];
}

export function seededUnit(seed: number): number {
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

export function SunnyWeather({ biome }: { biome: BiomeId }) {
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
      sunCoreRef.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.045);
    }
    if (innerRingRef.current) innerRingRef.current.rotation.z += delta * 0.48;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= delta * 0.28;
      outerRingRef.current.scale.setScalar(1 + Math.cos(t * 1.9) * 0.04);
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
        dummy.scale.setScalar(s.scale * (0.7 + 0.45 * Math.sin(t * 3.0 + s.phase)));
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
            color={sunCoreColor} emissive="#facc15" emissiveIntensity={1.95} flatShading fog={false}
          />
        </mesh>

        {/* Inner rotating faceted golden sunbeam ring */}
        <group ref={innerRingRef}>
          <mesh>
            <torusGeometry args={[2.68, 0.14, 5, 16]} />
            <meshStandardMaterial
              color={sunRingColor} emissive="#f59e0b" emissiveIntensity={1.65}
              flatShading transparent opacity={0.92} fog={false}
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
                color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.7} flatShading fog={false}
              />
            </mesh>
          ))}
        </group>

        {/* Outer counter-rotating sunbeam corona ring */}
        <group ref={outerRingRef}>
          <mesh>
            <torusGeometry args={[3.72, 0.09, 5, 20]} />
            <meshStandardMaterial
              color="#fef9c3" emissive="#fbbf24" emissiveIntensity={1.45}
              flatShading transparent opacity={0.72} fog={false}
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
                color="#fde047" emissive="#f59e0b" emissiveIntensity={1.5}
                flatShading transparent opacity={0.8} fog={false}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Warm drifting sunlit dust motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, SUN_MOTE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#fef9c3" emissive="#fde047" emissiveIntensity={1.5}
          flatShading transparent opacity={0.78} depthWrite={false}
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

export function RainWeather({ biome }: { biome: BiomeId }) {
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

    if (lightningLightRef.current) lightningLightRef.current.intensity = flashIntensity;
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
        ref={lightningLightRef} position={[3.5, 9.5, -5.5]}
        color="#e0f2fe" intensity={0} distance={52}
      />

      {/* Jagged low-poly 3D lightning bolt in distant sky during flash spikes */}
      <group ref={boltGroupRef} position={[8.5, 2.5, -15.5]} visible={false}>
        <mesh position={[0, 1.8, 0]} rotation={[0, 0, -0.32]}>
          <boxGeometry args={[0.24, 2.2, 0.24]} />
          <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={3.2} flatShading fog={false} />
        </mesh>
        <mesh position={[0.38, 0.1, 0]} rotation={[0, 0, 0.42]}>
          <boxGeometry args={[0.2, 1.9, 0.2]} />
          <meshStandardMaterial color="#ffffff" emissive="#7dd3fc" emissiveIntensity={3.0} flatShading fog={false} />
        </mesh>
        <mesh position={[-0.08, -1.5, 0]} rotation={[0, 0, -0.28]}>
          <boxGeometry args={[0.16, 2.1, 0.16]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={2.8} flatShading fog={false} />
        </mesh>
      </group>

      {/* Low-poly dark storm clouds */}
      {STORM_CLOUDS.map((cfg, idx) => (
        <group
          key={idx}
          ref={(el) => { cloudRefs.current[idx] = el; }}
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
          color={dropColor} emissive="#7dd3fc" emissiveIntensity={0.65}
          flatShading transparent opacity={0.78} depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
