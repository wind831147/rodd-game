import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent, FloatingDamage } from '../../shared/types';
import { SlashArcVfx, WarCryVfx, WhirlwindVfx } from '../skills';
import {
  EnemyAcidVfx,
  EnemyDarkSlashVfx,
  EnemyFrostVfx,
  EnemySlamVfx,
  EnemySolarVfx,
  EnemyStrikeVfx,
} from '../enemies';
import { PortalFlashVfx } from '../world';
import { FloatingDamageNumbers } from '../health';

interface ShardSpec {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  baseScale: number;
  color: string;
}

export function HitBurstVfx({ event }: { event: CombatVfxEvent }) {
  const groupRef = useRef<THREE.Group>(null);
  const shardRefs = useRef<(THREE.Mesh | null)[]>([]);
  const matRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);

  const isDeath = event.type === 'enemy_death';
  const isCrit = Boolean(event.isCrit);
  const duration = isDeath ? 0.62 : 0.34;
  const count = isDeath ? 12 : isCrit ? 9 : 6;

  const shards = useMemo<ShardSpec[]>(() => {
    const palette = isDeath
      ? ['#fde047', '#f97316', '#38bdf8', '#ffffff']
      : isCrit
        ? ['#fbbf24', '#f97316', '#fef08a']
        : ['#fde047', '#38bdf8', '#ffffff'];

    const list: ShardSpec[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (event.id % 7) * 0.45;
      const speed = (isDeath ? 2.6 : 1.8) + ((i * 37 + event.id) % 10) * 0.14;
      const up = (isDeath ? 1.8 : 1.0) + ((i * 19 + event.id) % 8) * 0.16;
      list.push({
        vx: Math.cos(angle) * speed,
        vy: up,
        vz: Math.sin(angle) * speed,
        rx: 4 + (i % 4) * 2.5,
        ry: 3 + ((i + 2) % 4) * 2.5,
        baseScale: isDeath ? 0.18 + (i % 3) * 0.05 : 0.11 + (i % 2) * 0.04,
        color: palette[i % palette.length],
      });
    }
    return list;
  }, [count, event.id, isCrit, isDeath]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      group.visible = false;
      return;
    }

    const time = elapsedRef.current;
    const fade = 1 - t;
    for (let i = 0; i < shards.length; i += 1) {
      const mesh = shardRefs.current[i];
      const mat = matRefs.current[i];
      const spec = shards[i];
      if (mesh) {
        mesh.position.set(
          spec.vx * time,
          spec.vy * time - 3.6 * time * time,
          spec.vz * time,
        );
        mesh.rotation.set(spec.rx * time, spec.ry * time, 0);
        mesh.scale.setScalar(Math.max(0.001, spec.baseScale * (0.35 + fade * 0.85)));
      }
      if (mat) {
        mat.opacity = fade;
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, 1.1, -2.2]}>
      {shards.map((spec, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            shardRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              matRefs.current[idx] = el;
            }}
            color={spec.color}
            emissive={spec.color}
            emissiveIntensity={1.3}
            flatShading
            transparent
            opacity={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function BossSpawnVfx() {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pillarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const elapsedRef = useRef(0);
  const duration = 0.85;

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      group.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    if (ringRef.current) {
      const s = 0.5 + easeOut * 3.0;
      ringRef.current.scale.set(s, s, 1);
    }
    if (pillarRef.current) {
      pillarRef.current.scale.set(1.2 - easeOut * 0.4, 0.5 + easeOut * 2.2, 1.2 - easeOut * 0.4);
      pillarRef.current.position.y = 1.0 + easeOut * 1.5;
      pillarRef.current.rotation.y += dt * 3.5;
    }

    const opacity = 1 - t;
    if (ringMatRef.current) ringMatRef.current.opacity = opacity * 0.95;
    if (pillarMatRef.current) pillarMatRef.current.opacity = opacity * 0.45;
  });

  return (
    <group ref={groupRef} position={[0, 0.08, -2.2]}>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.1, 0.14, 6, 20]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color="#ef4444"
          emissive="#f97316"
          emissiveIntensity={1.6}
          flatShading
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={pillarRef} position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.9, 1.35, 2.2, 8, 1, true]} />
        <meshStandardMaterial
          ref={pillarMatRef}
          color="#f97316"
          emissive="#ef4444"
          emissiveIntensity={1.4}
          flatShading
          transparent
          opacity={0.45}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

interface CombatVfxProps {
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
}

export function CombatVfx({ vfxEvents, floatingDamages }: CombatVfxProps) {
  return (
    <group name="combat-vfx">
      {vfxEvents.map((event) => {
        switch (event.type) {
          case 'slash':
          case 'heavy_cleave':
            return <SlashArcVfx key={event.id} event={event} />;
          case 'whirlwind':
            return <WhirlwindVfx key={event.id} />;
          case 'war_cry':
            return <WarCryVfx key={event.id} />;
          case 'enemy_hit':
          case 'enemy_death':
            return <HitBurstVfx key={event.id} event={event} />;
          case 'boss_spawn':
            return <BossSpawnVfx key={event.id} />;
          case 'enemy_strike':
            return <EnemyStrikeVfx key={event.id} event={event} />;
          case 'enemy_acid':
            return <EnemyAcidVfx key={event.id} event={event} />;
          case 'enemy_slam':
            return <EnemySlamVfx key={event.id} event={event} />;
          case 'enemy_solar':
            return <EnemySolarVfx key={event.id} event={event} />;
          case 'enemy_frost':
            return <EnemyFrostVfx key={event.id} event={event} />;
          case 'enemy_dark_slash':
            return <EnemyDarkSlashVfx key={event.id} event={event} />;
          case 'portal_flash':
            return <PortalFlashVfx key={event.id} event={event} />;
          default:
            return null;
        }
      })}

      <FloatingDamageNumbers floatingDamages={floatingDamages} />
    </group>
  );
}
