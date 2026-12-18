import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';

export function SlashArcVfx({ event }: { event: CombatVfxEvent }) {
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
      const scale = (isHeavy ? 0.96 : 0.85) + easeOut * (isHeavy ? 0.58 : 0.45);
      arcGroupRef.current.scale.setScalar(scale);
      arcGroupRef.current.rotation.y = -1.1 + easeOut * (isHeavy ? 2.35 : 2.2);
      arcGroupRef.current.position.z = 0.22 - easeOut * (isHeavy ? 0.52 : 0.5);
    }

    const arcOpacity = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
    if (outerMatRef.current) outerMatRef.current.opacity = arcOpacity * (isHeavy ? 0.58 : 0.72);
    if (innerMatRef.current) innerMatRef.current.opacity = arcOpacity * (isHeavy ? 0.72 : 0.78);

    // Heavy Cleave fiery ground shockwave ring focused under enemy
    if (isHeavy && shockGroupRef.current) {
      const shockScale = 0.5 + easeOut * 1.95;
      shockGroupRef.current.scale.set(shockScale, 1, shockScale);
      shockGroupRef.current.rotation.y += Math.min(delta, 0.05) * 3.2;
      const shockOpacity = (1 - t) * 0.72;
      if (shockOuterMatRef.current) shockOuterMatRef.current.opacity = shockOpacity;
      if (shockInnerMatRef.current) shockInnerMatRef.current.opacity = shockOpacity * 0.82;
    }

    // Crisp impact flash sphere (compact so it never obscures hero or enemy)
    if (flashRef.current && flashMatRef.current) {
      const flashT = Math.min(1, t / 0.4);
      const flashScale =
        (isHeavy ? 0.56 : isCrit ? 0.42 : 0.34) *
        (1 - flashT * 0.82) *
        (0.4 + Math.sin(flashT * Math.PI) * 0.85);
      flashRef.current.scale.setScalar(Math.max(0.001, flashScale));
      flashMatRef.current.opacity = (1 - flashT) * 0.72;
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
    <group ref={rootRef} position={[0, 1.05, isHeavy ? -1.9 : -1.65]}>
      {/* Translucent sleek crescent arc focused on enemy */}
      <group ref={arcGroupRef} rotation={[Math.PI * 0.46, -1.1, tiltZ]}>
        <mesh>
          <torusGeometry
            args={[isHeavy ? 1.35 : 1.05, isHeavy ? 0.14 : 0.095, 6, 18, isHeavy ? Math.PI * 0.92 : Math.PI * 0.88]}
          />
          <meshStandardMaterial
            ref={outerMatRef}
            color={outerColor}
            emissive={isHeavy ? '#fb923c' : outerColor}
            emissiveIntensity={isHeavy ? 1.85 : isCrit ? 1.6 : 1.3}
            flatShading transparent opacity={0.58} depthWrite={false} side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <torusGeometry
            args={[isHeavy ? 1.12 : 0.88, isHeavy ? 0.08 : 0.055, 5, 16, isHeavy ? Math.PI * 0.86 : Math.PI * 0.82]}
          />
          <meshStandardMaterial
            ref={innerMatRef}
            color={innerColor}
            emissive={isHeavy ? '#fde047' : innerColor}
            emissiveIntensity={isHeavy ? 1.9 : 1.5}
            flatShading transparent opacity={0.72} depthWrite={false} side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Focused fiery shockwave ring under enemy for Heavy Cleave */}
      {isHeavy && (
        <group ref={shockGroupRef} position={[0, -0.96, -0.3]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.92, 0.11, 6, 20]} />
            <meshStandardMaterial
              ref={shockOuterMatRef}
              color="#f97316" emissive="#fb923c" emissiveIntensity={1.9}
              flatShading transparent opacity={0.72} depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0.3]}>
            <torusGeometry args={[0.68, 0.07, 5, 16]} />
            <meshStandardMaterial
              ref={shockInnerMatRef}
              color="#fffbeb" emissive="#fde047" emissiveIntensity={2.0}
              flatShading transparent opacity={0.65} depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Bright white-gold impact flash sphere */}
      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={flashMatRef}
          color="#fffbeb" emissive="#fde047" emissiveIntensity={isHeavy ? 2.8 : 2.2}
          flatShading transparent opacity={0.98} depthWrite={false}
        />
      </mesh>

      {/* Fast, wide low-poly spark shards */}
      {sparks.map((sp, idx) => (
        <mesh key={idx} ref={(el) => { sparkRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => { sparkMatRefs.current[idx] = el; }}
            color={sp.color} emissive={sp.color} emissiveIntensity={isHeavy ? 2.4 : 1.7}
            flatShading transparent opacity={1} depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function WhirlwindVfx() {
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
  const duration = 1.0;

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
      vortexRef.current.rotation.y += dt * 9.5;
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
    const spin = elapsedRef.current * 8.2;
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
            ref={ring1MatRef} color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.5}
            flatShading transparent opacity={0.98} depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0.45]}>
          <torusGeometry args={[1.02, 0.12, 6, 18]} />
          <meshStandardMaterial
            ref={ring2MatRef} color="#fde047" emissive="#f59e0b" emissiveIntensity={2.4}
            flatShading transparent opacity={0.92} depthWrite={false}
          />
        </mesh>
        <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, -0.5]}>
          <torusGeometry args={[1.12, 0.1, 5, 18]} />
          <meshStandardMaterial
            ref={ring3MatRef} color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={2.6}
            flatShading transparent opacity={0.9} depthWrite={false}
          />
        </mesh>
      </group>

      {/* Wide ground shockwave ring */}
      <mesh ref={groundWaveRef} position={[0, -0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.15, 0.13, 5, 22]} />
        <meshStandardMaterial
          ref={groundMatRef} color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={2.4}
          flatShading transparent opacity={0.92} depthWrite={false}
        />
      </mesh>

      {/* Orbiting wind-blade shards */}
      {blades.map((b, idx) => (
        <mesh key={idx} ref={(el) => { bladeRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => { bladeMatRefs.current[idx] = el; }}
            color={b.color} emissive={b.color} emissiveIntensity={2.4}
            flatShading transparent opacity={0.98} depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function WarCryVfx() {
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
          ref={pillarMatRef} color="#fde047" emissive="#f59e0b" emissiveIntensity={1.6}
          flatShading transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.09, 6, 16]} />
        <meshStandardMaterial
          ref={ringMatRef} color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.8}
          flatShading transparent opacity={0.95} depthWrite={false}
        />
      </mesh>
    </group>
  );
}
