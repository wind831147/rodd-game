import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';

const SOLAR_BEAM_DY = 1.0 - 1.4;
const SOLAR_BEAM_DZ = 2.2 - -2.0;
const SOLAR_BEAM_LENGTH = Math.hypot(0, SOLAR_BEAM_DY, SOLAR_BEAM_DZ);
const SOLAR_BEAM_MID: [number, number, number] = [0, 1.2, 0.1];
const SOLAR_BEAM_RX = Math.atan2(SOLAR_BEAM_DZ, SOLAR_BEAM_DY);

const FROST_PITCH_X = Math.atan2(4.2, -0.2);

interface ShardSpec {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  baseScale: number;
  color: string;
}

interface FrostSpikeSpec {
  delay: number;
  flight: number;
  startX: number;
  startY: number;
  yaw: number;
}

function updateMagicShards(
  specs: ShardSpec[],
  meshes: (THREE.Mesh | null)[],
  mats: (THREE.MeshStandardMaterial | null)[],
  time: number,
  fade: number,
  gravity: number,
  mode: 'uniform' | 'crystal' | 'stretch',
) {
  for (let i = 0; i < specs.length; i += 1) {
    const mesh = meshes[i];
    const mat = mats[i];
    const sp = specs[i];
    if (mesh) {
      mesh.position.set(sp.vx * time, sp.vy * time - gravity * time * time, sp.vz * time);
      mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
      if (mode === 'crystal') {
        mesh.scale.set(
          sp.baseScale * 0.7 * (0.4 + fade * 0.8),
          sp.baseScale * 1.6 * (0.4 + fade * 0.8),
          sp.baseScale * 0.7 * (0.4 + fade * 0.8),
        );
      } else if (mode === 'stretch') {
        mesh.scale.set(
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (1.2 + fade * 1.3),
        );
      } else {
        mesh.scale.setScalar(Math.max(0.001, sp.baseScale * (0.4 + fade * 0.85)));
      }
    }
    if (mat) mat.opacity = mode === 'crystal' ? fade * 0.92 : fade;
  }
}

export function EnemySolarVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const originOrbRef = useRef<THREE.Mesh>(null);
  const originOrbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreBeamRef = useRef<THREE.Mesh>(null);
  const outerBeamRef = useRef<THREE.Mesh>(null);
  const coreBeamMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const outerBeamMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pulseRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pulseRingMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const burstOuterRef = useRef<THREE.Mesh>(null);
  const burstInnerRef = useRef<THREE.Mesh>(null);
  const burstRingRef = useRef<THREE.Mesh>(null);
  const burstOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const burstInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const burstRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const emberRefs = useRef<(THREE.Mesh | null)[]>([]);
  const emberMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.68;

  const embers = useMemo<ShardSpec[]>(() => {
    const palette = ['#fffbeb', '#fde047', '#f97316', '#fb923c'];
    return Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + (event.id % 5) * 0.4;
      const speed = 3.2 + ((i * 23 + event.id) % 5) * 0.42;
      return {
        vx: Math.cos(angle) * speed,
        vy: 1.0 + ((i * 19 + event.id) % 5) * 0.45,
        vz: Math.sin(angle) * speed,
        rx: 7 + (i % 3) * 3,
        ry: 6 + ((i + 2) % 3) * 3,
        baseScale: 0.13 + (i % 2) * 0.04,
        color: palette[i % palette.length],
      };
    });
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

    // Punchy beam envelope: snaps on, pulses hot, then collapses smoothly
    const rampIn = Math.min(1, t / 0.14);
    const fadeOut = t < 0.58 ? 1 : 1 - (t - 0.58) / 0.42;
    const pulse = 1 + Math.sin(time * 48) * 0.14;
    const beamRadiusScale = Math.max(0.001, rampIn * fadeOut * pulse);
    const beamOpacity = Math.min(1, rampIn) * fadeOut;

    if (originOrbRef.current && originOrbMatRef.current) {
      originOrbRef.current.scale.setScalar(Math.max(0.001, (0.58 + Math.sin(time * 36) * 0.1) * fadeOut));
      originOrbRef.current.rotation.y += dt * 10;
      originOrbMatRef.current.opacity = beamOpacity * 0.96;
    }
    if (coreBeamRef.current && coreBeamMatRef.current) {
      coreBeamRef.current.scale.set(beamRadiusScale, 1, beamRadiusScale);
      coreBeamMatRef.current.opacity = beamOpacity;
    }
    if (outerBeamRef.current && outerBeamMatRef.current) {
      outerBeamRef.current.scale.set(beamRadiusScale * 1.12, 1, beamRadiusScale * 1.12);
      outerBeamRef.current.rotation.y += dt * 15;
      outerBeamMatRef.current.opacity = beamOpacity * 0.78;
    }

    // 3 solar energy rings racing down the laser cylinder from enemy -> hero
    for (let i = 0; i < 3; i += 1) {
      const ring = pulseRingRefs.current[i];
      const mat = pulseRingMatRefs.current[i];
      const travel = (t * 2.1 + i * 0.33) % 1;
      if (ring) {
        ring.position.y = (-0.48 + travel * 0.96) * SOLAR_BEAM_LENGTH;
        const rs = (0.75 + Math.sin(travel * Math.PI) * 0.45) * Math.max(0.05, fadeOut);
        ring.scale.set(rs, rs, 1);
      }
      if (mat) mat.opacity = beamOpacity * 0.92;
    }

    // Fiery burst sphere & shockwave at hero [0, 1.0, 2.2]
    const easeOut = 1 - (1 - t) * (1 - t);
    if (burstOuterRef.current && burstOuterMatRef.current) {
      burstOuterRef.current.scale.setScalar(Math.max(0.001, 0.25 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 1.05));
      burstOuterRef.current.rotation.set(time * 5, time * 7, 0);
      burstOuterMatRef.current.opacity = fadeOut * 0.85;
    }
    if (burstInnerRef.current && burstInnerMatRef.current) {
      burstInnerRef.current.scale.setScalar(Math.max(0.001, 0.18 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.72));
      burstInnerRef.current.rotation.set(-time * 7, time * 6, 0);
      burstInnerMatRef.current.opacity = fadeOut * 0.98;
    }
    if (burstRingRef.current && burstRingMatRef.current) {
      const rs = 0.35 + easeOut * 2.15;
      burstRingRef.current.scale.set(rs, rs, 1);
      burstRingMatRef.current.opacity = (1 - t) * 0.94;
    }

    updateMagicShards(embers, emberRefs.current, emberMatRefs.current, time, 1 - t, 3.0, 'uniform');
  });

  return (
    <group ref={rootRef}>
      {/* Origin solar flare at enemy [0, 1.4, -2.0] */}
      <mesh ref={originOrbRef} position={[0, 1.4, -2.0]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial ref={originOrbMatRef} color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.8} flatShading transparent opacity={0.96} depthWrite={false} />
      </mesh>
      {/* Blazing dual-layer solar beam connecting [0, 1.4, -2.0] -> [0, 1.0, 2.2] */}
      <group position={SOLAR_BEAM_MID} rotation={[SOLAR_BEAM_RX, 0, 0]}>
        <mesh ref={coreBeamRef}>
          <cylinderGeometry args={[0.16, 0.16, SOLAR_BEAM_LENGTH, 8, 1, false]} />
          <meshStandardMaterial ref={coreBeamMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={3.0} flatShading transparent opacity={1} depthWrite={false} />
        </mesh>
        <mesh ref={outerBeamRef}>
          <cylinderGeometry args={[0.38, 0.38, SOLAR_BEAM_LENGTH, 8, 1, true]} />
          <meshStandardMaterial ref={outerBeamMatRef} color="#f97316" emissive="#fb923c" emissiveIntensity={2.5} flatShading transparent opacity={0.78} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} ref={(el) => { pulseRingRefs.current[idx] = el; }} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.5, 0.07, 5, 14]} />
            <meshStandardMaterial ref={(el) => { pulseRingMatRefs.current[idx] = el; }} color="#fde047" emissive="#f97316" emissiveIntensity={2.6} flatShading transparent opacity={0.92} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* Fiery burst sphere & embers at hero [0, 1.0, 2.2] */}
      <group position={[0, 1.0, 2.2]}>
        <mesh ref={burstOuterRef}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={burstOuterMatRef} color="#f97316" emissive="#ea580c" emissiveIntensity={2.5} flatShading transparent opacity={0.85} depthWrite={false} />
        </mesh>
        <mesh ref={burstInnerRef}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={burstInnerMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={3.0} flatShading transparent opacity={0.98} depthWrite={false} />
        </mesh>
        <mesh ref={burstRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.13, 5, 18]} />
          <meshStandardMaterial ref={burstRingMatRef} color="#fbbf24" emissive="#f97316" emissiveIntensity={2.6} flatShading transparent opacity={0.94} depthWrite={false} />
        </mesh>
        {embers.map((em, idx) => (
          <mesh key={idx} ref={(el) => { emberRefs.current[idx] = el; }}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial ref={(el) => { emberMatRefs.current[idx] = el; }} color={em.color} emissive={em.color} emissiveIntensity={2.4} flatShading transparent opacity={1} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EnemyFrostVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const spikeGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const spikeSpinRefs = useRef<(THREE.Group | null)[]>([]);
  const impactGroupRef = useRef<THREE.Group>(null);
  const groundRingRef = useRef<THREE.Mesh>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const groundRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const midRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shardRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shardMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.72;
  const impactStart = 0.24;

  const spikes = useMemo<FrostSpikeSpec[]>(
    () => [
      { delay: 0.0, flight: 0.26, startX: -0.62, startY: 0.22, yaw: 0.14 },
      { delay: 0.035, flight: 0.26, startX: -0.3, startY: -0.08, yaw: 0.07 },
      { delay: 0.07, flight: 0.26, startX: 0.0, startY: 0.34, yaw: 0.0 },
      { delay: 0.105, flight: 0.26, startX: 0.3, startY: -0.08, yaw: -0.07 },
      { delay: 0.14, flight: 0.26, startX: 0.62, startY: 0.22, yaw: -0.14 },
    ],
    [],
  );

  const shards = useMemo<ShardSpec[]>(() => {
    const palette = ['#cffafe', '#67e8f9', '#22d3ee', '#e0f2fe'];
    return Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + (event.id % 7) * 0.35;
      const speed = 2.7 + ((i * 23 + event.id) % 5) * 0.38;
      return {
        vx: Math.cos(angle) * speed,
        vy: 1.4 + ((i * 17 + event.id) % 4) * 0.4,
        vz: Math.sin(angle) * speed,
        rx: 9 + (i % 4) * 2.5,
        ry: 7 + ((i + 1) % 4) * 2.5,
        baseScale: 0.13 + (i % 3) * 0.035,
        color: palette[i % palette.length],
      };
    });
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    if (time >= duration) {
      root.visible = false;
      return;
    }

    // 5 sharp cyan ice spikes shooting from [0, 1.2, -2.0] -> [0, 1.0, 2.2]
    for (let i = 0; i < spikes.length; i += 1) {
      const sp = spikes[i];
      const group = spikeGroupRefs.current[i];
      const spinGroup = spikeSpinRefs.current[i];
      const localT = (time - sp.delay) / sp.flight;

      if (localT < 0 || localT >= 1) {
        if (group) group.visible = false;
        continue;
      }

      if (group) {
        group.visible = true;
        group.position.set(sp.startX * (1 - localT * 0.85), 1.2 + sp.startY * (1 - localT) + (1.0 - 1.2) * localT, -2.0 + 4.2 * localT);
        group.scale.setScalar(localT < 0.15 ? 0.4 + (localT / 0.15) * 0.6 : 1);
      }
      if (spinGroup) spinGroup.rotation.y += dt * 14;
    }

    // Frost ring impact at hero [0, 1.0, 2.2]
    const impactGroup = impactGroupRef.current;
    if (!impactGroup) return;
    if (time < impactStart) {
      impactGroup.visible = false;
      return;
    }
    impactGroup.visible = true;
    const it = Math.min(1, (time - impactStart) / (duration - impactStart));
    const iTime = time - impactStart;
    const easeOut = 1 - (1 - it) * (1 - it);
    const fade = 1 - it;

    if (groundRingRef.current && groundRingMatRef.current) {
      const gs = 0.35 + easeOut * 2.15;
      groundRingRef.current.scale.set(gs, gs, 1);
      groundRingMatRef.current.opacity = fade * 0.95;
    }
    if (midRingRef.current && midRingMatRef.current) {
      const ms = 0.3 + easeOut * 1.85;
      midRingRef.current.scale.set(ms, ms, 1);
      midRingRef.current.rotation.z += dt * 5;
      midRingMatRef.current.opacity = fade * 0.92;
    }
    updateMagicShards(shards, shardRefs.current, shardMatRefs.current, iTime, fade, 3.6, 'crystal');
  });

  return (
    <group ref={rootRef}>
      {/* 5 sharp translucent cyan ice-crystal spikes */}
      {spikes.map((sp, idx) => (
        <group key={idx} ref={(el) => { spikeGroupRefs.current[idx] = el; }} rotation={[FROST_PITCH_X, sp.yaw, 0]} visible={false}>
          <group ref={(el) => { spikeSpinRefs.current[idx] = el; }}>
            <mesh position={[0, 0.26, 0]}>
              <coneGeometry args={[0.13, 0.92, 5]} />
              <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={2.1} flatShading transparent opacity={0.82} roughness={0.15} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.38, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.13, 0.36, 5]} />
              <meshStandardMaterial color="#cffafe" emissive="#38bdf8" emissiveIntensity={2.3} flatShading transparent opacity={0.85} roughness={0.15} depthWrite={false} />
            </mesh>
          </group>
        </group>
      ))}
      {/* Frost ring & shattered ice burst at hero [0, 1.0, 2.2] */}
      <group ref={impactGroupRef} position={[0, 1.0, 2.2]} visible={false}>
        <mesh ref={groundRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.96, 0.12, 5, 16]} />
          <meshStandardMaterial ref={groundRingMatRef} color="#67e8f9" emissive="#06b6d4" emissiveIntensity={2.4} flatShading transparent opacity={0.95} depthWrite={false} />
        </mesh>
        <mesh ref={midRingRef} rotation={[-0.22, -0.34, 0]}>
          <torusGeometry args={[0.74, 0.085, 5, 12]} />
          <meshStandardMaterial ref={midRingMatRef} color="#cffafe" emissive="#38bdf8" emissiveIntensity={2.5} flatShading transparent opacity={0.92} depthWrite={false} />
        </mesh>
        {shards.map((sh, idx) => (
          <mesh key={idx} ref={(el) => { shardRefs.current[idx] = el; }}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial ref={(el) => { shardMatRefs.current[idx] = el; }} color={sh.color} emissive="#22d3ee" emissiveIntensity={2.1} flatShading transparent opacity={0.92} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EnemyDarkSlashVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const arm1Ref = useRef<THREE.Group>(null);
  const arm2Ref = useRef<THREE.Group>(null);
  const arc1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const blade1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const arc2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const blade2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const flashMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.5;

  const sparks = useMemo<ShardSpec[]>(() => {
    const palette = ['#ec4899', '#f43f5e', '#c026d3', '#ffe4e6'];
    return Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * Math.PI * 2 + (event.id % 5) * 0.35;
      const speed = 3.8 + ((i * 23 + event.id) % 6) * 0.45;
      return {
        vx: Math.cos(angle) * speed,
        vy: 0.8 + ((i * 19 + event.id) % 5) * 0.42,
        vz: Math.sin(angle) * speed * 0.85,
        rx: 8 + (i % 4) * 3,
        ry: 7 + ((i + 1) % 4) * 3,
        baseScale: 0.12 + (i % 2) * 0.04,
        color: palette[i % palette.length],
      };
    });
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const time = elapsedRef.current;
    const t = time / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    // Arm 1: first diagonal slash rip
    const t1 = Math.min(1, time / (duration * 0.88));
    const e1 = 1 - (1 - t1) * (1 - t1);
    const op1 = t1 < 0.16 ? t1 / 0.16 : 1 - (t1 - 0.16) / 0.84;
    if (arm1Ref.current) arm1Ref.current.scale.set(0.2 + e1 * 1.28, 1.15 - t1 * 0.55, 1 + e1 * 0.25);
    if (arc1MatRef.current) arc1MatRef.current.opacity = op1 * 0.98;
    if (blade1MatRef.current) blade1MatRef.current.opacity = op1;

    // Arm 2: rapid 2nd cross slash rip completing the X!
    const delay2 = 0.065;
    if (arm2Ref.current) {
      if (time < delay2) {
        arm2Ref.current.visible = false;
      } else {
        arm2Ref.current.visible = true;
        const t2 = Math.min(1, (time - delay2) / (duration - delay2));
        const e2 = 1 - (1 - t2) * (1 - t2);
        const op2 = t2 < 0.16 ? t2 / 0.16 : 1 - (t2 - 0.16) / 0.84;
        arm2Ref.current.scale.set(0.2 + e2 * 1.28, 1.15 - t2 * 0.55, 1 + e2 * 0.25);
        if (arc2MatRef.current) arc2MatRef.current.opacity = op2 * 0.98;
        if (blade2MatRef.current) blade2MatRef.current.opacity = op2;
      }
    }

    // Center magenta-crimson flash burst
    if (flashRef.current && flashMatRef.current) {
      const ft = Math.min(1, t / 0.5);
      const fs = 0.72 * (1 - ft * 0.8) * (0.4 + Math.sin(ft * Math.PI) * 0.95);
      flashRef.current.scale.setScalar(Math.max(0.001, fs));
      flashRef.current.rotation.set(time * 8, time * 9, 0);
      flashMatRef.current.opacity = (1 - ft) * 0.95;
    }

    updateMagicShards(sparks, sparkRefs.current, sparkMatRefs.current, time, 1 - t, 3.6, 'stretch');
  });

  return (
    <group ref={rootRef} position={[0, 1.1, 2.0]}>
      {/* Bold magenta-crimson X-cross angled toward viewer */}
      <group rotation={[-0.2, -0.34, 0]}>
        <group rotation={[0, 0, Math.PI * 0.25]}>
          <group ref={arm1Ref}>
            <mesh position={[0, -0.82, 0]} rotation={[0, 0, Math.PI * 0.14]}>
              <torusGeometry args={[1.38, 0.15, 6, 18, Math.PI * 0.72]} />
              <meshStandardMaterial ref={arc1MatRef} color="#e11d48" emissive="#ec4899" emissiveIntensity={2.6} flatShading transparent opacity={0.98} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh scale={[1.82, 0.16, 0.14]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial ref={blade1MatRef} color="#fdf2f8" emissive="#f43f5e" emissiveIntensity={2.9} flatShading transparent opacity={1} depthWrite={false} />
            </mesh>
          </group>
        </group>
        <group rotation={[0, 0, -Math.PI * 0.25]}>
          <group ref={arm2Ref} visible={false}>
            <mesh position={[0, -0.82, 0]} rotation={[0, 0, Math.PI * 0.14]}>
              <torusGeometry args={[1.38, 0.15, 6, 18, Math.PI * 0.72]} />
              <meshStandardMaterial ref={arc2MatRef} color="#db2777" emissive="#f43f5e" emissiveIntensity={2.6} flatShading transparent opacity={0.98} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh scale={[1.82, 0.16, 0.14]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial ref={blade2MatRef} color="#fce7f3" emissive="#ec4899" emissiveIntensity={2.9} flatShading transparent opacity={1} depthWrite={false} />
            </mesh>
          </group>
        </group>
      </group>
      {/* Center flash */}
      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial ref={flashMatRef} color="#fdf2f8" emissive="#ec4899" emissiveIntensity={2.7} flatShading transparent opacity={0.95} depthWrite={false} />
      </mesh>
      {/* Magenta-crimson sparks */}
      {sparks.map((sp, idx) => (
        <mesh key={idx} ref={(el) => { sparkRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={(el) => { sparkMatRefs.current[idx] = el; }} color={sp.color} emissive={sp.color} emissiveIntensity={2.4} flatShading transparent opacity={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
