import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeId, CombatPhase } from '../../game/types';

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

interface CloudConfig {
  baseX: number;
  baseY: number;
  baseZ: number;
  scale: number;
  speed: number;
  phase: number;
}

const CLOUD_CONFIGS: CloudConfig[] = [
  { baseX: -10.5, baseY: -3.2, baseZ: -6.5, scale: 1.25, speed: 0.35, phase: 0.0 },
  { baseX: 9.8, baseY: -4.1, baseZ: -5.2, scale: 1.4, speed: 0.28, phase: 1.4 },
  { baseX: -8.2, baseY: -4.8, baseZ: 4.5, scale: 1.1, speed: 0.32, phase: 2.6 },
  { baseX: 11.2, baseY: -2.8, baseZ: 3.8, scale: 1.15, speed: 0.25, phase: 3.9 },
  { baseX: 0.8, baseY: -5.3, baseZ: -11.0, scale: 1.5, speed: 0.22, phase: 5.1 },
  { baseX: -2.5, baseY: -3.9, baseZ: 10.2, scale: 1.0, speed: 0.3, phase: 0.8 },
];

function CloudCluster() {
  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < CLOUD_CONFIGS.length; i += 1) {
      const group = groupRefs.current[i];
      if (!group) continue;
      const cfg = CLOUD_CONFIGS[i];
      group.position.x = cfg.baseX + Math.sin(t * cfg.speed + cfg.phase) * 1.4;
      group.position.y = cfg.baseY + Math.cos(t * cfg.speed * 0.8 + cfg.phase) * 0.28;
    }
  });

  return (
    <group>
      {CLOUD_CONFIGS.map((cfg, idx) => (
        <group
          key={idx}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={[cfg.baseX, cfg.baseY, cfg.baseZ]}
          scale={cfg.scale}
        >
          <mesh position={[0, 0, 0]}>
            <dodecahedronGeometry args={[1.15, 0]} />
            <meshStandardMaterial color="#ffffff" flatShading roughness={0.9} />
          </mesh>
          <mesh position={[1.05, -0.15, 0.2]}>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#f8fafc" flatShading roughness={0.9} />
          </mesh>
          <mesh position={[-1.0, -0.2, -0.15]}>
            <dodecahedronGeometry args={[0.9, 0]} />
            <meshStandardMaterial color="#f8fafc" flatShading roughness={0.9} />
          </mesh>
          <mesh position={[0.3, 0.35, -0.35]}>
            <dodecahedronGeometry args={[0.75, 0]} />
            <meshStandardMaterial color="#ffffff" flatShading roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function PineTree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.1, 6]} />
        <meshStandardMaterial color="#78350f" flatShading />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.0, 1.35, 6]} />
        <meshStandardMaterial color="#15803d" flatShading />
      </mesh>
      <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.78, 1.15, 6]} />
        <meshStandardMaterial color="#166534" flatShading />
      </mesh>
      <mesh position={[0, 2.85, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.52, 0.9, 6]} />
        <meshStandardMaterial color="#22c55e" flatShading />
      </mesh>
    </group>
  );
}

function ForestProps() {
  return (
    <group>
      {/* Pine trees framing back, right, and far-left (keeping front-left camera lane clear) */}
      <PineTree position={[-4.6, 0, -3.8]} scale={1.15} />
      <PineTree position={[-2.2, 0, -5.6]} scale={0.95} />
      <PineTree position={[1.8, 0, -5.8]} scale={1.2} />
      <PineTree position={[4.8, 0, -3.4]} scale={1.05} />
      <PineTree position={[5.6, 0, 0.6]} scale={0.9} />
      <PineTree position={[4.4, 0, 3.8]} scale={1.0} />
      <PineTree position={[-5.7, 0, -0.6]} scale={0.85} />

      {/* Mossy rocks */}
      <mesh position={[-4.8, 0.32, -1.9]} rotation={[0.2, 0.6, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.58, 0]} />
        <meshStandardMaterial color="#64748b" flatShading />
      </mesh>
      <mesh position={[4.9, 0.28, -1.2]} rotation={[0.1, 1.2, 0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#475569" flatShading />
      </mesh>
      <mesh position={[3.6, 0.22, 4.4]} rotation={[0.3, 0.2, 0.4]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#64748b" flatShading />
      </mesh>

      {/* Weathered stone pillar */}
      <group position={[-3.4, 0, -4.6]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.42, 1.8, 6]} />
          <meshStandardMaterial color="#94a3b8" flatShading />
        </mesh>
        <mesh position={[0, 1.88, 0]} castShadow>
          <boxGeometry args={[0.92, 0.22, 0.92]} />
          <meshStandardMaterial color="#cbd5e1" flatShading />
        </mesh>
      </group>

      {/* Wildflowers */}
      {(
        [
          [3.9, -4.1, '#f472b6'],
          [4.3, -3.8, '#facc15'],
          [-5.1, -2.7, '#facc15'],
          [5.1, 1.8, '#fb7185'],
          [-0.6, -5.7, '#c084fc'],
        ] as [number, number, string][]
      ).map(([x, z, color], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.28, 4]} />
            <meshStandardMaterial color="#15803d" flatShading />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color={color} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Cactus({
  position,
  rotationY = 0,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.28, 1.9, 6]} />
        <meshStandardMaterial color="#16a34a" flatShading />
      </mesh>
      <mesh position={[0.42, 1.05, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.55, 5]} />
        <meshStandardMaterial color="#15803d" flatShading />
      </mesh>
      <mesh position={[0.64, 1.38, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.15, 0.72, 5]} />
        <meshStandardMaterial color="#16a34a" flatShading />
      </mesh>
      <mesh position={[-0.38, 0.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.48, 5]} />
        <meshStandardMaterial color="#15803d" flatShading />
      </mesh>
      <mesh position={[-0.56, 1.08, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.14, 0.58, 5]} />
        <meshStandardMaterial color="#16a34a" flatShading />
      </mesh>
    </group>
  );
}

function DesertProps() {
  return (
    <group>
      {/* Cacti */}
      <Cactus position={[-5.2, 0, -2.6]} rotationY={0.4} scale={1.0} />
      <Cactus position={[5.2, 0, -1.8]} rotationY={1.3} scale={1.1} />
      <Cactus position={[4.5, 0, 3.5]} rotationY={2.1} scale={0.9} />
      <Cactus position={[-1.4, 0, -5.8]} rotationY={0.8} scale={0.85} />

      {/* Mini pyramid accent */}
      <mesh position={[2.4, 1.05, -5.1]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.55, 2.1, 4]} />
        <meshStandardMaterial color="#d97706" flatShading />
      </mesh>

      {/* Sandstone obelisk / ruin pillars */}
      <group position={[-3.6, 0, -4.4]} rotation={[0, 0.25, 0]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.44, 2.7, 4]} />
          <meshStandardMaterial color="#b45309" flatShading />
        </mesh>
        <mesh position={[0, 2.95, 0]} castShadow>
          <coneGeometry args={[0.26, 0.52, 4]} />
          <meshStandardMaterial color="#f59e0b" flatShading />
        </mesh>
      </group>

      <group position={[5.5, 0, 0.8]}>
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.68, 1.5, 0.68]} />
          <meshStandardMaterial color="#b45309" flatShading />
        </mesh>
        <mesh position={[0, 1.58, 0]} castShadow>
          <boxGeometry args={[0.82, 0.2, 0.82]} />
          <meshStandardMaterial color="#d97706" flatShading />
        </mesh>
      </group>

      {/* Desert boulders */}
      <mesh position={[-5.6, 0.35, 0.2]} rotation={[0.2, 0.5, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color="#92400e" flatShading />
      </mesh>
      <mesh position={[0.4, 0.3, -5.9]} rotation={[0.1, 0.9, 0.3]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial color="#b45309" flatShading />
      </mesh>
    </group>
  );
}

function IceCrystalCluster({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.05, 0]} rotation={[0.08, 0.2, -0.06]} castShadow>
        <coneGeometry args={[0.42, 2.1, 5]} />
        <meshStandardMaterial
          color="#67e8f9"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          transparent
          opacity={0.84}
          flatShading
        />
      </mesh>
      <mesh position={[0.44, 0.68, 0.18]} rotation={[0.15, 0.6, -0.35]} castShadow>
        <coneGeometry args={[0.28, 1.4, 5]} />
        <meshStandardMaterial
          color="#a5f3fc"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          transparent
          opacity={0.82}
          flatShading
        />
      </mesh>
      <mesh position={[-0.38, 0.55, -0.15]} rotation={[-0.18, 0.4, 0.32]} castShadow>
        <coneGeometry args={[0.24, 1.15, 5]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.4}
          transparent
          opacity={0.8}
          flatShading
        />
      </mesh>
    </group>
  );
}

function SnowPine({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.22, 1.1, 6]} />
        <meshStandardMaterial color="#475569" flatShading />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.92, 1.3, 6]} />
        <meshStandardMaterial color="#cbd5e1" flatShading />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.68, 1.1, 6]} />
        <meshStandardMaterial color="#e2e8f0" flatShading />
      </mesh>
      <mesh position={[0, 2.85, 0]} castShadow>
        <coneGeometry args={[0.42, 0.82, 6]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </mesh>
    </group>
  );
}

function IcefieldProps() {
  return (
    <group>
      {/* Glowing faceted ice crystals */}
      <IceCrystalCluster position={[-4.5, 0, -3.7]} scale={1.15} />
      <IceCrystalCluster position={[4.9, 0, -2.9]} scale={1.05} />
      <IceCrystalCluster position={[4.6, 0, 3.2]} scale={0.9} />
      <IceCrystalCluster position={[-1.2, 0, -5.8]} scale={1.0} />

      {/* Snow-covered pines (pushed outward to keep monster sightline crystal clear) */}
      <SnowPine position={[2.8, 0, -5.8]} scale={1.05} />
      <SnowPine position={[-5.9, 0, -2.9]} scale={0.92} />
      <SnowPine position={[5.8, 0, -0.4]} scale={0.9} />

      {/* Frozen rock spires */}
      <mesh position={[-3.0, 0.75, -5.1]} rotation={[0.1, 0.3, 0.08]} castShadow receiveShadow>
        <coneGeometry args={[0.62, 1.5, 5]} />
        <meshStandardMaterial color="#334155" flatShading />
      </mesh>
      <mesh position={[3.6, 0.6, 4.4]} rotation={[-0.08, 0.8, -0.1]} castShadow receiveShadow>
        <coneGeometry args={[0.5, 1.2, 5]} />
        <meshStandardMaterial color="#475569" flatShading />
      </mesh>
    </group>
  );
}

const DUST_PUFF_SEEDS = [
  { offset: 0.0, side: -0.26, driftX: -0.18, speed: 1.9 },
  { offset: 0.17, side: 0.24, driftX: 0.2, speed: 2.1 },
  { offset: 0.34, side: -0.14, driftX: -0.1, speed: 1.75 },
  { offset: 0.51, side: 0.28, driftX: 0.16, speed: 2.0 },
  { offset: 0.68, side: -0.22, driftX: -0.22, speed: 1.85 },
  { offset: 0.85, side: 0.12, driftX: 0.12, speed: 2.15 },
];

function WalkingDustPuffs({
  combatPhase,
  phaseProgress,
}: {
  combatPhase: CombatPhase;
  phaseProgress: number;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const puffRefs = useRef<(THREE.Mesh | null)[]>([]);
  const matRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const progressRef = useRef(phaseProgress);
  progressRef.current = phaseProgress;
  const phaseRef = useRef(combatPhase);
  phaseRef.current = combatPhase;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = Math.max(0, Math.min(1, progressRef.current));
    const flashPoint = phaseRef.current === 'biome_transition' ? 0.48 : 0.62;

    if (rootRef.current) {
      if (p < flashPoint) {
        const runOut = p / flashPoint;
        rootRef.current.visible = runOut < 0.92;
        rootRef.current.position.z = 2.2 - runOut * 5.6;
      } else {
        const runIn = (p - flashPoint) / (1 - flashPoint);
        const easeOut = 1 - (1 - runIn) * (1 - runIn);
        rootRef.current.visible = runIn > 0.08 && runIn < 0.9;
        rootRef.current.position.z = 2.2 + 2.0 * (1 - easeOut);
      }
    }
    if (rootRef.current && !rootRef.current.visible) return;

    for (let i = 0; i < DUST_PUFF_SEEDS.length; i += 1) {
      const mesh = puffRefs.current[i];
      const mat = matRefs.current[i];
      const seed = DUST_PUFF_SEEDS[i];
      const cycle = (t * seed.speed + seed.offset) % 1;
      if (mesh) {
        mesh.position.set(
          seed.side + seed.driftX * cycle,
          0.06 + cycle * 0.42,
          0.15 + cycle * 1.15,
        );
        const s = 0.08 + Math.sin(cycle * Math.PI) * 0.14;
        mesh.scale.setScalar(s);
        mesh.rotation.set(cycle * 3.2, cycle * 2.4, 0);
      }
      if (mat) {
        mat.opacity = Math.sin(cycle * Math.PI) * 0.72;
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.1, 2.2]}>
      {DUST_PUFF_SEEDS.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            puffRefs.current[idx] = el;
          }}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              matRefs.current[idx] = el;
            }}
            color="#f8fafc"
            emissive="#e2e8f0"
            emissiveIntensity={0.25}
            flatShading
            transparent
            opacity={0.65}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

const PORTAL_RUNE_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

function StageWarpPortal({ phaseProgress }: { phaseProgress: number }) {
  const rootRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const vortexRef = useRef<THREE.Mesh>(null);
  const discMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const progressRef = useRef(phaseProgress);
  progressRef.current = phaseProgress;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    let envelope = 1;
    if (p < 0.12) {
      envelope = 0.15 + (p / 0.12) * 0.85;
    } else if (p > 0.56) {
      const closeT = Math.min(1, (p - 0.56) / 0.16);
      envelope = closeT < 0.35 ? 1 + (closeT / 0.35) * 0.18 : 1.18 * (1 - (closeT - 0.35) / 0.65);
    }

    if (rootRef.current) {
      const s = Math.max(0.01, envelope);
      rootRef.current.scale.setScalar(s);
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * 2.2;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= delta * 3.4;
    }
    if (vortexRef.current) {
      vortexRef.current.rotation.z += delta * 4.5;
      const vp = 0.92 + Math.sin(t * 8.5) * 0.1;
      vortexRef.current.scale.set(vp, vp, 1);
    }
    if (discMatRef.current) {
      discMatRef.current.opacity = 0.44 + Math.sin(t * 9.0) * 0.12;
      discMatRef.current.emissiveIntensity = 1.45 + Math.sin(t * 7.5) * 0.35;
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.35, -3.4]}>
      {/* Ground pedestal glow ring right beneath the standing portal */}
      <mesh position={[0, -1.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.35, 1.38, 16]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#fde047"
          emissiveIntensity={1.35}
          flatShading
          transparent
          opacity={0.72}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer rotating cyan-gold rune torus */}
      <group ref={outerRingRef}>
        <mesh>
          <torusGeometry args={[1.22, 0.095, 6, 20]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={1.75}
            flatShading
            transparent
            opacity={0.94}
          />
        </mesh>
        {PORTAL_RUNE_ANGLES.map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 1.22, Math.sin(angle) * 1.22, 0]}
          >
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#fef08a' : '#67e8f9'}
              emissive={idx % 2 === 0 ? '#f59e0b' : '#38bdf8'}
              emissiveIntensity={1.9}
              flatShading
            />
          </mesh>
        ))}
      </group>

      {/* Inner counter-rotating cyan arcane torus */}
      <group ref={innerRingRef}>
        <mesh>
          <torusGeometry args={[0.96, 0.065, 6, 16]} />
          <meshStandardMaterial
            color="#67e8f9"
            emissive="#38bdf8"
            emissiveIntensity={1.85}
            flatShading
            transparent
            opacity={0.92}
          />
        </mesh>
      </group>

      {/* Translucent shimmering portal disc */}
      <mesh>
        <circleGeometry args={[0.96, 16]} />
        <meshStandardMaterial
          ref={discMatRef}
          color="#38bdf8"
          emissive="#7dd3fc"
          emissiveIntensity={1.55}
          flatShading
          transparent
          opacity={0.5}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Shimmering inner vortex ring */}
      <mesh ref={vortexRef} position={[0, 0, 0.02]}>
        <ringGeometry args={[0.3, 0.76, 12]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#38bdf8"
          emissiveIntensity={1.7}
          flatShading
          transparent
          opacity={0.62}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function BiomePortalPillar({ phaseProgress }: { phaseProgress: number }) {
  const rootRef = useRef<THREE.Group>(null);
  const outerBeamRef = useRef<THREE.Mesh>(null);
  const innerBeamRef = useRef<THREE.Mesh>(null);
  const ringGoldRef = useRef<THREE.Group>(null);
  const ringCyanRef = useRef<THREE.Group>(null);
  const gateRingRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(phaseProgress);
  progressRef.current = phaseProgress;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    let gateScale = 1;
    if (p < 0.1) {
      gateScale = 0.15 + (p / 0.1) * 0.85;
    } else if (p > 0.78) {
      gateScale = Math.max(0.01, 1 - (p - 0.78) / 0.22);
    }
    const flashBoost = Math.exp(-Math.pow((p - 0.48) / 0.12, 2)) * 0.22;

    if (rootRef.current) {
      rootRef.current.scale.set(gateScale * (1 + flashBoost), gateScale, gateScale * (1 + flashBoost));
    }

    const pulse = 1 + Math.sin(t * 7.5) * 0.08;
    if (outerBeamRef.current) {
      outerBeamRef.current.rotation.y += delta * 1.4;
      outerBeamRef.current.scale.set(pulse, 1, pulse);
    }
    if (innerBeamRef.current) {
      innerBeamRef.current.rotation.y -= delta * 2.4;
      const innerPulse = 1 + Math.cos(t * 9.0) * 0.12;
      innerBeamRef.current.scale.set(innerPulse, 1, innerPulse);
    }
    if (ringGoldRef.current) {
      ringGoldRef.current.rotation.y += delta * 2.6;
      ringGoldRef.current.position.y = 0.65 + Math.sin(t * 3.6) * 0.25;
    }
    if (ringCyanRef.current) {
      ringCyanRef.current.rotation.y -= delta * 3.2;
      ringCyanRef.current.position.y = 2.15 + Math.cos(t * 4.2) * 0.3;
    }
    if (gateRingRef.current) {
      gateRingRef.current.rotation.z += delta * 1.8;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, -3.4]}>
      {/* Colossal outer translucent cyan-gold World-Gate light pillar */}
      <mesh ref={outerBeamRef} position={[0, 5.2, 0]}>
        <cylinderGeometry args={[1.55, 2.05, 10.6, 12, 1, true]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={1.55}
          flatShading
          transparent
          opacity={0.36}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner bright white-gold core beam */}
      <mesh ref={innerBeamRef} position={[0, 5.2, 0]}>
        <cylinderGeometry args={[0.7, 1.0, 10.6, 10, 1, true]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fde047"
          emissiveIntensity={1.95}
          flatShading
          transparent
          opacity={0.5}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vertical World-Gate entry arch ring */}
      <mesh ref={gateRingRef} position={[0, 1.75, 0.35]}>
        <torusGeometry args={[1.65, 0.11, 6, 20]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.85}
          flatShading
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Base glowing portal disc */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 2.45, 16]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#38bdf8"
          emissiveIntensity={1.55}
          flatShading
          transparent
          opacity={0.78}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Counter-rotating golden rune ring */}
      <group ref={ringGoldRef} position={[0, 0.65, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.25, 0.1, 6, 18]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={1.75}
            flatShading
            transparent
            opacity={0.94}
            depthWrite={false}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 2.25, 0, Math.sin(angle) * 2.25]}>
              <octahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial
                color="#fffbeb"
                emissive="#fbbf24"
                emissiveIntensity={1.85}
                flatShading
              />
            </mesh>
          );
        })}
      </group>

      {/* Counter-rotating cyan rune ring */}
      <group ref={ringCyanRef} position={[0, 2.15, 0]}>
        <mesh rotation={[Math.PI / 2, 0.16, 0]}>
          <torusGeometry args={[1.82, 0.085, 6, 16]} />
          <meshStandardMaterial
            color="#67e8f9"
            emissive="#38bdf8"
            emissiveIntensity={1.8}
            flatShading
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const angle = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 1.82, 0, Math.sin(angle) * 1.82]}>
              <octahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial
                color="#e0f2fe"
                emissive="#38bdf8"
                emissiveIntensity={1.85}
                flatShading
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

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
