import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getStarSpikeGeometry } from '../../shared/vfxGeometry';
import { useGameStore } from '../../store/gameStore';

// Shared by every cast, so a fight never builds new geometry
const HEX_FACE = new THREE.CircleGeometry(0.92, 6);
const HEX_EDGE = new THREE.RingGeometry(0.88, 1, 6);
const HEX_CORE = new THREE.RingGeometry(0.4, 0.46, 6);
/** One unit long and pointed at both ends, to be stretched from the hero through the target */
const LANCE = new THREE.OctahedronGeometry(0.5, 0);
const SHARD = new THREE.TetrahedronGeometry(1, 0);

const HERO_Z = 2.2;
const UNFOLD_SEC = 0.5;

const LIGHT_MAT = {
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
} as const;

/**
 * 不動壁壘: a hexagonal shield unfolds in front of the hero, then only its thin edge stays until the
 * time is up. It follows the remaining time in the store, because effect events live barely a second.
 */
export function BulwarkShieldVfx() {
  const groupRef = useRef<THREE.Group>(null);
  const faceMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const edgeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ageRef = useRef(0);
  const lastRemainingRef = useRef(0);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const { bulwarkRemaining: remaining, combatPhase } = useGameStore.getState();
    // The time jumps up only when the shield is raised again
    if (remaining > lastRemainingRef.current) ageRef.current = 0;
    lastRemainingRef.current = remaining;
    group.visible = remaining > 0 && combatPhase === 'fighting';
    if (!group.visible) return;

    ageRef.current += Math.min(Math.max(0, getCombatDelta(delta)), 0.05);
    const open = Math.min(1, ageRef.current / UNFOLD_SEC);
    const ease = 1 - (1 - open) * (1 - open);
    // The last half second fades, so the end can be seen coming
    const fade = Math.min(1, remaining / 0.5);
    group.scale.setScalar(0.35 + ease * 0.75);
    group.rotation.z = (1 - ease) * 0.9;
    if (faceMatRef.current) faceMatRef.current.opacity = (0.05 + (1 - open) * 0.38) * fade;
    if (coreMatRef.current) coreMatRef.current.opacity = (0.1 + (1 - open) * 0.45) * fade;
    if (edgeMatRef.current) edgeMatRef.current.opacity = (0.34 + (1 - open) * 0.22) * fade;
  });

  return (
    <group ref={groupRef} position={[0, 0.92, HERO_Z - 0.85]} visible={false}>
      <mesh geometry={HEX_FACE}>
        <meshBasicMaterial ref={faceMatRef} color="#38bdf8" opacity={0} {...LIGHT_MAT} />
      </mesh>
      <mesh geometry={HEX_CORE} position={[0, 0, 0.01]}>
        <meshBasicMaterial ref={coreMatRef} color="#a5f3fc" opacity={0} {...LIGHT_MAT} />
      </mesh>
      <mesh geometry={HEX_EDGE} position={[0, 0, 0.02]}>
        <meshBasicMaterial ref={edgeMatRef} color="#67e8f9" opacity={0} {...LIGHT_MAT} />
      </mesh>
    </group>
  );
}

const THRUST_SEC = 0.42;
/** The light follows the dash and leaves on the far side of the target */
const LANCE_START_Z = 1.6;
const LANCE_OVERSHOOT = 2.2;
/** Direction and spin of each plate shard; they fly on past the target */
const SHARDS = [
  [-1.5, 1.7, -0.7, 5],
  [1.6, 1.4, -0.9, -6],
  [-0.8, 2.5, -1.5, 7],
  [0.9, 2.2, -1.3, -4],
  [-2.0, 0.6, -0.3, 6],
  [2.1, 0.7, -0.4, -7],
] as const;

/** 裂甲突刺: one straight line of light through the target and plates that break off. No arcs */
export function SunderThrustVfx({ event }: { event: CombatVfxEvent }) {
  const groupRef = useRef<THREE.Group>(null);
  const lanceRef = useRef<THREE.Group>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const shardRefs = useRef<(THREE.Mesh | null)[]>([]);
  const outerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flashMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ageRef = useRef(0);

  const x = event.originX ?? 0;
  const z = event.originZ ?? -2.2;
  const aim = Math.atan2(-x, LANCE_START_Z - z);
  const reach = Math.hypot(x, LANCE_START_Z - z) + LANCE_OVERSHOOT;

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(Math.max(0, getCombatDelta(delta)), 0.05);
    if (dt <= 0 && ageRef.current > 0) return;
    ageRef.current += dt;
    const t = ageRef.current / THRUST_SEC;
    group.visible = t < 1;
    if (t >= 1) return;

    const thin = (1 - t) * (1 - t);
    if (lanceRef.current) lanceRef.current.scale.set(1 - t, 1 - t, 1);
    if (outerMatRef.current) outerMatRef.current.opacity = 0.56 * (1 - t);
    if (coreMatRef.current) coreMatRef.current.opacity = 0.6 * (1 - t);
    if (flashRef.current) flashRef.current.scale.setScalar(0.5 + t * 1.3);
    if (flashMatRef.current) flashMatRef.current.opacity = 0.56 * thin;
    const age = ageRef.current;
    for (let i = 0; i < SHARDS.length; i += 1) {
      const shard = shardRefs.current[i];
      if (!shard) continue;
      const [vx, vy, vz, spin] = SHARDS[i];
      shard.position.set(vx * age, vy * age - 2.6 * age * age, vz * age);
      shard.rotation.set(spin * age, spin * age * 0.7, 0);
      shard.scale.setScalar(0.17 * (1 - t * 0.7));
    }
  });

  return (
    <group ref={groupRef}>
      <group position={[0, 1.05, LANCE_START_Z]} rotation={[0, aim, 0]}>
        <group ref={lanceRef}>
          <mesh geometry={LANCE} position={[0, 0, -reach * 0.5]} scale={[0.36, 0.36, reach]}>
            <meshBasicMaterial ref={outerMatRef} color="#fb923c" opacity={0.5} {...LIGHT_MAT} />
          </mesh>
          <mesh geometry={LANCE} position={[0, 0, -reach * 0.5]} scale={[0.15, 0.15, reach]}>
            <meshBasicMaterial ref={coreMatRef} color="#fff7ed" opacity={0.6} {...LIGHT_MAT} />
          </mesh>
        </group>
      </group>
      <group position={[x, 1.05, z + 0.5]}>
        <mesh ref={flashRef} geometry={getStarSpikeGeometry()}>
          <meshBasicMaterial ref={flashMatRef} color="#fed7aa" opacity={0.56} {...LIGHT_MAT} />
        </mesh>
        {SHARDS.map((shard, i) => (
          <mesh key={shard[0]} geometry={SHARD} ref={(el) => { shardRefs.current[i] = el; }} scale={0.17}>
            <meshStandardMaterial color={i % 2 ? '#cbd5e1' : '#fbbf24'} emissive="#f97316" emissiveIntensity={0.55} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  );
}
