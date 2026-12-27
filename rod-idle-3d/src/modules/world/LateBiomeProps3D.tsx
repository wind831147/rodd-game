import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useForegroundFade } from './useForegroundFade';

function ObsidianSpire({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  const spireRef = useRef<THREE.Group>(null);
  useForegroundFade(spireRef, position[0], position[2]);
  return (
    <group ref={spireRef} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.52, 2.3, 5]} />
        <meshStandardMaterial color="#27272a" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0.32, 0.58, 0.16]} rotation={[0.14, 0.4, -0.28]} castShadow>
        <coneGeometry args={[0.26, 1.2, 5]} />
        <meshStandardMaterial color="#3f3f46" flatShading roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.9, 0.24]} rotation={[0.18, 0, 0]}>
        <boxGeometry args={[0.1, 1.25, 0.08]} />
        <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={1.6} flatShading />
      </mesh>
    </group>
  );
}

function MagmaVent({ position, phase = 0 }: { position: [number, number, number]; phase?: number }) {
  const glowRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (glowRef.current) {
      glowRef.current.emissiveIntensity = 1.65 + Math.sin(state.clock.elapsedTime * 3.8 + phase) * 0.45;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.68, 0.68, 7]} />
        <meshStandardMaterial color="#292524" flatShading roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.64, 0]}>
        <cylinderGeometry args={[0.32, 0.28, 0.12, 7]} />
        <meshStandardMaterial ref={glowRef} color="#fde047" emissive="#f97316" emissiveIntensity={1.8} flatShading />
      </mesh>
    </group>
  );
}

export function VolcanoProps() {
  return (
    <group>
      {/* Outer-ring obsidian spires (r = 5.1..6.4, battle arena r < 4.5 clear) */}
      <ObsidianSpire position={[-4.8, 0, -3.5]} scale={1.15} rotationY={0.4} />
      <ObsidianSpire position={[4.9, 0, -3.2]} scale={1.08} rotationY={1.3} />
      <ObsidianSpire position={[1.4, 0, -5.8]} scale={1.22} rotationY={2.2} />
      <ObsidianSpire position={[5.6, 0, 1.8]} scale={0.92} rotationY={0.8} />
      <ObsidianSpire position={[4.5, 0, 4.1]} scale={0.88} rotationY={2.7} />

      {/* Bubbling magma vents */}
      <MagmaVent position={[-2.6, 0, -5.1]} phase={0.2} />
      <MagmaVent position={[4.2, 0, -4.4]} phase={2.1} />
      <MagmaVent position={[-5.4, 0, -0.8]} phase={4.0} />

      {/* Scorched basalt boulders */}
      <mesh position={[-5.1, 0.32, 1.8]} rotation={[0.2, 0.8, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.56, 0]} />
        <meshStandardMaterial color="#3f3f46" flatShading />
      </mesh>
      <mesh position={[-1.4, 0.28, -5.8]} rotation={[0.1, 1.5, 0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial color="#27272a" flatShading />
      </mesh>
    </group>
  );
}

function RuneObelisk({
  position,
  scale = 1,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  phase?: number;
}) {
  const obeliskRef = useRef<THREE.Group>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  useForegroundFade(obeliskRef, position[0], position[2]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (crystalRef.current) {
      crystalRef.current.position.y = 2.45 + Math.sin(t * 2.4 + phase) * 0.14;
      crystalRef.current.rotation.y = t * 1.1 + phase;
    }
  });
  return (
    <group ref={obeliskRef} position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.4, 0.92]} />
        <meshStandardMaterial color="#312e81" flatShading />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.38, 1.75, 4]} />
        <meshStandardMaterial color="#4338ca" flatShading />
      </mesh>
      <mesh position={[0, 1.28, 0.28]}>
        <boxGeometry args={[0.1, 1.1, 0.06]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.55} flatShading />
      </mesh>
      <mesh ref={crystalRef} position={[0, 2.45, 0]} castShadow>
        <octahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={1.45} flatShading />
      </mesh>
    </group>
  );
}

export function RuinsProps() {
  return (
    <group>
      {/* Floating-crystal rune obelisks (r = 5.1..6.3) */}
      <RuneObelisk position={[-4.6, 0, -3.7]} scale={1.08} phase={0.3} />
      <RuneObelisk position={[4.8, 0, -3.3]} scale={1.05} phase={1.7} />
      <RuneObelisk position={[5.1, 0, 3.6]} scale={0.9} phase={3.1} />
      <RuneObelisk position={[-1.6, 0, -5.7]} scale={1.0} phase={4.5} />

      {/* Broken ancient astral arch */}
      <group position={[2.2, 0, -5.3]} rotation={[0, -0.32, 0]}>
        <mesh position={[-0.78, 1.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 2.2, 0.42]} />
          <meshStandardMaterial color="#475569" flatShading />
        </mesh>
        <mesh position={[0.78, 0.95, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.9, 0.42]} />
          <meshStandardMaterial color="#475569" flatShading />
        </mesh>
        <mesh position={[-0.18, 2.18, 0]} rotation={[0, 0, -0.08]} castShadow>
          <boxGeometry args={[1.65, 0.34, 0.5]} />
          <meshStandardMaterial color="#64748b" flatShading />
        </mesh>
      </group>

      {/* Starlight crystal clusters */}
      <group position={[-5.4, 0, -0.9]}>
        <mesh position={[0, 0.62, 0]} rotation={[0.1, 0.3, -0.15]} castShadow>
          <coneGeometry args={[0.28, 1.25, 5]} />
          <meshStandardMaterial color="#a855f7" emissive="#7c3aed" emissiveIntensity={1.0} flatShading />
        </mesh>
        <mesh position={[0.3, 0.4, 0.14]} rotation={[0.12, 0.8, -0.36]} castShadow>
          <coneGeometry args={[0.18, 0.84, 5]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.1} flatShading />
        </mesh>
      </group>
      <mesh position={[5.6, 0.34, 0.4]} rotation={[0.15, 0.7, 0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial color="#334155" flatShading />
      </mesh>
    </group>
  );
}

function SanctumPillar({
  position,
  scale = 1,
  phase = 0,
}: {
  position: [number, number, number];
  scale?: number;
  phase?: number;
}) {
  const pillarRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  useForegroundFade(pillarRef, position[0], position[2]);
  useFrame((state) => {
    if (haloRef.current) {
      haloRef.current.rotation.z = state.clock.elapsedTime * 0.9 + phase;
    }
  });
  return (
    <group ref={pillarRef} position={position} scale={scale}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.36, 0.92]} />
        <meshStandardMaterial color="#e2e8f0" flatShading />
      </mesh>
      <mesh position={[0, 1.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.32, 1.96, 8]} />
        <meshStandardMaterial color="#f8fafc" flatShading />
      </mesh>
      <mesh position={[0, 2.38, 0]} castShadow>
        <boxGeometry args={[0.84, 0.22, 0.84]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.65} flatShading />
      </mesh>
      <mesh ref={haloRef} position={[0, 2.86, 0]}>
        <torusGeometry args={[0.32, 0.055, 6, 12]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.25} flatShading />
      </mesh>
    </group>
  );
}

export function SanctumProps() {
  return (
    <group>
      {/* Golden-ivory celestial columns (r = 5.1..6.3) */}
      <SanctumPillar position={[-4.7, 0, -3.6]} scale={1.08} phase={0.2} />
      <SanctumPillar position={[4.8, 0, -3.4]} scale={1.08} phase={1.5} />
      <SanctumPillar position={[-1.9, 0, -5.6]} scale={1.02} phase={2.8} />
      <SanctumPillar position={[2.2, 0, -5.5]} scale={1.02} phase={4.1} />
      <SanctumPillar position={[5.0, 0, 3.8]} scale={0.92} phase={5.2} />

      {/* Celestial sky brazier & marble plinths */}
      <group position={[-5.5, 0, -0.5]}>
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.46, 1.04, 6]} />
          <meshStandardMaterial color="#f1f5f9" flatShading />
        </mesh>
        <mesh position={[0, 1.18, 0]}>
          <octahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.5} flatShading />
        </mesh>
      </group>
      <group position={[5.7, 0, 0.6]}>
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.46, 1.04, 6]} />
          <meshStandardMaterial color="#f1f5f9" flatShading />
        </mesh>
        <mesh position={[0, 1.18, 0]}>
          <octahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} flatShading />
        </mesh>
      </group>
    </group>
  );
}
