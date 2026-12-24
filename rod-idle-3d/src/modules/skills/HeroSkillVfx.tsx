import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getCrescentBladeGeometry, getDashRingGeometry, getStarSpikeGeometry } from '../../shared/vfxGeometry';

const TWO_PI = Math.PI * 2;
const FLAT_MAT = { flatShading: true, transparent: true, depthWrite: false, side: THREE.DoubleSide } as const;

export function SlashArcVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const sweepRef = useRef<THREE.Group>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const critStarRef = useRef<THREE.Group>(null);
  const outerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flashMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starMatARef = useRef<THREE.MeshStandardMaterial>(null);
  const starMatBRef = useRef<THREE.MeshStandardMaterial>(null);
  const shockOuterRef = useRef<THREE.Mesh>(null);
  const shockInnerRef = useRef<THREE.Mesh>(null);
  const shockOuterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shockInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);

  const isHeavy = event.type === 'heavy_cleave';
  const isCritNormal = Boolean(event.isCrit) && !isHeavy;
  const comboDir: 1 | -1 = event.comboDir ?? (event.id % 2 === 0 ? 1 : -1);
  const duration = isHeavy ? 0.42 : isCritNormal ? 0.28 : 0.24;

  const outerGeo = useMemo(() => getCrescentBladeGeometry(isHeavy ? 'hero_heavy_outer' : 'hero_slash_outer'), [isHeavy]);
  const innerGeo = useMemo(() => getCrescentBladeGeometry(isHeavy ? 'hero_heavy_inner' : 'hero_slash_inner'), [isHeavy]);
  const starGeo = useMemo(() => (isCritNormal ? getStarSpikeGeometry() : null), [isCritNormal]);
  const ringGeo = useMemo(() => (isHeavy ? getDashRingGeometry() : null), [isHeavy]);

  const sparks = useMemo(() => {
    const count = isHeavy ? 12 : isCritNormal ? 10 : 6;
    const palette = isHeavy
      ? ['#fffbeb', '#fde047', '#f97316', '#fb923c']
      : isCritNormal ? ['#fffbeb', '#fde047', '#f97316', '#fbbf24'] : ['#fffbeb', '#fde047', '#7dd3fc'];
    const tangentX = -comboDir;
    return Array.from({ length: count }, (_, i) => {
      const seed = (i * 23 + event.id * 11) % 13;
      const spread = (i / Math.max(1, count - 1) - 0.5) * 2;
      if (isHeavy) {
        const angle = (i / count) * TWO_PI + (event.id % 5) * 0.38;
        const speed = 4.6 + (seed % 7) * 0.42;
        return {
          vx: Math.cos(angle) * speed, vy: 2.2 + (seed % 6) * 0.52, vz: Math.sin(angle) * speed * 0.85,
          rx: 7 + (i % 4) * 3, ry: 6 + ((i + 1) % 4) * 3, scale: 0.14 + (i % 3) * 0.04, color: palette[i % palette.length],
        };
      }
      const speed = (isCritNormal ? 4.8 : 3.9) + (seed % 6) * 0.38;
      const vyBase = comboDir > 0 ? 0.5 - spread * 0.75 : 0.9 + spread * 0.45;
      return {
        vx: tangentX * speed * (0.72 + (seed % 5) * 0.12) + spread * 1.15,
        vy: vyBase + (seed % 4) * 0.34, vz: -0.9 - (seed % 5) * 0.36 + spread * 0.8,
        rx: 8 + (i % 4) * 3, ry: 6 + ((i + 1) % 4) * 3,
        scale: (isCritNormal ? 0.115 : 0.09) + (i % 2) * 0.03, color: palette[i % palette.length],
      };
    });
  }, [comboDir, event.id, isCritNormal, isHeavy]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const rawDt = getCombatDelta(delta);
    if (rawDt <= 0 && elapsedRef.current > 0) return;

    const dt = Math.min(Math.max(0, rawDt), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) { root.visible = false; return; }

    const easeOut = 1 - (1 - t) * (1 - t);
    const arcEnv = t < 0.14 ? 0.38 + (t / 0.14) * 0.62 : 1 - (t - 0.14) / 0.86;
    const arcFade = arcEnv * arcEnv;

    if (sweepRef.current) {
      if (isHeavy) {
        const s = 0.86 + easeOut * 0.22;
        sweepRef.current.scale.set(s, s, 1);
        sweepRef.current.rotation.z = -0.45 + easeOut * 1.45;
      } else {
        const s = (isCritNormal ? 0.92 : 0.86) + easeOut * (isCritNormal ? 0.28 : 0.22);
        sweepRef.current.scale.set(s, s, 1);
        sweepRef.current.rotation.z = comboDir > 0 ? -0.95 + easeOut * 1.7 : 0.95 - easeOut * 1.7;
      }
    }

    // Strict mobile portrait ceilings: normal outer <= 0.56, crit/heavy outer <= 0.60
    const maxOuterOp = isHeavy ? 0.58 : isCritNormal ? 0.58 : 0.54;
    const maxInnerOp = isHeavy ? 0.72 : isCritNormal ? 0.7 : 0.66;
    if (outerMatRef.current) outerMatRef.current.opacity = arcFade * maxOuterOp;
    if (innerMatRef.current) innerMatRef.current.opacity = arcFade * maxInnerOp;

    if (isCritNormal && critStarRef.current) {
      const starT = Math.min(1, t / 0.58);
      const starPop = starT < 0.2 ? 0.45 + (starT / 0.2) * 0.55 : 1 - (starT - 0.2) / 0.8;
      critStarRef.current.scale.setScalar(Math.max(0.001, 0.24 + starPop * 0.7));
      critStarRef.current.rotation.z = comboDir * (0.28 + starT * 0.85);
      if (starMatARef.current) starMatARef.current.opacity = starPop * 0.88;
      if (starMatBRef.current) starMatBRef.current.opacity = starPop * 0.72;
    }

    if (isHeavy) {
      const ringA = 0.55 + easeOut * 1.65;
      const ringB = 0.35 + Math.pow(easeOut, 0.72) * 1.25;
      if (shockOuterRef.current) { shockOuterRef.current.scale.set(ringA, ringA, 1); shockOuterRef.current.rotation.z += dt * 2.8; }
      if (shockInnerRef.current) { shockInnerRef.current.scale.set(ringB, ringB, 1); shockInnerRef.current.rotation.z -= dt * 3.6; }
      const shockOp = (1 - t) * (1 - t);
      if (shockOuterMatRef.current) shockOuterMatRef.current.opacity = shockOp * 0.66;
      if (shockInnerMatRef.current) shockInnerMatRef.current.opacity = shockOp * 0.58;
    }

    if (flashRef.current && flashMatRef.current) {
      const flashT = Math.min(1, t / 0.36);
      const fs = (isHeavy ? 0.48 : isCritNormal ? 0.36 : 0.28) * (1 - flashT * 0.82) * (0.4 + Math.sin(flashT * Math.PI) * 0.8);
      flashRef.current.scale.setScalar(Math.max(0.001, fs));
      flashMatRef.current.opacity = (1 - flashT) * (isHeavy ? 0.68 : 0.62);
    }

    const time = elapsedRef.current;
    const sparkFade = 1 - t;
    for (let i = 0; i < sparks.length; i += 1) {
      const mesh = sparkRefs.current[i];
      const mat = sparkMatRefs.current[i];
      const sp = sparks[i];
      if (mesh) {
        mesh.position.set(sp.vx * time, sp.vy * time - 4.4 * time * time, sp.vz * time);
        mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
        const sXY = sp.scale * (0.38 + sparkFade * 0.8);
        mesh.scale.set(sXY, sXY, sp.scale * (1.2 + sparkFade * 1.35));
      }
      if (mat) mat.opacity = sparkFade * 0.92;
    }
  });

  const outerColor = isHeavy ? '#f97316' : isCritNormal ? '#f97316' : '#fde047';
  const outerEmissive = isHeavy ? '#fb923c' : isCritNormal ? '#fbbf24' : '#f59e0b';
  const innerColor = isHeavy ? '#fffbeb' : isCritNormal ? '#fef08a' : '#bae6fd';
  const innerEmissive = isHeavy ? '#fde047' : isCritNormal ? '#fde047' : '#38bdf8';
  const tiltZ = comboDir > 0 ? 0.52 : -0.16;

  return (
    <group ref={rootRef} position={[0, 1.06, isHeavy ? -1.9 : -1.65]}>
      {isHeavy ? (
        <group position={[0, 0.34, 0.92]} rotation={[0, -Math.PI * 0.5 + 0.14, 0]}>
          <group ref={sweepRef} rotation={[0, 0, -0.45]}>
            <mesh geometry={outerGeo}>
              <meshStandardMaterial ref={outerMatRef} color={outerColor} emissive={outerEmissive} emissiveIntensity={1.85} opacity={0.58} {...FLAT_MAT} />
            </mesh>
            <mesh geometry={innerGeo} position={[0, 0, 0.02]}>
              <meshStandardMaterial ref={innerMatRef} color={innerColor} emissive={innerEmissive} emissiveIntensity={2.0} opacity={0.72} {...FLAT_MAT} />
            </mesh>
          </group>
        </group>
      ) : (
        <group position={[0, 0, 0.66]} rotation={[0, 0, tiltZ]}>
          <group rotation={[-Math.PI * 0.46, 0, 0]}>
            <group ref={sweepRef} rotation={[0, 0, comboDir > 0 ? -0.95 : 0.95]}>
              <group scale={[comboDir, 1, 1]}>
                <mesh geometry={outerGeo}>
                  <meshStandardMaterial ref={outerMatRef} color={outerColor} emissive={outerEmissive} emissiveIntensity={isCritNormal ? 1.8 : 1.45} opacity={isCritNormal ? 0.58 : 0.54} {...FLAT_MAT} />
                </mesh>
                <mesh geometry={innerGeo} position={[0, 0, 0.025]}>
                  <meshStandardMaterial ref={innerMatRef} color={innerColor} emissive={innerEmissive} emissiveIntensity={isCritNormal ? 1.95 : 1.55} opacity={isCritNormal ? 0.7 : 0.66} {...FLAT_MAT} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      )}

      {isCritNormal && starGeo && (
        <group ref={critStarRef} position={[0, 0.04, 0.06]} rotation={[0, 0.36, 0.25]}>
          <mesh geometry={starGeo}>
            <meshStandardMaterial ref={starMatARef} color="#fffbeb" emissive="#fbbf24" emissiveIntensity={2.3} opacity={0.88} {...FLAT_MAT} />
          </mesh>
          <mesh geometry={starGeo} rotation={[0, Math.PI * 0.5, Math.PI * 0.25]} scale={0.84}>
            <meshStandardMaterial ref={starMatBRef} color="#fde047" emissive="#f97316" emissiveIntensity={2.1} opacity={0.72} {...FLAT_MAT} />
          </mesh>
        </group>
      )}

      {isHeavy && ringGeo && (
        <group position={[0, -1.0, -0.3]}>
          <mesh ref={shockOuterRef} geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]}>
            <meshStandardMaterial ref={shockOuterMatRef} color="#f97316" emissive="#fb923c" emissiveIntensity={1.9} opacity={0.66} {...FLAT_MAT} />
          </mesh>
          <mesh ref={shockInnerRef} geometry={ringGeo} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0.4]}>
            <meshStandardMaterial ref={shockInnerMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={2.0} opacity={0.58} {...FLAT_MAT} />
          </mesh>
        </group>
      )}

      <mesh ref={flashRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial ref={flashMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={isHeavy ? 2.4 : 2.0} flatShading transparent opacity={0.62} depthWrite={false} />
      </mesh>

      {sparks.map((sp, idx) => (
        <mesh key={idx} ref={(el) => { sparkRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={(el) => { sparkMatRefs.current[idx] = el; }} color={sp.color} emissive={sp.color} emissiveIntensity={isHeavy ? 2.2 : 1.75} flatShading transparent opacity={0.92} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function WhirlwindVfx() {
  const rootRef = useRef<THREE.Group>(null);
  const vortexRef = useRef<THREE.Group>(null);
  const groundWaveRef = useRef<THREE.Mesh>(null);
  const outerAMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const outerBMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerAMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerBMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bladeMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 1.0;

  const outerGeo = useMemo(() => getCrescentBladeGeometry('hero_whirl_outer'), []);
  const innerGeo = useMemo(() => getCrescentBladeGeometry('hero_whirl_inner'), []);
  const ringGeo = useMemo(() => getDashRingGeometry(), []);
  const blades = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ({
      baseAngle: (i / 6) * TWO_PI,
      yOffset: -0.22 + (i % 3) * 0.26,
      color: i % 2 === 0 ? '#38bdf8' : '#fde047',
    })),
    [],
  );

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const rawDt = getCombatDelta(delta);
    if (rawDt <= 0 && elapsedRef.current > 0) return;

    const dt = Math.min(Math.max(0, rawDt), 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    const t = time / duration;
    if (t >= 1) { root.visible = false; return; }

    const easeOut = 1 - (1 - t) * (1 - t);
    const p0 = Math.exp(-Math.pow((time - 0.05) / 0.09, 2));
    const p1 = Math.exp(-Math.pow((time - 0.34) / 0.09, 2));
    const p2 = Math.exp(-Math.pow((time - 0.68) / 0.09, 2));
    const hitPulse = Math.max(p0, p1, p2);
    const env = t < 0.1 ? 0.35 + (t / 0.1) * 0.65 : 1 - (t - 0.1) / 0.9;
    // Strict mobile portrait ceiling: outer opacity <= 0.56
    const outerOp = Math.min(0.56, env * (0.44 + hitPulse * 0.12));
    const innerOp = Math.min(0.62, env * (0.48 + hitPulse * 0.14));

    if (vortexRef.current) {
      const rs = 0.88 + easeOut * 0.62 + hitPulse * 0.2;
      vortexRef.current.scale.set(rs, 1 + hitPulse * 0.12, rs);
      vortexRef.current.rotation.y += dt * (11.5 + hitPulse * 3.5);
    }
    if (groundWaveRef.current) {
      const gs = 1.05 + easeOut * 1.15 + hitPulse * 0.32;
      groundWaveRef.current.scale.set(gs, gs, 1);
      groundWaveRef.current.rotation.z -= dt * 3.4;
    }

    if (outerAMatRef.current) outerAMatRef.current.opacity = outerOp;
    if (outerBMatRef.current) outerBMatRef.current.opacity = outerOp * 0.92;
    if (innerAMatRef.current) innerAMatRef.current.opacity = innerOp;
    if (innerBMatRef.current) innerBMatRef.current.opacity = innerOp * 0.9;
    if (groundMatRef.current) groundMatRef.current.opacity = env * (0.34 + hitPulse * 0.14);

    const orbitR = 1.25 + easeOut * 0.85 + hitPulse * 0.22;
    const spin = time * 10.2;
    for (let i = 0; i < blades.length; i += 1) {
      const mesh = bladeRefs.current[i];
      const mat = bladeMatRefs.current[i];
      const b = blades[i];
      if (mesh) {
        const angle = b.baseAngle + spin;
        mesh.position.set(Math.cos(angle) * orbitR, b.yOffset + easeOut * 0.22, Math.sin(angle) * orbitR);
        mesh.rotation.set(0.28, -angle, Math.PI * 0.5);
        const s = 0.12 + (1 - t) * 0.11 + hitPulse * 0.04;
        mesh.scale.set(s * 0.5, s * 2.1, s * 0.85);
      }
      if (mat) mat.opacity = env * 0.72;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.78, -0.35]}>
      <group ref={vortexRef}>
        <mesh geometry={outerGeo} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial ref={outerAMatRef} color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.0} opacity={0.54} {...FLAT_MAT} />
        </mesh>
        <mesh geometry={outerGeo} position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, Math.PI]}>
          <meshStandardMaterial ref={outerBMatRef} color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.9} opacity={0.5} {...FLAT_MAT} />
        </mesh>
        <mesh geometry={innerGeo} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, Math.PI * 0.5]}>
          <meshStandardMaterial ref={innerAMatRef} color="#fde047" emissive="#f59e0b" emissiveIntensity={1.95} opacity={0.58} {...FLAT_MAT} />
        </mesh>
        <mesh geometry={innerGeo} position={[0, -0.14, 0]} rotation={[-Math.PI / 2, 0, -Math.PI * 0.5]}>
          <meshStandardMaterial ref={innerBMatRef} color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={2.0} opacity={0.52} {...FLAT_MAT} />
        </mesh>
      </group>
      <mesh ref={groundWaveRef} geometry={ringGeo} position={[0, -0.71, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial ref={groundMatRef} color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.7} opacity={0.44} {...FLAT_MAT} />
      </mesh>
      {blades.map((b, idx) => (
        <mesh key={idx} ref={(el) => { bladeRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={(el) => { bladeMatRefs.current[idx] = el; }} color={b.color} emissive={b.color} emissiveIntensity={1.9} flatShading transparent opacity={0.72} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function WarCryVfx() {
  const groupRef = useRef<THREE.Group>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const crownRingRef = useRef<THREE.Mesh>(null);
  const groundRingARef = useRef<THREE.Mesh>(null);
  const groundRingBRef = useRef<THREE.Mesh>(null);
  const pillarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const crownMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundAMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groundBMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const elapsedRef = useRef(0);
  const duration = 0.68;

  const ringGeo = useMemo(() => getDashRingGeometry(), []);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const rawDt = getCombatDelta(delta);
    if (rawDt <= 0 && elapsedRef.current > 0) return;

    const dt = Math.min(Math.max(0, rawDt), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) { group.visible = false; return; }

    const easeOut = 1 - (1 - t) * (1 - t);
    const opacity = t < 0.16 ? 0.35 + (t / 0.16) * 0.65 : 1 - (t - 0.16) / 0.84;

    if (pillarRef.current) {
      pillarRef.current.scale.set(0.95 + easeOut * 0.42, 0.45 + easeOut * 1.25, 0.95 + easeOut * 0.42);
      pillarRef.current.position.y = 0.62 + easeOut * 0.95;
      pillarRef.current.rotation.y += dt * 4.2;
    }
    if (crownRingRef.current) {
      const cs = 0.8 + easeOut * 1.15;
      crownRingRef.current.scale.set(cs, cs, 1);
      crownRingRef.current.position.y = 0.14 + easeOut * 1.72;
      crownRingRef.current.rotation.z += dt * 3.8;
    }
    if (groundRingARef.current) {
      const sA = 0.72 + easeOut * 1.85;
      groundRingARef.current.scale.set(sA, sA, 1);
      groundRingARef.current.rotation.z -= dt * 2.2;
    }
    const tB = Math.max(0, Math.min(1, (t - 0.18) / 0.82));
    const easeB = 1 - (1 - tB) * (1 - tB);
    if (groundRingBRef.current) {
      groundRingBRef.current.visible = t > 0.18;
      const sB = 0.62 + easeB * 1.55;
      groundRingBRef.current.scale.set(sB, sB, 1);
      groundRingBRef.current.rotation.z += dt * 2.6;
    }

    // Strict mobile ceiling: pillar opacity <= 0.36
    if (pillarMatRef.current) pillarMatRef.current.opacity = Math.min(0.35, opacity * 0.34);
    if (crownMatRef.current) crownMatRef.current.opacity = opacity * 0.62;
    if (groundAMatRef.current) groundAMatRef.current.opacity = (1 - t) * 0.64;
    if (groundBMatRef.current) groundBMatRef.current.opacity = (1 - tB) * 0.56;
  });

  return (
    <group ref={groupRef} position={[0, 0, 2.2]}>
      <mesh ref={pillarRef} position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.68, 0.96, 1.75, 8, 1, true]} />
        <meshStandardMaterial ref={pillarMatRef} color="#fde047" emissive="#f59e0b" emissiveIntensity={1.5} opacity={0.34} {...FLAT_MAT} />
      </mesh>
      <mesh ref={crownRingRef} geometry={ringGeo} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial ref={crownMatRef} color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.75} opacity={0.62} {...FLAT_MAT} />
      </mesh>
      <mesh ref={groundRingARef} geometry={ringGeo} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial ref={groundAMatRef} color="#facc15" emissive="#f59e0b" emissiveIntensity={1.8} opacity={0.64} {...FLAT_MAT} />
      </mesh>
      <mesh ref={groundRingBRef} geometry={ringGeo} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0.5]} visible={false}>
        <meshStandardMaterial ref={groundBMatRef} color="#fffbeb" emissive="#fde047" emissiveIntensity={1.9} opacity={0.56} {...FLAT_MAT} />
      </mesh>
    </group>
  );
}
