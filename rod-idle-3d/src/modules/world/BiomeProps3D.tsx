import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WeatherType } from '../../shared/types';
import { useForegroundFade } from './useForegroundFade';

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

export function CloudCluster() {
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
  burned = false,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  burned?: boolean;
  phase?: number;
}) {
  const treeRef = useRef<THREE.Group>(null);
  const flameGroupRef = useRef<THREE.Group>(null);
  useForegroundFade(treeRef, position[0], position[2], !burned);

  useFrame((state) => {
    if (!burned || !flameGroupRef.current) return;
    const t = state.clock.elapsedTime;
    const flicker = 0.88 + Math.sin(t * 9.5 + phase) * 0.16 + Math.cos(t * 14 + phase) * 0.08;
    flameGroupRef.current.scale.set(1, flicker, 1);
    flameGroupRef.current.rotation.y = Math.sin(t * 3.2 + phase) * 0.18;
  });

  if (burned) {
    return (
      <group ref={treeRef} position={position} scale={scale}>
        {/* Charred dark-ash trunk & jagged scorched limbs */}
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.25, 1.45, 6]} />
          <meshStandardMaterial color="#27272a" flatShading roughness={0.95} />
        </mesh>
        <mesh position={[0.26, 1.35, 0.08]} rotation={[0.15, 0, -0.58]} castShadow>
          <cylinderGeometry args={[0.06, 0.11, 0.85, 5]} />
          <meshStandardMaterial color="#18181b" flatShading roughness={0.95} />
        </mesh>
        <mesh position={[-0.24, 1.55, -0.06]} rotation={[-0.12, 0, 0.52]} castShadow>
          <cylinderGeometry args={[0.05, 0.1, 0.78, 5]} />
          <meshStandardMaterial color="#1c1917" flatShading roughness={0.95} />
        </mesh>
        <mesh position={[0.04, 1.82, 0]} rotation={[0.08, 0.4, -0.1]}>
          <coneGeometry args={[0.18, 0.65, 5]} />
          <meshStandardMaterial
            color="#292524"
            emissive="#9a3412"
            emissiveIntensity={0.45}
            flatShading
          />
        </mesh>
        {/* Flickering low-poly flame clusters on scorched canopy */}
        <group ref={flameGroupRef} position={[0, 1.65, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <coneGeometry args={[0.38, 0.9, 5]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#ea580c"
              emissiveIntensity={1.65}
              flatShading
              transparent
              opacity={0.9}
            />
          </mesh>
          <mesh position={[0.28, 0.05, 0.12]} rotation={[0, 0, -0.22]}>
            <coneGeometry args={[0.22, 0.55, 5]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={1.8}
              flatShading
              transparent
              opacity={0.92}
            />
          </mesh>
          <mesh position={[-0.24, 0.15, -0.08]} rotation={[0, 0, 0.2]}>
            <coneGeometry args={[0.2, 0.52, 5]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f97316"
              emissiveIntensity={1.75}
              flatShading
              transparent
              opacity={0.88}
            />
          </mesh>
        </group>
      </group>
    );
  }

  return (
    <group ref={treeRef} position={position} scale={scale}>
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

export function ForestProps({ weather = 'sunny' }: { weather?: WeatherType }) {
  const isVolcano = weather === 'volcano';
  return (
    <group>
      {/* Pine trees framing back, right, and far-left (charred & burning in volcano weather) */}
      <PineTree position={[-4.6, 0, -3.8]} scale={1.15} burned={isVolcano} phase={0.3} />
      <PineTree position={[-2.2, 0, -5.6]} scale={0.95} burned={isVolcano} phase={1.2} />
      <PineTree position={[1.8, 0, -5.8]} scale={1.2} burned={isVolcano} phase={2.1} />
      <PineTree position={[4.8, 0, -3.4]} scale={1.05} burned={isVolcano} phase={3.0} />
      <PineTree position={[5.8, 0, 0.7]} scale={0.9} burned={isVolcano} phase={3.9} />
      <PineTree position={[5.0, 0, 4.1]} scale={0.95} burned={isVolcano} phase={4.8} />
      <PineTree position={[-5.7, 0, -0.6]} scale={0.85} burned={isVolcano} phase={5.5} />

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

      {/* Wildflowers (hidden when scorched by volcano weather) */}
      {!isVolcano &&
        (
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
  const cactusRef = useRef<THREE.Group>(null);
  useForegroundFade(cactusRef, position[0], position[2]);
  return (
    <group ref={cactusRef} position={position} rotation={[0, rotationY, 0]} scale={scale}>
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

export function DesertProps() {
  return (
    <group>
      {/* Cacti */}
      <Cactus position={[-5.2, 0, -2.6]} rotationY={0.4} scale={1.0} />
      <Cactus position={[5.2, 0, -1.8]} rotationY={1.3} scale={1.1} />
      <Cactus position={[5.0, 0, 3.9]} rotationY={2.1} scale={0.9} />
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
  const treeRef = useRef<THREE.Group>(null);
  useForegroundFade(treeRef, position[0], position[2]);
  return (
    <group ref={treeRef} position={position} scale={scale}>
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

export function IcefieldProps() {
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
