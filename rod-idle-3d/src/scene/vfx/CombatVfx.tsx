import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { CombatVfxEvent, FloatingDamage } from '../../game/types';

interface CombatVfxProps {
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
}

const FLOAT_STYLE_ID = 'rod-combat-vfx-float-style';

const SOLAR_BEAM_DY = 1.0 - 1.4;
const SOLAR_BEAM_DZ = 2.2 - -2.0;
const SOLAR_BEAM_LENGTH = Math.hypot(0, SOLAR_BEAM_DY, SOLAR_BEAM_DZ);
const SOLAR_BEAM_MID: [number, number, number] = [0, 1.2, 0.1];
const SOLAR_BEAM_RX = Math.atan2(SOLAR_BEAM_DZ, SOLAR_BEAM_DY);

const FROST_PITCH_X = Math.atan2(4.2, -0.2);

function ensureFloatKeyframes(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(FLOAT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FLOAT_STYLE_ID;
  style.textContent = `
    @keyframes rodFloatUpFade {
      0% {
        opacity: 0;
        transform: translate(-50%, 8px) scale(0.75);
      }
      16% {
        opacity: 1;
        transform: translate(-50%, -6px) scale(1.12);
      }
      35% {
        opacity: 1;
        transform: translate(-50%, -18px) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -56px) scale(0.92);
      }
    }
  `;
  document.head.appendChild(style);
}

function formatDamageNumber(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  if (rounded >= 1_000_000) return `${(rounded / 1_000_000).toFixed(1)}M`;
  if (rounded >= 10_000) return `${(rounded / 1_000).toFixed(1)}K`;
  return rounded.toLocaleString();
}

interface ShardSpec {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  baseScale: number;
  color: string;
}

function SlashArcVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const arcGroupRef = useRef<THREE.Group>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flashMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shockGroupRef = useRef<THREE.Group>(null);
  const shockOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shockInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);

  const isHeavy = event.type === 'heavy_cleave';
  const isCrit = Boolean(event.isCrit);
  const duration = isHeavy ? 0.42 : 0.24;
  const tiltZ = useMemo(() => (event.id % 2 === 0 ? 1 : -1) * (isHeavy ? 0.3 : 0.48), [event.id, isHeavy]);

  const sparks = useMemo(() => {
    const count = isHeavy ? 12 : isCrit ? 8 : 6;
    const palette = isHeavy
      ? ['#fffbeb', '#fde047', '#f97316', '#fb923c']
      : isCrit
        ? ['#fffbeb', '#fbbf24', '#f97316']
        : ['#fffbeb', '#fde047', '#38bdf8'];
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + (event.id % 5) * 0.4;
      const speed = (isHeavy ? 6.6 : 4.4) + ((i * 23 + event.id) % 7) * 0.46;
      const up = (isHeavy ? 1.2 : 0.8) + ((i * 17 + event.id) % 6) * 0.48;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
        vz: Math.sin(angle) * speed * 0.85,
        rx: 7 + (i % 4) * 3,
        ry: 6 + ((i + 1) % 4) * 3,
        scale: isHeavy ? 0.17 + (i % 3) * 0.05 : 0.1 + (i % 2) * 0.035,
        color: palette[i % palette.length],
      };
    });
  }, [event.id, isCrit, isHeavy]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    if (arcGroupRef.current) {
      const scale = (isHeavy ? 1.28 : 0.92) + easeOut * (isHeavy ? 1.18 : 0.62);
      arcGroupRef.current.scale.setScalar(scale);
      arcGroupRef.current.rotation.y = -1.2 + easeOut * (isHeavy ? 2.55 : 2.35);
      arcGroupRef.current.position.z = 0.35 - easeOut * (isHeavy ? 0.85 : 0.7);
    }

    const arcOpacity = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
    if (outerMatRef.current) outerMatRef.current.opacity = arcOpacity * 0.98;
    if (innerMatRef.current) innerMatRef.current.opacity = arcOpacity * 0.95;

    // Heavy Cleave wide fiery ground shockwave ring
    if (isHeavy && shockGroupRef.current) {
      const shockScale = 0.55 + easeOut * 3.05;
      shockGroupRef.current.scale.set(shockScale, 1, shockScale);
      shockGroupRef.current.rotation.y += Math.min(delta, 0.05) * 3.2;
      const shockOpacity = (1 - t) * 0.95;
      if (shockOuterMatRef.current) shockOuterMatRef.current.opacity = shockOpacity;
      if (shockInnerMatRef.current) shockInnerMatRef.current.opacity = shockOpacity * 0.9;
    }

    // Bright white-gold impact flash sphere pops fast then vanishes
    if (flashRef.current && flashMatRef.current) {
      const flashT = Math.min(1, t / 0.45);
      const flashScale =
        (isHeavy ? 1.05 : isCrit ? 0.62 : 0.46) *
        (1 - flashT * 0.82) *
        (0.42 + Math.sin(flashT * Math.PI) * 0.95);
      flashRef.current.scale.setScalar(Math.max(0.001, flashScale));
      flashMatRef.current.opacity = (1 - flashT) * 0.98;
    }

    // Fast, wide low-poly spark shards
    const time = elapsedRef.current;
    const sparkFade = 1 - t;
    for (let i = 0; i < sparks.length; i += 1) {
      const mesh = sparkRefs.current[i];
      const mat = sparkMatRefs.current[i];
      const sp = sparks[i];
      if (mesh) {
        mesh.position.set(sp.vx * time, sp.vy * time - 4.2 * time * time, sp.vz * time);
        mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
        mesh.scale.set(
          sp.scale * (0.4 + sparkFade * 0.85),
          sp.scale * (0.4 + sparkFade * 0.85),
          sp.scale * (1.25 + sparkFade * 1.45),
        );
      }
      if (mat) {
        mat.opacity = sparkFade;
      }
    }
  });

  const outerColor = isHeavy ? '#f97316' : isCrit ? '#fbbf24' : '#fde047';
  const innerColor = isHeavy ? '#fffbeb' : isCrit ? '#fef08a' : '#7dd3fc';

  return (
    <group ref={rootRef} position={[0, 1.15, -1.35]}>
      {/* Dual-layer glowing crescent arc */}
      <group ref={arcGroupRef} rotation={[Math.PI * 0.46, -1.2, tiltZ]}>
        <mesh>
          <torusGeometry
            args={[isHeavy ? 2.05 : 1.28, isHeavy ? 0.26 : 0.12, 6, 18, isHeavy ? Math.PI * 1.08 : Math.PI * 0.98]}
          />
          <meshStandardMaterial
            ref={outerMatRef}
            color={outerColor}
            emissive={isHeavy ? '#fb923c' : outerColor}
            emissiveIntensity={isHeavy ? 2.6 : isCrit ? 1.9 : 1.4}
            flatShading
            transparent
            opacity={0.98}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <torusGeometry
            args={[isHeavy ? 1.7 : 1.08, isHeavy ? 0.15 : 0.065, 5, 16, isHeavy ? Math.PI * 0.98 : Math.PI * 0.9]}
          />
          <meshStandardMaterial
            ref={innerMatRef}
            color={innerColor}
            emissive={isHeavy ? '#fde047' : innerColor}
            emissiveIntensity={isHeavy ? 2.5 : 1.8}
            flatShading
            transparent
            opacity={0.95}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Bold fiery shockwave ring for Heavy Cleave */}
      {isHeavy && (
        <group ref={shockGroupRef} position={[0, -1.03, -0.65]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.18, 0.16, 6, 20]} />
            <meshStandardMaterial
              ref={shockOuterMatRef}
              color="#f97316"
              emissive="#fb923c"
              emissiveIntensity={2.6}
              flatShading
              transparent
              opacity={0.95}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0.3]}>
            <torusGeometry args={[0.88, 0.095, 5, 16]} />
            <meshStandardMaterial
              ref={shockInnerMatRef}
              color="#fffbeb"
              emissive="#fde047"
              emissiveIntensity={2.7}
              flatShading
              transparent
              opacity={0.9}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Bright white-gold impact flash sphere */}
      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={flashMatRef}
          color="#fffbeb"
          emissive="#fde047"
          emissiveIntensity={isHeavy ? 2.8 : 2.2}
          flatShading
          transparent
          opacity={0.98}
          depthWrite={false}
        />
      </mesh>

      {/* Fast, wide low-poly spark shards */}
      {sparks.map((sp, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              sparkMatRefs.current[idx] = el;
            }}
            color={sp.color}
            emissive={sp.color}
            emissiveIntensity={isHeavy ? 2.4 : 1.7}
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

function WhirlwindVfx() {
  const rootRef = useRef<THREE.Group>(null);
  const vortexRef = useRef<THREE.Group>(null);
  const groundWaveRef = useRef<THREE.Mesh>(null);
  const ring1MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring2MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ring3MatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bladeMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.56;

  const blades = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        baseAngle: (i / 6) * Math.PI * 2,
        yOffset: -0.25 + (i % 3) * 0.34,
        color: i % 2 === 0 ? '#38bdf8' : '#fde047',
      })),
    [],
  );

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    const opacity = t < 0.14 ? t / 0.14 : (1 - (t - 0.14) / 0.86) * 0.98;

    if (vortexRef.current) {
      const radialScale = 0.55 + easeOut * 3.15;
      vortexRef.current.scale.set(radialScale, 1 + easeOut * 0.45, radialScale);
      vortexRef.current.rotation.y += dt * 18;
    }

    if (groundWaveRef.current) {
      const groundScale = 0.65 + easeOut * 3.55;
      groundWaveRef.current.scale.set(groundScale, groundScale, 1);
    }

    if (ring1MatRef.current) ring1MatRef.current.opacity = opacity;
    if (ring2MatRef.current) ring2MatRef.current.opacity = opacity * 0.92;
    if (ring3MatRef.current) ring3MatRef.current.opacity = opacity * 0.9;
    if (groundMatRef.current) groundMatRef.current.opacity = (1 - t) * 0.92;

    const orbitRadius = 1.05 + easeOut * 2.95;
    const spin = elapsedRef.current * 13;
    for (let i = 0; i < blades.length; i += 1) {
      const mesh = bladeRefs.current[i];
      const mat = bladeMatRefs.current[i];
      const b = blades[i];
      if (mesh) {
        const angle = b.baseAngle + spin;
        mesh.position.set(
          Math.cos(angle) * orbitRadius,
          b.yOffset + easeOut * 0.45,
          Math.sin(angle) * orbitRadius,
        );
        mesh.rotation.set(0.3, -angle, Math.PI * 0.5);
        const s = 0.18 + (1 - t) * 0.24;
        mesh.scale.set(s * 0.55, s * 2.3, s * 0.9);
      }
      if (mat) {
        mat.opacity = opacity;
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.78, 0]}>
      <group ref={vortexRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.28, 0.16, 6, 22]} />
          <meshStandardMaterial
            ref={ring1MatRef}
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.98}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0.45]}>
          <torusGeometry args={[1.02, 0.12, 6, 18]} />
          <meshStandardMaterial
            ref={ring2MatRef}
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={2.4}
            flatShading
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, -0.5]}>
          <torusGeometry args={[1.12, 0.1, 5, 18]} />
          <meshStandardMaterial
            ref={ring3MatRef}
            color="#e0f2fe"
            emissive="#7dd3fc"
            emissiveIntensity={2.6}
            flatShading
            transparent
            opacity={0.9}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Wide ground shockwave ring */}
      <mesh ref={groundWaveRef} position={[0, -0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.15, 0.13, 5, 22]} />
        <meshStandardMaterial
          ref={groundMatRef}
          color="#7dd3fc"
          emissive="#38bdf8"
          emissiveIntensity={2.4}
          flatShading
          transparent
          opacity={0.92}
          depthWrite={false}
        />
      </mesh>

      {/* Orbiting wind-blade shards */}
      {blades.map((b, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            bladeRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              bladeMatRefs.current[idx] = el;
            }}
            color={b.color}
            emissive={b.color}
            emissiveIntensity={2.4}
            flatShading
            transparent
            opacity={0.98}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function WarCryVfx() {
  const groupRef = useRef<THREE.Group>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const pillarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const elapsedRef = useRef(0);
  const duration = 0.7;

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
    if (pillarRef.current) {
      pillarRef.current.scale.set(1 + easeOut * 0.45, 0.4 + easeOut * 1.4, 1 + easeOut * 0.45);
      pillarRef.current.position.y = 0.6 + easeOut * 1.1;
      pillarRef.current.rotation.y += dt * 4.5;
    }
    if (ringRef.current) {
      const ringScale = 0.6 + easeOut * 1.9;
      ringRef.current.scale.set(ringScale, ringScale, 1);
      ringRef.current.position.y = 0.12 + easeOut * 1.65;
    }

    const opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
    if (pillarMatRef.current) pillarMatRef.current.opacity = opacity * 0.45;
    if (ringMatRef.current) ringMatRef.current.opacity = opacity * 0.95;
  });

  return (
    <group ref={groupRef} position={[0, 0, 2.2]}>
      <mesh ref={pillarRef} position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.72, 1.05, 1.8, 8, 1, true]} />
        <meshStandardMaterial
          ref={pillarMatRef}
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          flatShading
          transparent
          opacity={0.45}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.09, 6, 16]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={1.8}
          flatShading
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function HitBurstVfx({ event }: { event: CombatVfxEvent }) {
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

function BossSpawnVfx() {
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

function EnemyStrikeVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const clawGroupRef = useRef<THREE.Group>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const clawMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flashMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.34;

  const tiltZ = useMemo(() => (event.id % 2 === 0 ? 0.52 : -0.52), [event.id]);

  const sparks = useMemo<ShardSpec[]>(() => {
    const palette = ['#ef4444', '#fb7185', '#ffe4e6', '#f43f5e'];
    return Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * Math.PI * 2 + (event.id % 5) * 0.5;
      const speed = 3.4 + ((i * 19 + event.id) % 6) * 0.36;
      const up = 0.8 + ((i * 13 + event.id) % 5) * 0.35;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
        vz: Math.sin(angle) * speed * 0.75 + 0.6,
        rx: 8 + (i % 3) * 3,
        ry: 6 + ((i + 1) % 3) * 3,
        baseScale: 0.095 + (i % 2) * 0.03,
        color: palette[i % palette.length],
      };
    });
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    if (clawGroupRef.current) {
      const s = 0.72 + easeOut * 0.68;
      clawGroupRef.current.scale.setScalar(s);
      clawGroupRef.current.rotation.y = -0.95 + easeOut * 1.9;
    }

    const arcOpacity = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
    for (let i = 0; i < 3; i += 1) {
      const mat = clawMatRefs.current[i];
      if (mat) mat.opacity = arcOpacity * 0.96;
    }
    if (coreMatRef.current) coreMatRef.current.opacity = arcOpacity * 0.94;

    if (flashRef.current && flashMatRef.current) {
      const flashT = Math.min(1, t / 0.42);
      const flashScale = 0.48 * (1 - flashT * 0.82) * (0.4 + Math.sin(flashT * Math.PI) * 0.95);
      flashRef.current.scale.setScalar(Math.max(0.001, flashScale));
      flashMatRef.current.opacity = (1 - flashT) * 0.95;
    }

    const time = elapsedRef.current;
    const fade = 1 - t;
    for (let i = 0; i < sparks.length; i += 1) {
      const mesh = sparkRefs.current[i];
      const mat = sparkMatRefs.current[i];
      const sp = sparks[i];
      if (mesh) {
        mesh.position.set(sp.vx * time, sp.vy * time - 3.8 * time * time, sp.vz * time);
        mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
        mesh.scale.set(
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (1.2 + fade * 1.3),
        );
      }
      if (mat) mat.opacity = fade;
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.05, 1.95]}>
      {/* Triple crimson claw-slash arcs */}
      <group rotation={[-0.18, -0.32, tiltZ]}>
        <group ref={clawGroupRef} rotation={[Math.PI * 0.46, -0.95, 0]}>
          <mesh position={[0, 0, 0.22]}>
            <torusGeometry args={[0.84, 0.055, 5, 14, Math.PI * 0.8]} />
            <meshStandardMaterial
              ref={(el) => {
                clawMatRefs.current[0] = el;
              }}
              color="#ef4444"
              emissive="#f43f5e"
              emissiveIntensity={2.3}
              flatShading
              transparent
              opacity={0.96}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[0.98, 0.075, 5, 16, Math.PI * 0.88]} />
            <meshStandardMaterial
              ref={(el) => {
                clawMatRefs.current[1] = el;
              }}
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={2.5}
              flatShading
              transparent
              opacity={0.96}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <torusGeometry args={[0.9, 0.038, 5, 14, Math.PI * 0.8]} />
            <meshStandardMaterial
              ref={coreMatRef}
              color="#ffe4e6"
              emissive="#fb7185"
              emissiveIntensity={2.6}
              flatShading
              transparent
              opacity={0.94}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, -0.22]}>
            <torusGeometry args={[0.84, 0.055, 5, 14, Math.PI * 0.8]} />
            <meshStandardMaterial
              ref={(el) => {
                clawMatRefs.current[2] = el;
              }}
              color="#ef4444"
              emissive="#f43f5e"
              emissiveIntensity={2.3}
              flatShading
              transparent
              opacity={0.96}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      </group>

      {/* Crimson impact flash */}
      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={flashMatRef}
          color="#ffe4e6"
          emissive="#ef4444"
          emissiveIntensity={2.5}
          flatShading
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </mesh>

      {/* Crimson hit sparks */}
      {sparks.map((sp, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              sparkMatRefs.current[idx] = el;
            }}
            color={sp.color}
            emissive={sp.color}
            emissiveIntensity={2.2}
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

interface AcidGlobSpec {
  delay: number;
  flight: number;
  arcX: number;
  arcY: number;
  radius: number;
  color: string;
}

function EnemyAcidVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const globRefs = useRef<(THREE.Mesh | null)[]>([]);
  const trailRefs = useRef<(THREE.Mesh | null)[]>([]);
  const burstGroupRef = useRef<THREE.Group>(null);
  const splashRingRef = useRef<THREE.Mesh>(null);
  const burstCoreRef = useRef<THREE.Mesh>(null);
  const splashRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const burstCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const dropRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dropMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.74;
  const burstStart = 0.32;

  const globs = useMemo<AcidGlobSpec[]>(
    () => [
      { delay: 0.0, flight: 0.34, arcX: -0.48, arcY: 1.05, radius: 0.24, color: '#84cc16' },
      { delay: 0.045, flight: 0.34, arcX: 0.0, arcY: 1.28, radius: 0.28, color: '#4ade80' },
      { delay: 0.09, flight: 0.34, arcX: 0.48, arcY: 0.96, radius: 0.23, color: '#a3e635' },
    ],
    [],
  );

  const droplets = useMemo<ShardSpec[]>(() => {
    const palette = ['#a3e635', '#4ade80', '#bef264', '#84cc16'];
    return Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2 + (event.id % 5) * 0.35;
      const speed = 2.4 + ((i * 29 + event.id) % 6) * 0.32;
      const up = 1.6 + ((i * 17 + event.id) % 5) * 0.36;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
        vz: Math.sin(angle) * speed,
        rx: 6 + (i % 4) * 2,
        ry: 5 + ((i + 1) % 4) * 2,
        baseScale: 0.13 + (i % 3) * 0.04,
        color: palette[i % palette.length],
      };
    });
  }, [event.id]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const time = elapsedRef.current;
    if (time >= duration) {
      root.visible = false;
      return;
    }

    // 3 arcing acid globs from [0, 1.1, -2.0] to [0, 1.0, 2.2]
    for (let i = 0; i < globs.length; i += 1) {
      const g = globs[i];
      const globMesh = globRefs.current[i];
      const trailMesh = trailRefs.current[i];
      const localT = (time - g.delay) / g.flight;

      if (localT < 0 || localT >= 1) {
        if (globMesh) globMesh.visible = false;
        if (trailMesh) trailMesh.visible = false;
        continue;
      }

      const sinArc = Math.sin(localT * Math.PI);
      const gx = g.arcX * sinArc;
      const gy = 1.1 + (1.0 - 1.1) * localT + g.arcY * sinArc;
      const gz = -2.0 + 4.2 * localT;

      if (globMesh) {
        globMesh.visible = true;
        globMesh.position.set(gx, gy, gz);
        globMesh.rotation.set(time * 9 + i, time * 7, 0);
        const pulse = 1 + Math.sin(localT * Math.PI) * 0.22;
        globMesh.scale.set(g.radius * 0.92 * pulse, g.radius * 0.92 * pulse, g.radius * 1.42 * pulse);
      }

      if (trailMesh) {
        const pTrail = Math.max(0, localT - 0.11);
        const sinTrail = Math.sin(pTrail * Math.PI);
        trailMesh.visible = localT > 0.06;
        trailMesh.position.set(
          g.arcX * sinTrail,
          1.1 + (1.0 - 1.1) * pTrail + g.arcY * sinTrail,
          -2.0 + 4.2 * pTrail,
        );
        trailMesh.rotation.set(time * 7, time * 9, 0);
        trailMesh.scale.setScalar(g.radius * 0.56);
      }
    }

    // Venom burst on arrival at hero [0, 1.0, 2.2]
    const burstGroup = burstGroupRef.current;
    if (burstGroup) {
      if (time < burstStart) {
        burstGroup.visible = false;
      } else {
        burstGroup.visible = true;
        const bt = Math.min(1, (time - burstStart) / (duration - burstStart));
        const bTime = time - burstStart;
        const easeOut = 1 - (1 - bt) * (1 - bt);
        const fade = 1 - bt;

        if (burstCoreRef.current && burstCoreMatRef.current) {
          const coreScale = 0.28 + Math.sin(Math.min(1, bt * 1.6) * Math.PI) * 0.85;
          burstCoreRef.current.scale.setScalar(Math.max(0.001, coreScale));
          burstCoreRef.current.rotation.set(bTime * 5, bTime * 6, 0);
          burstCoreMatRef.current.opacity = fade * 0.92;
        }

        if (splashRingRef.current && splashRingMatRef.current) {
          const ringScale = 0.35 + easeOut * 1.95;
          splashRingRef.current.scale.set(ringScale, ringScale, 1);
          splashRingMatRef.current.opacity = fade * 0.95;
        }

        for (let i = 0; i < droplets.length; i += 1) {
          const mesh = dropRefs.current[i];
          const mat = dropMatRefs.current[i];
          const d = droplets[i];
          if (mesh) {
            mesh.position.set(d.vx * bTime, d.vy * bTime - 4.6 * bTime * bTime, d.vz * bTime);
            mesh.rotation.set(d.rx * bTime, d.ry * bTime, 0);
            mesh.scale.setScalar(Math.max(0.001, d.baseScale * (0.4 + fade * 0.85)));
          }
          if (mat) mat.opacity = fade;
        }
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* 3 arcing acid projectiles + trails */}
      {globs.map((g, idx) => (
        <group key={idx}>
          <mesh
            ref={(el) => {
              globRefs.current[idx] = el;
            }}
            visible={false}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={g.color}
              emissive="#a3e635"
              emissiveIntensity={2.3}
              flatShading
              transparent
              opacity={0.96}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              trailRefs.current[idx] = el;
            }}
            visible={false}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color="#bef264"
              emissive="#84cc16"
              emissiveIntensity={2.0}
              flatShading
              transparent
              opacity={0.82}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Arrival burst at hero [0, 1.0, 2.2] */}
      <group ref={burstGroupRef} position={[0, 1.0, 2.2]} visible={false}>
        <mesh ref={burstCoreRef}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={burstCoreMatRef}
            color="#bef264"
            emissive="#84cc16"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={splashRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.13, 5, 18]} />
          <meshStandardMaterial
            ref={splashRingMatRef}
            color="#84cc16"
            emissive="#4ade80"
            emissiveIntensity={2.3}
            flatShading
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </mesh>
        {droplets.map((d, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              dropRefs.current[idx] = el;
            }}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                dropMatRefs.current[idx] = el;
              }}
              color={d.color}
              emissive={d.color}
              emissiveIntensity={2.1}
              flatShading
              transparent
              opacity={1}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function EnemySlamVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const originRingRef = useRef<THREE.Mesh>(null);
  const originRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const waveGroupRef = useRef<THREE.Group>(null);
  const waveOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const waveInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const spikeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const spikeMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const heroRingRef = useRef<THREE.Mesh>(null);
  const heroRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const debrisRefs = useRef<(THREE.Mesh | null)[]>([]);
  const debrisMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.72;
  const rollDuration = 0.44;

  const spikes = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return {
          x: Math.cos(angle) * 0.88,
          z: Math.sin(angle) * 0.88,
          angle,
          color: i % 2 === 0 ? '#10b981' : '#fbbf24',
          emissive: i % 2 === 0 ? '#34d399' : '#f59e0b',
        };
      }),
    [],
  );

  const debris = useMemo<ShardSpec[]>(() => {
    const palette = ['#10b981', '#fbbf24', '#34d399', '#fde047'];
    return Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2 + (event.id % 5) * 0.4;
      const speed = 2.2 + (i % 3) * 0.55;
      return {
        vx: Math.cos(angle) * speed,
        vy: 2.5 + (i % 3) * 0.55,
        vz: Math.sin(angle) * speed,
        rx: 7 + i * 1.4,
        ry: 6 + i * 1.1,
        baseScale: 0.16 + (i % 2) * 0.05,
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

    // Origin crater ring at [0, 0.12, -2.0]
    if (originRingRef.current && originRingMatRef.current) {
      const ot = Math.min(1, time / 0.42);
      const oEase = 1 - (1 - ot) * (1 - ot);
      const os = 0.45 + oEase * 1.9;
      originRingRef.current.scale.set(os, os, 1);
      originRingMatRef.current.opacity = (1 - ot) * 0.9;
    }

    // Expanding jagged emerald/gold shockwave rolling from [0, 0.12, -2.0] -> [0, 0.12, 2.2]
    const rollT = Math.min(1, time / rollDuration);
    const easeRoll = 1 - (1 - rollT) * (1 - rollT);
    const afterT = time > rollDuration ? (time - rollDuration) / (duration - rollDuration) : 0;

    if (waveGroupRef.current) {
      const zPos = -2.0 + 4.2 * easeRoll;
      const radialScale = 0.52 + easeRoll * 1.5 + afterT * 0.75;
      waveGroupRef.current.position.set(0, 0.12, zPos);
      waveGroupRef.current.scale.set(radialScale, 1, radialScale);
      waveGroupRef.current.rotation.y += dt * 4.2;
    }

    const waveOpacity = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
    if (waveOuterMatRef.current) waveOuterMatRef.current.opacity = waveOpacity * 0.98;
    if (waveInnerMatRef.current) waveInnerMatRef.current.opacity = waveOpacity * 0.95;

    const spikeHeight = (0.35 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.95) * (1 - afterT * 0.7);
    for (let i = 0; i < spikes.length; i += 1) {
      const mesh = spikeRefs.current[i];
      const mat = spikeMatRefs.current[i];
      if (mesh) {
        mesh.scale.set(1, Math.max(0.05, spikeHeight), 1);
        mesh.position.y = 0.32 * Math.max(0.05, spikeHeight);
      }
      if (mat) mat.opacity = waveOpacity * 0.95;
    }

    // Hero arrival upheaval at [0, 0.12, 2.2]
    const impactStart = 0.36;
    if (heroRingRef.current && heroRingMatRef.current) {
      if (time < impactStart) {
        heroRingRef.current.visible = false;
      } else {
        heroRingRef.current.visible = true;
        const ht = Math.min(1, (time - impactStart) / (duration - impactStart));
        const hEase = 1 - (1 - ht) * (1 - ht);
        const hs = 0.45 + hEase * 2.2;
        heroRingRef.current.scale.set(hs, hs, 1);
        heroRingMatRef.current.opacity = (1 - ht) * 0.96;
      }
    }

    for (let i = 0; i < debris.length; i += 1) {
      const mesh = debrisRefs.current[i];
      const mat = debrisMatRefs.current[i];
      const d = debris[i];
      if (time < impactStart) {
        if (mesh) mesh.visible = false;
        continue;
      }
      const dTime = time - impactStart;
      const dtNorm = Math.min(1, dTime / (duration - impactStart));
      const fade = 1 - dtNorm;
      if (mesh) {
        mesh.visible = true;
        mesh.position.set(d.vx * dTime, Math.max(0, d.vy * dTime - 5.2 * dTime * dTime), d.vz * dTime);
        mesh.rotation.set(d.rx * dTime, d.ry * dTime, 0);
        mesh.scale.setScalar(Math.max(0.001, d.baseScale * (0.4 + fade * 0.85)));
      }
      if (mat) mat.opacity = fade;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Origin crater shockwave */}
      <mesh ref={originRingRef} position={[0, 0.12, -2.0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.95, 0.12, 5, 14]} />
        <meshStandardMaterial
          ref={originRingMatRef}
          color="#10b981"
          emissive="#34d399"
          emissiveIntensity={2.2}
          flatShading
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Rolling jagged emerald & gold shockwave */}
      <group ref={waveGroupRef} position={[0, 0.12, -2.0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.16, 5, 12]} />
          <meshStandardMaterial
            ref={waveOuterMatRef}
            color="#10b981"
            emissive="#34d399"
            emissiveIntensity={2.4}
            flatShading
            transparent
            opacity={0.98}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, Math.PI / 12]}>
          <torusGeometry args={[0.68, 0.11, 5, 12]} />
          <meshStandardMaterial
            ref={waveInnerMatRef}
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </mesh>
        {spikes.map((sp, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              spikeRefs.current[idx] = el;
            }}
            position={[sp.x, 0.32, sp.z]}
            rotation={[Math.sin(sp.angle) * 0.24, -sp.angle, -Math.cos(sp.angle) * 0.24]}
          >
            <coneGeometry args={[0.19, 0.86, 5]} />
            <meshStandardMaterial
              ref={(el) => {
                spikeMatRefs.current[idx] = el;
              }}
              color={sp.color}
              emissive={sp.emissive}
              emissiveIntensity={2.2}
              flatShading
              transparent
              opacity={0.95}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Hero ground impact ring + shards */}
      <mesh ref={heroRingRef} position={[0, 0.12, 2.2]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1.0, 0.14, 5, 16]} />
        <meshStandardMaterial
          ref={heroRingMatRef}
          color="#fbbf24"
          emissive="#fde047"
          emissiveIntensity={2.6}
          flatShading
          transparent
          opacity={0.96}
          depthWrite={false}
        />
      </mesh>
      <group position={[0, 0.18, 2.2]}>
        {debris.map((d, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              debrisRefs.current[idx] = el;
            }}
            visible={false}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                debrisMatRefs.current[idx] = el;
              }}
              color={d.color}
              emissive={d.color}
              emissiveIntensity={2.0}
              flatShading
              transparent
              opacity={1}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function EnemySolarVfx({ event }: { event: CombatVfxEvent }) {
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
      const up = 1.0 + ((i * 19 + event.id) % 5) * 0.45;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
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
      const orbScale = Math.max(0.001, (0.58 + Math.sin(time * 36) * 0.1) * fadeOut);
      originOrbRef.current.scale.setScalar(orbScale);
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
      const s = 0.25 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 1.05;
      burstOuterRef.current.scale.setScalar(Math.max(0.001, s));
      burstOuterRef.current.rotation.set(time * 5, time * 7, 0);
      burstOuterMatRef.current.opacity = fadeOut * 0.85;
    }

    if (burstInnerRef.current && burstInnerMatRef.current) {
      const s = 0.18 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.72;
      burstInnerRef.current.scale.setScalar(Math.max(0.001, s));
      burstInnerRef.current.rotation.set(-time * 7, time * 6, 0);
      burstInnerMatRef.current.opacity = fadeOut * 0.98;
    }

    if (burstRingRef.current && burstRingMatRef.current) {
      const rs = 0.35 + easeOut * 2.15;
      burstRingRef.current.scale.set(rs, rs, 1);
      burstRingMatRef.current.opacity = (1 - t) * 0.94;
    }

    const emberFade = 1 - t;
    for (let i = 0; i < embers.length; i += 1) {
      const mesh = emberRefs.current[i];
      const mat = emberMatRefs.current[i];
      const em = embers[i];
      if (mesh) {
        mesh.position.set(em.vx * time, em.vy * time - 3.0 * time * time, em.vz * time);
        mesh.rotation.set(em.rx * time, em.ry * time, 0);
        mesh.scale.setScalar(Math.max(0.001, em.baseScale * (0.4 + emberFade * 0.85)));
      }
      if (mat) mat.opacity = emberFade;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Origin solar flare at enemy [0, 1.4, -2.0] */}
      <mesh ref={originOrbRef} position={[0, 1.4, -2.0]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          ref={originOrbMatRef}
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={2.8}
          flatShading
          transparent
          opacity={0.96}
          depthWrite={false}
        />
      </mesh>

      {/* Blazing dual-layer solar beam connecting [0, 1.4, -2.0] -> [0, 1.0, 2.2] */}
      <group position={SOLAR_BEAM_MID} rotation={[SOLAR_BEAM_RX, 0, 0]}>
        <mesh ref={coreBeamRef}>
          <cylinderGeometry args={[0.16, 0.16, SOLAR_BEAM_LENGTH, 8, 1, false]} />
          <meshStandardMaterial
            ref={coreBeamMatRef}
            color="#fffbeb"
            emissive="#fde047"
            emissiveIntensity={3.0}
            flatShading
            transparent
            opacity={1}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={outerBeamRef}>
          <cylinderGeometry args={[0.38, 0.38, SOLAR_BEAM_LENGTH, 8, 1, true]} />
          <meshStandardMaterial
            ref={outerBeamMatRef}
            color="#f97316"
            emissive="#fb923c"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.78}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {[0, 1, 2].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              pulseRingRefs.current[idx] = el;
            }}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.5, 0.07, 5, 14]} />
            <meshStandardMaterial
              ref={(el) => {
                pulseRingMatRefs.current[idx] = el;
              }}
              color="#fde047"
              emissive="#f97316"
              emissiveIntensity={2.6}
              flatShading
              transparent
              opacity={0.92}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Fiery burst sphere & embers at hero [0, 1.0, 2.2] */}
      <group position={[0, 1.0, 2.2]}>
        <mesh ref={burstOuterRef}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={burstOuterMatRef}
            color="#f97316"
            emissive="#ea580c"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.85}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={burstInnerRef}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={burstInnerMatRef}
            color="#fffbeb"
            emissive="#fde047"
            emissiveIntensity={3.0}
            flatShading
            transparent
            opacity={0.98}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={burstRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.13, 5, 18]} />
          <meshStandardMaterial
            ref={burstRingMatRef}
            color="#fbbf24"
            emissive="#f97316"
            emissiveIntensity={2.6}
            flatShading
            transparent
            opacity={0.94}
            depthWrite={false}
          />
        </mesh>
        {embers.map((em, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              emberRefs.current[idx] = el;
            }}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                emberMatRefs.current[idx] = el;
              }}
              color={em.color}
              emissive={em.color}
              emissiveIntensity={2.4}
              flatShading
              transparent
              opacity={1}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

interface FrostSpikeSpec {
  delay: number;
  flight: number;
  startX: number;
  startY: number;
  yaw: number;
}

function EnemyFrostVfx({ event }: { event: CombatVfxEvent }) {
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
      const up = 1.4 + ((i * 17 + event.id) % 4) * 0.4;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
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
        const x = sp.startX * (1 - localT * 0.85);
        const y = 1.2 + sp.startY * (1 - localT) + (1.0 - 1.2) * localT;
        const z = -2.0 + 4.2 * localT;
        group.position.set(x, y, z);
        const pop = localT < 0.15 ? 0.4 + (localT / 0.15) * 0.6 : 1;
        group.scale.setScalar(pop);
      }

      if (spinGroup) {
        spinGroup.rotation.y += dt * 14;
      }
    }

    // Frost ring impact at hero [0, 1.0, 2.2]
    const impactGroup = impactGroupRef.current;
    if (impactGroup) {
      if (time < impactStart) {
        impactGroup.visible = false;
      } else {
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

        for (let i = 0; i < shards.length; i += 1) {
          const mesh = shardRefs.current[i];
          const mat = shardMatRefs.current[i];
          const sh = shards[i];
          if (mesh) {
            mesh.position.set(sh.vx * iTime, sh.vy * iTime - 3.6 * iTime * iTime, sh.vz * iTime);
            mesh.rotation.set(sh.rx * iTime, sh.ry * iTime, 0);
            mesh.scale.set(
              sh.baseScale * 0.7 * (0.4 + fade * 0.8),
              sh.baseScale * 1.6 * (0.4 + fade * 0.8),
              sh.baseScale * 0.7 * (0.4 + fade * 0.8),
            );
          }
          if (mat) mat.opacity = fade * 0.92;
        }
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* 5 sharp translucent cyan ice-crystal spikes */}
      {spikes.map((sp, idx) => (
        <group
          key={idx}
          ref={(el) => {
            spikeGroupRefs.current[idx] = el;
          }}
          rotation={[FROST_PITCH_X, sp.yaw, 0]}
          visible={false}
        >
          <group
            ref={(el) => {
              spikeSpinRefs.current[idx] = el;
            }}
          >
            {/* Sharp ice lance head */}
            <mesh position={[0, 0.26, 0]}>
              <coneGeometry args={[0.13, 0.92, 5]} />
              <meshStandardMaterial
                color="#67e8f9"
                emissive="#22d3ee"
                emissiveIntensity={2.1}
                flatShading
                transparent
                opacity={0.82}
                roughness={0.15}
                depthWrite={false}
              />
            </mesh>
            {/* Faceted crystalline rear tail */}
            <mesh position={[0, -0.38, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.13, 0.36, 5]} />
              <meshStandardMaterial
                color="#cffafe"
                emissive="#38bdf8"
                emissiveIntensity={2.3}
                flatShading
                transparent
                opacity={0.85}
                roughness={0.15}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Frost ring & shattered ice burst at hero [0, 1.0, 2.2] */}
      <group ref={impactGroupRef} position={[0, 1.0, 2.2]} visible={false}>
        <mesh ref={groundRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.96, 0.12, 5, 16]} />
          <meshStandardMaterial
            ref={groundRingMatRef}
            color="#67e8f9"
            emissive="#06b6d4"
            emissiveIntensity={2.4}
            flatShading
            transparent
            opacity={0.95}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={midRingRef} rotation={[-0.22, -0.34, 0]}>
          <torusGeometry args={[0.74, 0.085, 5, 12]} />
          <meshStandardMaterial
            ref={midRingMatRef}
            color="#cffafe"
            emissive="#38bdf8"
            emissiveIntensity={2.5}
            flatShading
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>
        {shards.map((sh, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              shardRefs.current[idx] = el;
            }}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                shardMatRefs.current[idx] = el;
              }}
              color={sh.color}
              emissive="#22d3ee"
              emissiveIntensity={2.1}
              flatShading
              transparent
              opacity={0.92}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function EnemyDarkSlashVfx({ event }: { event: CombatVfxEvent }) {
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
      const up = 0.8 + ((i * 19 + event.id) % 5) * 0.42;
      return {
        vx: Math.cos(angle) * speed,
        vy: up,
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
    if (arm1Ref.current) {
      arm1Ref.current.scale.set(0.2 + e1 * 1.28, 1.15 - t1 * 0.55, 1 + e1 * 0.25);
    }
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

    const fade = 1 - t;
    for (let i = 0; i < sparks.length; i += 1) {
      const mesh = sparkRefs.current[i];
      const mat = sparkMatRefs.current[i];
      const sp = sparks[i];
      if (mesh) {
        mesh.position.set(sp.vx * time, sp.vy * time - 3.6 * time * time, sp.vz * time);
        mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
        mesh.scale.set(
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (1.2 + fade * 1.3),
        );
      }
      if (mat) mat.opacity = fade;
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.1, 2.0]}>
      {/* Bold magenta-crimson X-cross angled toward viewer */}
      <group rotation={[-0.2, -0.34, 0]}>
        {/* Diagonal slash 1 (+45 deg) */}
        <group rotation={[0, 0, Math.PI * 0.25]}>
          <group ref={arm1Ref}>
            <mesh position={[0, -0.82, 0]} rotation={[0, 0, Math.PI * 0.14]}>
              <torusGeometry args={[1.38, 0.15, 6, 18, Math.PI * 0.72]} />
              <meshStandardMaterial
                ref={arc1MatRef}
                color="#e11d48"
                emissive="#ec4899"
                emissiveIntensity={2.6}
                flatShading
                transparent
                opacity={0.98}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh scale={[1.82, 0.16, 0.14]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                ref={blade1MatRef}
                color="#fdf2f8"
                emissive="#f43f5e"
                emissiveIntensity={2.9}
                flatShading
                transparent
                opacity={1}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>

        {/* Diagonal slash 2 (-45 deg) */}
        <group rotation={[0, 0, -Math.PI * 0.25]}>
          <group ref={arm2Ref} visible={false}>
            <mesh position={[0, -0.82, 0]} rotation={[0, 0, Math.PI * 0.14]}>
              <torusGeometry args={[1.38, 0.15, 6, 18, Math.PI * 0.72]} />
              <meshStandardMaterial
                ref={arc2MatRef}
                color="#db2777"
                emissive="#f43f5e"
                emissiveIntensity={2.6}
                flatShading
                transparent
                opacity={0.98}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh scale={[1.82, 0.16, 0.14]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                ref={blade2MatRef}
                color="#fce7f3"
                emissive="#ec4899"
                emissiveIntensity={2.9}
                flatShading
                transparent
                opacity={1}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      </group>

      {/* Center flash */}
      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={flashMatRef}
          color="#fdf2f8"
          emissive="#ec4899"
          emissiveIntensity={2.7}
          flatShading
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </mesh>

      {/* Magenta-crimson sparks */}
      {sparks.map((sp, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              sparkMatRefs.current[idx] = el;
            }}
            color={sp.color}
            emissive={sp.color}
            emissiveIntensity={2.4}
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

interface PortalMoteSpec {
  angle: number;
  elev: number;
  speed: number;
  spin: number;
  baseScale: number;
  color: string;
}

function PortalFlashVfx({ event }: { event: CombatVfxEvent }) {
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
      const s = 0.22 + easeOut * 2.15;
      coreSphereRef.current.scale.setScalar(s);
      coreSphereRef.current.rotation.y += dt * 4.5;
      coreMatRef.current.opacity = Math.max(0, (1 - t * 1.08) * 0.96);
    }

    if (auraSphereRef.current && auraMatRef.current) {
      const s = 0.32 + easeOut * 2.75;
      auraSphereRef.current.scale.setScalar(s);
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
          ref={coreMatRef}
          color="#ffffff"
          emissive="#e0f2fe"
          emissiveIntensity={3.2}
          flatShading
          transparent
          opacity={0.96}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={auraSphereRef}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={auraMatRef}
          color="#38bdf8"
          emissive="#22d3ee"
          emissiveIntensity={2.5}
          flatShading
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* Expanding vertical portal ring + horizontal shockwave ring */}
      <mesh ref={portalRingRef}>
        <torusGeometry args={[1.05, 0.14, 6, 20]} />
        <meshStandardMaterial
          ref={portalRingMatRef}
          color="#e0f2fe"
          emissive="#38bdf8"
          emissiveIntensity={2.9}
          flatShading
          transparent
          opacity={0.98}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={groundRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.95, 0.1, 6, 18]} />
        <meshStandardMaterial
          ref={groundRingMatRef}
          color="#67e8f9"
          emissive="#06b6d4"
          emissiveIntensity={2.5}
          flatShading
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Spiraling white-cyan teleportation motes */}
      {motes.map((m, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            moteRefs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              moteMatRefs.current[idx] = el;
            }}
            color={m.color}
            emissive="#7dd3fc"
            emissiveIntensity={2.6}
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

function FloatingDamageItem({ item }: { item: FloatingDamage }) {
  const position = useMemo<[number, number, number]>(() => {
    if (item.isKillCallout) {
      return [0, 2.55, -2.2];
    }
    const jitterX = (((item.id * 53) % 11) - 5) * 0.14;
    const jitterY = ((item.id * 29) % 5) * 0.09;
    if (item.isHeroDamage) {
      return [jitterX, 2.0 + jitterY, 2.2];
    }
    return [jitterX, 2.2 + jitterY, -2.2];
  }, [item.id, item.isHeroDamage, item.isKillCallout]);

  if (item.isKillCallout) {
    return (
      <Html position={position} center distanceFactor={8} zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            animation: 'rodFloatUpFade 1.2s ease-out forwards',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '3px 10px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.92), rgba(245, 158, 11, 0.92))',
              border: '1.5px solid #fef08a',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '15px',
              letterSpacing: '0.06em',
              boxShadow: '0 4px 16px rgba(245, 158, 11, 0.55)',
              textShadow: '0 1px 4px rgba(0, 0, 0, 0.65)',
            }}
          >
            {item.label ?? '⚔️ 擊倒！'}
          </div>
          <div
            style={{
              marginTop: '2px',
              fontSize: '13px',
              fontWeight: 900,
              color: '#fde047',
              textShadow: '0 2px 6px rgba(0, 0, 0, 0.95)',
            }}
          >
            +💰 {formatDamageNumber(item.amount)}
          </div>
        </div>
      </Html>
    );
  }

  const color = item.isHeroDamage
    ? '#f87171'
    : item.isCrit
      ? '#fbbf24'
      : item.isSkill
        ? '#38bdf8'
        : '#ffffff';

  const fontSize = item.isCrit ? '26px' : item.isSkill ? '22px' : '18px';
  const textShadow = item.isHeroDamage
    ? '0 2px 6px rgba(127, 29, 29, 0.95), 0 0 2px #000'
    : item.isCrit
      ? '0 2px 8px rgba(234, 88, 12, 0.95), 0 0 3px #000'
      : item.isSkill
        ? '0 2px 8px rgba(14, 116, 144, 0.95), 0 0 2px #000'
        : '0 2px 5px rgba(15, 23, 42, 0.95), 0 0 2px #000';

  return (
    <Html position={position} center distanceFactor={8} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          fontWeight: 900,
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          color,
          fontSize,
          lineHeight: 1.05,
          letterSpacing: '0.02em',
          textAlign: 'center',
          textShadow,
          animation: 'rodFloatUpFade 0.85s ease-out forwards',
        }}
      >
        {item.isCrit && !item.isHeroDamage && (
          <div
            style={{
              fontSize: '11px',
              color: '#fb923c',
              letterSpacing: '0.12em',
              marginBottom: '1px',
            }}
          >
            CRIT!
          </div>
        )}
        {item.label && (
          <div
            style={{
              fontSize: '11px',
              color: item.isHeroDamage ? '#fecaca' : '#e0f2fe',
              marginBottom: '1px',
            }}
          >
            {item.label}
          </div>
        )}
        <div>
          {item.isHeroDamage ? '-' : ''}
          {formatDamageNumber(item.amount)}
        </div>
      </div>
    </Html>
  );
}

export function CombatVfx({ vfxEvents, floatingDamages }: CombatVfxProps) {
  useEffect(() => {
    ensureFloatKeyframes();
  }, []);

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

      {floatingDamages.map((item) => (
        <FloatingDamageItem key={item.id} item={item} />
      ))}
    </group>
  );
}
