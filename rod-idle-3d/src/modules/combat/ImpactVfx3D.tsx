import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent, FloatingDamage } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getDashRingGeometry, getStarSpikeGeometry } from '../../shared/vfxGeometry';
import {
  BulwarkShieldVfx,
  ExecutionCleaveVfx,
  PommelTremorVfx,
  SlashArcVfx,
  SunderThrustVfx,
  WarCryVfx,
  WhirlwindVfx,
} from '../skills';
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
import type { GetCameraView } from './cameraViews';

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
  const comboDir = event.comboDir ?? 1;
  const duration = isDeath ? 0.62 : 0.34;
  const count = isDeath ? 12 : isCrit ? 9 : 6;

  const shards = useMemo<ShardSpec[]>(() => {
    const palette = isDeath
      ? ['#fde047', '#f97316', '#38bdf8', '#ffffff']
      : isCrit
        ? ['#fffbeb', '#fbbf24', '#f97316']
        : ['#fde047', '#38bdf8', '#ffffff'];

    const list: ShardSpec[] = [];
    for (let i = 0; i < count; i += 1) {
      if (isDeath) {
        const angle = (i / count) * Math.PI * 2 + (event.id % 7) * 0.45;
        const speed = 2.6 + ((i * 37 + event.id) % 10) * 0.14;
        const up = 1.8 + ((i * 19 + event.id) % 8) * 0.16;
        list.push({
          vx: Math.cos(angle) * speed,
          vy: up,
          vz: Math.sin(angle) * speed,
          rx: 4 + (i % 4) * 2.5,
          ry: 3 + ((i + 2) % 4) * 2.5,
          baseScale: 0.18 + (i % 3) * 0.05,
          color: palette[i % palette.length],
        });
      } else {
        // Tangential blade exit spray: forehand (+1) exits toward -X/down-left; backhand (-1) exits toward +X
        const exitSignX = -comboDir;
        const isRebound = i === count - 1;
        const spread = i / Math.max(1, count - 1) - 0.5;
        const speed = (isCrit ? 3.4 : 2.55) + ((i * 31 + event.id) % 7) * 0.24;
        list.push({
          vx: (isRebound ? -exitSignX * 0.45 : exitSignX * (0.85 + Math.abs(spread) * 0.4)) * speed,
          vy: (comboDir === 1 ? 0.65 - spread * 0.8 : 1.15 + spread * 0.65) * (isCrit ? 1.25 : 1.05),
          vz: (-0.55 + Math.sin((i + event.id) * 1.7) * 0.65) * speed * 0.65,
          rx: 6 + (i % 4) * 2.8,
          ry: 5 + ((i + 2) % 4) * 2.8,
          baseScale: (isCrit ? 0.125 : 0.1) + (i % 2) * 0.035,
          color: palette[i % palette.length],
        });
      }
    }
    return list;
  }, [comboDir, count, event.id, isCrit, isDeath]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    elapsedRef.current += Math.min(getCombatDelta(delta), 0.05);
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
        mesh.position.set(spec.vx * time, spec.vy * time - 3.6 * time * time, spec.vz * time);
        mesh.rotation.set(spec.rx * time, spec.ry * time, 0);
        const s = Math.max(0.001, spec.baseScale * (0.35 + fade * 0.85));
        if (isDeath) mesh.scale.setScalar(s);
        else mesh.scale.set(s * 1.45, s * 0.65, s * 0.75);
      }
      if (mat) mat.opacity = fade;
    }
  });

  return (
    <group ref={groupRef} position={[event.originX ?? 0, 1.1, event.originZ ?? -2.2]}>
      {shards.map((spec, idx) => (
        <mesh key={idx} ref={(el) => { shardRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => { matRefs.current[idx] = el; }}
            color={spec.color}
            emissive={spec.color}
            emissiveIntensity={isCrit ? 1.85 : 1.35}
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

export function ClashSparkVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const starARef = useRef<THREE.Mesh>(null);
  const starBRef = useRef<THREE.Mesh>(null);
  const starAMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starBMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.28;
  const starGeo = useMemo(() => getStarSpikeGeometry(), []);

  const sparks = useMemo<ShardSpec[]>(() => {
    const palette = ['#fffbeb', '#fde047', '#fbbf24', '#f97316'];
    return Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + (event.id % 5) * 0.38;
      const speed = 3.2 + ((i * 23 + event.id) % 5) * 0.42;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.85 + 0.65,
        vz: (i % 2 === 0 ? 1 : -1) * 0.65 + Math.cos(angle * 2) * 0.4,
        rx: 9 + (i % 3) * 3,
        ry: 7 + ((i + 1) % 3) * 3,
        baseScale: 0.095 + (i % 2) * 0.03,
        color: palette[i % palette.length],
      };
    });
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(getCombatDelta(delta), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const snap = t < 0.2 ? t / 0.2 : 1;
    const fade = t < 0.22 ? 1 : 1 - (t - 0.22) / 0.78;
    const starScale = Math.max(0.001, (0.24 + snap * 0.48) * (0.45 + fade * 0.65));

    if (starARef.current && starAMatRef.current) {
      starARef.current.scale.setScalar(starScale);
      starARef.current.rotation.z += dt * 4.2;
      starAMatRef.current.opacity = fade * 0.92;
    }
    if (starBRef.current && starBMatRef.current) {
      starBRef.current.scale.setScalar(starScale * 0.82);
      starBRef.current.rotation.z -= dt * 5.0;
      starBMatRef.current.opacity = fade * 0.78;
    }

    const time = elapsedRef.current;
    const sparkFade = 1 - t;
    for (let i = 0; i < sparks.length; i += 1) {
      const mesh = sparkRefs.current[i];
      const mat = sparkMatRefs.current[i];
      const sp = sparks[i];
      if (mesh) {
        mesh.position.set(sp.vx * time, sp.vy * time - 3.2 * time * time, sp.vz * time);
        mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
        const s = Math.max(0.001, sp.baseScale * (0.4 + sparkFade * 0.85));
        mesh.scale.set(s * 0.7, s * 1.75, s * 0.7);
      }
      if (mat) mat.opacity = sparkFade;
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.15, 0]}>
      <mesh ref={starARef} geometry={starGeo} rotation={[0, -0.38, 0.2]}>
        <meshStandardMaterial ref={starAMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={2.5} flatShading transparent opacity={0.92} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={starBRef} geometry={starGeo} rotation={[0, Math.PI * 0.5 - 0.38, -0.35]}>
        <meshStandardMaterial ref={starBMatRef} color="#fef08a" emissive="#f97316" emissiveIntensity={2.2} flatShading transparent opacity={0.78} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {sparks.map((sp, idx) => (
        <mesh key={idx} ref={(el) => { sparkRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={(el) => { sparkMatRefs.current[idx] = el; }} color={sp.color} emissive={sp.color} emissiveIntensity={2.2} flatShading transparent opacity={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function DashRingVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const elapsedRef = useRef(0);
  const duration = 0.28;
  const ringGeo = useMemo(() => getDashRingGeometry(), []);
  const ringColor = event.color ?? '#e2e8f0';
  const zPos = event.originZ ?? 2.2;

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    elapsedRef.current += Math.min(getCombatDelta(delta), 0.05);
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    const fade = 1 - t;
    if (outerRef.current && outerMatRef.current) {
      const s = 0.55 + easeOut * 1.45;
      outerRef.current.scale.set(s, s, 1);
      outerMatRef.current.opacity = fade * 0.34;
    }
    if (innerRef.current && innerMatRef.current) {
      const s = 0.38 + easeOut * 1.05;
      innerRef.current.scale.set(s, s, 1);
      innerMatRef.current.opacity = fade * 0.24;
    }
  });

  return (
    <group ref={rootRef} position={[event.originX ?? 0, 0.05, zPos]}>
      <mesh ref={outerRef} geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial ref={outerMatRef} color={ringColor} emissive={ringColor} emissiveIntensity={1.15} flatShading transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={innerRef} geometry={ringGeo} position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0.25]}>
        <meshStandardMaterial ref={innerMatRef} color="#ffffff" emissive={ringColor} emissiveIntensity={1.25} flatShading transparent opacity={0.24} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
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
    const dt = Math.min(getCombatDelta(delta), 0.05);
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
        <meshStandardMaterial ref={ringMatRef} color="#ef4444" emissive="#f97316" emissiveIntensity={1.6} flatShading transparent opacity={0.95} depthWrite={false} />
      </mesh>
      <mesh ref={pillarRef} position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.9, 1.35, 2.2, 8, 1, true]} />
        <meshStandardMaterial ref={pillarMatRef} color="#f97316" emissive="#ef4444" emissiveIntensity={1.4} flatShading transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

interface CombatVfxProps {
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  /** Camera of the look on screen; left out in 3D */
  getView?: GetCameraView;
}

export function CombatVfx({ vfxEvents, floatingDamages, getView }: CombatVfxProps) {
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
          case 'sunder_thrust':
            return <SunderThrustVfx key={event.id} event={event} />;
          case 'pommel_tremor':
            return <PommelTremorVfx key={event.id} />;
          case 'execution_cleave':
            return <ExecutionCleaveVfx key={event.id} event={event} />;
          case 'enemy_hit':
          case 'enemy_death':
            return <HitBurstVfx key={event.id} event={event} />;
          case 'clash_spark':
            return <ClashSparkVfx key={event.id} event={event} />;
          case 'dash_ring':
            return <DashRingVfx key={event.id} event={event} />;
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

      <BulwarkShieldVfx />

      <FloatingDamageNumbers floatingDamages={floatingDamages} getView={getView} />
    </group>
  );
}
