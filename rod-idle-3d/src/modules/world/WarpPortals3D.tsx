import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatPhase, CombatVfxEvent } from '../../shared/types';

const DUST_PUFF_SEEDS = [
  { offset: 0.0, side: -0.26, driftX: -0.18, speed: 1.9 },
  { offset: 0.17, side: 0.24, driftX: 0.2, speed: 2.1 },
  { offset: 0.34, side: -0.14, driftX: -0.1, speed: 1.75 },
  { offset: 0.51, side: 0.28, driftX: 0.16, speed: 2.0 },
  { offset: 0.68, side: -0.22, driftX: -0.22, speed: 1.85 },
  { offset: 0.85, side: 0.12, driftX: 0.12, speed: 2.15 },
];

export function WalkingDustPuffs({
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
        mesh.position.set(seed.side + seed.driftX * cycle, 0.06 + cycle * 0.42, 0.15 + cycle * 1.15);
        mesh.scale.setScalar(0.08 + Math.sin(cycle * Math.PI) * 0.14);
        mesh.rotation.set(cycle * 3.2, cycle * 2.4, 0);
      }
      if (mat) mat.opacity = Math.sin(cycle * Math.PI) * 0.72;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.1, 2.2]}>
      {DUST_PUFF_SEEDS.map((_, idx) => (
        <mesh key={idx} ref={(el) => { puffRefs.current[idx] = el; }}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => { matRefs.current[idx] = el; }}
            color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.25}
            flatShading transparent opacity={0.65} depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

const PORTAL_RUNE_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

export function StageWarpPortal({ phaseProgress }: { phaseProgress: number }) {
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

    if (rootRef.current) rootRef.current.scale.setScalar(Math.max(0.01, envelope));
    if (outerRingRef.current) outerRingRef.current.rotation.z += delta * 2.2;
    if (innerRingRef.current) innerRingRef.current.rotation.z -= delta * 3.4;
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
          color="#38bdf8" emissive="#fde047" emissiveIntensity={1.35}
          flatShading transparent opacity={0.72} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer rotating cyan-gold rune torus */}
      <group ref={outerRingRef}>
        <mesh>
          <torusGeometry args={[1.22, 0.095, 6, 20]} />
          <meshStandardMaterial
            color="#fde047" emissive="#f59e0b" emissiveIntensity={1.75}
            flatShading transparent opacity={0.94}
          />
        </mesh>
        {PORTAL_RUNE_ANGLES.map((angle, idx) => (
          <mesh key={idx} position={[Math.cos(angle) * 1.22, Math.sin(angle) * 1.22, 0]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#fef08a' : '#67e8f9'}
              emissive={idx % 2 === 0 ? '#f59e0b' : '#38bdf8'}
              emissiveIntensity={1.9} flatShading
            />
          </mesh>
        ))}
      </group>

      {/* Inner counter-rotating cyan arcane torus */}
      <group ref={innerRingRef}>
        <mesh>
          <torusGeometry args={[0.96, 0.065, 6, 16]} />
          <meshStandardMaterial
            color="#67e8f9" emissive="#38bdf8" emissiveIntensity={1.85}
            flatShading transparent opacity={0.92}
          />
        </mesh>
      </group>

      {/* Translucent shimmering portal disc */}
      <mesh>
        <circleGeometry args={[0.96, 16]} />
        <meshStandardMaterial
          ref={discMatRef} color="#38bdf8" emissive="#7dd3fc" emissiveIntensity={1.55}
          flatShading transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

      {/* Shimmering inner vortex ring */}
      <mesh ref={vortexRef} position={[0, 0, 0.02]}>
        <ringGeometry args={[0.3, 0.76, 12]} />
        <meshStandardMaterial
          color="#fef08a" emissive="#38bdf8" emissiveIntensity={1.7}
          flatShading transparent opacity={0.62} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function BiomePortalPillar({ phaseProgress }: { phaseProgress: number }) {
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
    if (p < 0.1) gateScale = 0.15 + (p / 0.1) * 0.85;
    else if (p > 0.78) gateScale = Math.max(0.01, 1 - (p - 0.78) / 0.22);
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
    if (gateRingRef.current) gateRingRef.current.rotation.z += delta * 1.8;
  });

  return (
    <group ref={rootRef} position={[0, 0, -3.4]}>
      {/* Colossal outer translucent cyan-gold World-Gate light pillar */}
      <mesh ref={outerBeamRef} position={[0, 5.2, 0]}>
        <cylinderGeometry args={[1.55, 2.05, 10.6, 12, 1, true]} />
        <meshStandardMaterial
          color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.55}
          flatShading transparent opacity={0.36} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner bright white-gold core beam */}
      <mesh ref={innerBeamRef} position={[0, 5.2, 0]}>
        <cylinderGeometry args={[0.7, 1.0, 10.6, 10, 1, true]} />
        <meshStandardMaterial
          color="#fef08a" emissive="#fde047" emissiveIntensity={1.95}
          flatShading transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vertical World-Gate entry arch ring */}
      <mesh ref={gateRingRef} position={[0, 1.75, 0.35]}>
        <torusGeometry args={[1.65, 0.11, 6, 20]} />
        <meshStandardMaterial
          color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.85}
          flatShading transparent opacity={0.92}
        />
      </mesh>

      {/* Base glowing portal disc */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 2.45, 16]} />
        <meshStandardMaterial
          color="#fde047" emissive="#38bdf8" emissiveIntensity={1.55}
          flatShading transparent opacity={0.78} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

      {/* Counter-rotating golden rune ring */}
      <group ref={ringGoldRef} position={[0, 0.65, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.25, 0.1, 6, 18]} />
          <meshStandardMaterial
            color="#fde047" emissive="#f59e0b" emissiveIntensity={1.75}
            flatShading transparent opacity={0.94} depthWrite={false}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 2.25, 0, Math.sin(angle) * 2.25]}>
              <octahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color="#fffbeb" emissive="#fbbf24" emissiveIntensity={1.85} flatShading />
            </mesh>
          );
        })}
      </group>

      {/* Counter-rotating cyan rune ring */}
      <group ref={ringCyanRef} position={[0, 2.15, 0]}>
        <mesh rotation={[Math.PI / 2, 0.16, 0]}>
          <torusGeometry args={[1.82, 0.085, 6, 16]} />
          <meshStandardMaterial
            color="#67e8f9" emissive="#38bdf8" emissiveIntensity={1.8}
            flatShading transparent opacity={0.92} depthWrite={false}
          />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const angle = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 1.82, 0, Math.sin(angle) * 1.82]}>
              <octahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.85} flatShading />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

interface PortalMoteSpec {
  angle: number;
  elev: number;
  speed: number;
  spin: number;
  baseScale: number;
  color: string;
}

export function PortalFlashVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const coreSphereRef = useRef<THREE.Mesh>(null);
  const auraSphereRef = useRef<THREE.Mesh>(null);
  const portalRingRef = useRef<THREE.Mesh>(null);
  const groundRingRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const auraMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const portalRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const moteRefs = useRef<(THREE.Mesh | null)[]>([]);
  const moteMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.8;

  const motes = useMemo<PortalMoteSpec[]>(() => {
    const palette = ['#ffffff', '#e0f2fe', '#67e8f9', '#38bdf8'];
    return Array.from({ length: 10 }, (_, i) => ({
      angle: (i / 10) * Math.PI * 2 + (event.id % 5) * 0.3,
      elev: -0.65 + (i % 5) * 0.36,
      speed: 2.8 + (i % 4) * 0.65,
      spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 3) * 1.5),
      baseScale: 0.14 + (i % 3) * 0.045,
      color: palette[i % palette.length],
    }));
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    const t = time / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;

    if (coreSphereRef.current && coreMatRef.current) {
      coreSphereRef.current.scale.setScalar(0.22 + easeOut * 2.15);
      coreSphereRef.current.rotation.y += dt * 4.5;
      coreMatRef.current.opacity = Math.max(0, (1 - t * 1.08) * 0.96);
    }

    if (auraSphereRef.current && auraMatRef.current) {
      auraSphereRef.current.scale.setScalar(0.32 + easeOut * 2.75);
      auraSphereRef.current.rotation.set(time * 2.5, -time * 3.5, 0);
      auraMatRef.current.opacity = fade * 0.55;
    }

    if (portalRingRef.current && portalRingMatRef.current) {
      const s = 0.45 + easeOut * 3.1;
      portalRingRef.current.scale.set(s, s, 1);
      portalRingRef.current.rotation.z += dt * 5.5;
      portalRingMatRef.current.opacity = fade * 0.98;
    }

    if (groundRingRef.current && groundRingMatRef.current) {
      const s = 0.4 + easeOut * 3.35;
      groundRingRef.current.scale.set(s, s, 1);
      groundRingMatRef.current.opacity = fade * 0.9;
    }

    for (let i = 0; i < motes.length; i += 1) {
      const mesh = moteRefs.current[i];
      const mat = moteMatRefs.current[i];
      const m = motes[i];
      if (mesh) {
        const radius = 0.35 + easeOut * m.speed;
        const a = m.angle + m.spin * time * 0.45;
        mesh.position.set(Math.cos(a) * radius, m.elev * (0.4 + easeOut * 1.4), Math.sin(a) * radius);
        mesh.rotation.set(time * 6, time * 8, 0);
        mesh.scale.setScalar(Math.max(0.001, m.baseScale * (0.35 + (1 - t) * 0.95)));
      }
      if (mat) mat.opacity = 1 - t;
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.35, -3.4]}>
      {/* Radiant expanding white-cyan flash sphere */}
      <mesh ref={coreSphereRef}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          ref={coreMatRef} color="#ffffff" emissive="#e0f2fe" emissiveIntensity={3.2}
          flatShading transparent opacity={0.96} depthWrite={false}
        />
      </mesh>
      <mesh ref={auraSphereRef}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={auraMatRef} color="#38bdf8" emissive="#22d3ee" emissiveIntensity={2.5}
          flatShading transparent opacity={0.55} depthWrite={false}
        />
      </mesh>

      {/* Expanding vertical portal ring + horizontal shockwave ring */}
      <mesh ref={portalRingRef}>
        <torusGeometry args={[1.05, 0.14, 6, 20]} />
        <meshStandardMaterial
          ref={portalRingMatRef} color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={2.9}
          flatShading transparent opacity={0.98} depthWrite={false}
        />
      </mesh>
      <mesh ref={groundRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.95, 0.1, 6, 18]} />
        <meshStandardMaterial
          ref={groundRingMatRef} color="#67e8f9" emissive="#06b6d4" emissiveIntensity={2.5}
          flatShading transparent opacity={0.9} depthWrite={false}
        />
      </mesh>

      {/* Spiraling white-cyan teleportation motes */}
      {motes.map((m, idx) => (
        <mesh key={idx} ref={(el) => { moteRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => { moteMatRefs.current[idx] = el; }}
            color={m.color} emissive="#7dd3fc" emissiveIntensity={2.6}
            flatShading transparent opacity={1} depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
