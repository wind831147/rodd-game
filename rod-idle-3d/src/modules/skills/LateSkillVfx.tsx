import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getCrescentBladeGeometry, getDashRingGeometry, getStarSpikeGeometry } from '../../shared/vfxGeometry';

const FLAT_MAT = { flatShading: true, transparent: true, depthWrite: false, side: THREE.DoubleSide } as const;
const ROCK_SHARD_GEO = new THREE.OctahedronGeometry(0.18, 0);
const SHOCK_CORE_GEO = new THREE.CylinderGeometry(0.28, 0.72, 0.55, 8, 1, true);
const CROSS_BEAM_GEO = new THREE.OctahedronGeometry(0.45, 0);

const TREMOR_SHARDS = [
  [-1.65, 2.35, -0.4, 6.2, -5.0, '#a78bfa'],
  [1.65, 2.25, -0.5, -5.8, 6.4, '#fbbf24'],
  [-1.05, 2.75, -1.45, 7.1, 4.8, '#c084fc'],
  [1.15, 2.65, -1.35, -6.5, -5.4, '#f59e0b'],
  [-1.85, 1.75, 0.55, 5.2, -6.8, '#ddd6fe'],
  [1.85, 1.85, 0.45, -5.5, 5.9, '#fde047'],
] as const;

/**
 * 震地柄擊: dual amber-gold & violet shockwave rings expanding across the ground
 * plus 6 launched low-poly rock crystals. Opacity capped <= 0.60.
 */
export function PommelTremorVfx() {
  const rootRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shardRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shardMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const elapsedRef = useRef(0);
  const duration = 0.56;

  const ringGeo = useMemo(() => getDashRingGeometry(), []);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const rawDt = getCombatDelta(delta);
    if (rawDt <= 0 && elapsedRef.current > 0) return;

    const dt = Math.min(Math.max(0, rawDt), 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    const t = time / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    const fade = (1 - t) * (1 - t * 0.4);

    if (outerRingRef.current) {
      const s = 0.65 + easeOut * 2.55;
      outerRingRef.current.scale.set(s, s, 1);
      outerRingRef.current.rotation.z += dt * 2.4;
    }
    if (innerRingRef.current) {
      const s = 0.45 + Math.pow(easeOut, 0.78) * 1.95;
      innerRingRef.current.scale.set(s, s, 1);
      innerRingRef.current.rotation.z -= dt * 3.2;
    }
    if (coreRef.current) {
      const cs = 0.7 + easeOut * 1.1;
      coreRef.current.scale.set(cs, 0.5 + (1 - t) * 0.9, cs);
      coreRef.current.position.y = 0.22 + easeOut * 0.35;
    }

    if (outerMatRef.current) outerMatRef.current.opacity = Math.min(0.58, fade * 0.58);
    if (innerMatRef.current) innerMatRef.current.opacity = Math.min(0.6, fade * 0.6);
    if (coreMatRef.current) coreMatRef.current.opacity = Math.min(0.46, fade * 0.46);

    for (let i = 0; i < TREMOR_SHARDS.length; i += 1) {
      const mesh = shardRefs.current[i];
      const mat = shardMatRefs.current[i];
      const [vx, vy, vz, rx, ry] = TREMOR_SHARDS[i];
      if (mesh) {
        mesh.position.set(vx * time, Math.max(0.05, vy * time - 4.8 * time * time), vz * time);
        mesh.rotation.set(rx * time, ry * time, 0);
        const s = 0.55 + (1 - t) * 0.75;
        mesh.scale.set(s * 0.85, s * 1.35, s * 0.85);
      }
      if (mat) mat.opacity = Math.min(0.6, (1 - t) * 0.6);
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.08, -1.65]}>
      <mesh ref={outerRingRef} geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial
          ref={outerMatRef}
          color="#8b5cf6"
          emissive="#a78bfa"
          emissiveIntensity={1.9}
          opacity={0.58}
          {...FLAT_MAT}
        />
      </mesh>
      <mesh ref={innerRingRef} geometry={ringGeo} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0.45]}>
        <meshStandardMaterial
          ref={innerMatRef}
          color="#f59e0b"
          emissive="#fcd34d"
          emissiveIntensity={2.0}
          opacity={0.6}
          {...FLAT_MAT}
        />
      </mesh>
      <mesh ref={coreRef} geometry={SHOCK_CORE_GEO} position={[0, 0.22, 0]}>
        <meshStandardMaterial
          ref={coreMatRef}
          color="#fde68a"
          emissive="#c084fc"
          emissiveIntensity={1.6}
          opacity={0.44}
          {...FLAT_MAT}
        />
      </mesh>
      {TREMOR_SHARDS.map((sp, idx) => (
        <mesh key={idx} geometry={ROCK_SHARD_GEO} ref={(el) => { shardRefs.current[idx] = el; }}>
          <meshStandardMaterial
            ref={(el) => { shardMatRefs.current[idx] = el; }}
            color={sp[5]}
            emissive={sp[5]}
            emissiveIntensity={1.55}
            opacity={0.6}
            {...FLAT_MAT}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 蓄力處決斬: crimson + gold-white vertical charged cleave crescent + guillotine cross-star burst.
 * Stronger star flare when `event.isCrit` (execute or crit). Opacity capped <= 0.62.
 */
export function ExecutionCleaveVfx({ event }: { event: CombatVfxEvent }) {
  const rootRef = useRef<THREE.Group>(null);
  const sweepRef = useRef<THREE.Group>(null);
  const starRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starAMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starBMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beamMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const elapsedRef = useRef(0);
  const duration = 0.44;
  const isStrong = Boolean(event.isCrit);

  const outerGeo = useMemo(() => getCrescentBladeGeometry('hero_heavy_outer'), []);
  const innerGeo = useMemo(() => getCrescentBladeGeometry('hero_heavy_inner'), []);
  const starGeo = useMemo(() => getStarSpikeGeometry(), []);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const rawDt = getCombatDelta(delta);
    if (rawDt <= 0 && elapsedRef.current > 0) return;

    const dt = Math.min(Math.max(0, rawDt), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    const arcEnv = t < 0.14 ? 0.45 + (t / 0.14) * 0.55 : 1 - (t - 0.14) / 0.86;
    const arcFade = arcEnv * arcEnv;

    if (sweepRef.current) {
      const s = (isStrong ? 1.04 : 0.92) + easeOut * 0.24;
      sweepRef.current.scale.set(s, s, 1);
      sweepRef.current.rotation.z = -0.52 + easeOut * 1.55;
    }
    if (starRef.current) {
      const starScale = Math.max(0.001, (isStrong ? 0.52 : 0.36) + arcEnv * (isStrong ? 0.88 : 0.55));
      starRef.current.scale.setScalar(starScale);
      starRef.current.rotation.z += dt * 2.8;
    }
    if (beamRef.current) {
      beamRef.current.scale.set(0.28 * (1 - t * 0.6), 2.8 + easeOut * 1.1, 0.28 * (1 - t * 0.6));
    }

    if (outerMatRef.current) outerMatRef.current.opacity = Math.min(0.6, arcFade * 0.6);
    if (innerMatRef.current) innerMatRef.current.opacity = Math.min(0.62, arcFade * 0.62);
    if (starAMatRef.current) starAMatRef.current.opacity = Math.min(0.62, arcFade * (isStrong ? 0.62 : 0.48));
    if (starBMatRef.current) starBMatRef.current.opacity = Math.min(0.56, arcFade * (isStrong ? 0.56 : 0.4));
    if (beamMatRef.current) beamMatRef.current.opacity = Math.min(0.58, arcFade * 0.58);
  });

  const x = event.originX ?? 0;
  const z = (event.originZ ?? -2.2) + 0.3;

  return (
    <group ref={rootRef} position={[x, 1.12, z]}>
      <group position={[0, 0.3, 0.86]} rotation={[0, -Math.PI * 0.5 + 0.1, 0]}>
        <group ref={sweepRef} rotation={[0, 0, -0.52]}>
          <mesh geometry={outerGeo}>
            <meshStandardMaterial
              ref={outerMatRef}
              color="#f43f5e"
              emissive="#e11d48"
              emissiveIntensity={2.0}
              opacity={0.6}
              {...FLAT_MAT}
            />
          </mesh>
          <mesh geometry={innerGeo} position={[0, 0, 0.025]}>
            <meshStandardMaterial
              ref={innerMatRef}
              color="#fffbeb"
              emissive="#fde047"
              emissiveIntensity={2.2}
              opacity={0.62}
              {...FLAT_MAT}
            />
          </mesh>
        </group>
      </group>

      <mesh ref={beamRef} geometry={CROSS_BEAM_GEO} rotation={[0, 0, 0.22]}>
        <meshStandardMaterial
          ref={beamMatRef}
          color="#fef08a"
          emissive="#f43f5e"
          emissiveIntensity={2.1}
          opacity={0.58}
          {...FLAT_MAT}
        />
      </mesh>

      <group ref={starRef} position={[0, 0.05, 0.1]} rotation={[0, 0.3, 0]}>
        <mesh geometry={starGeo}>
          <meshStandardMaterial
            ref={starAMatRef}
            color="#fffbeb"
            emissive="#fde047"
            emissiveIntensity={2.3}
            opacity={0.62}
            {...FLAT_MAT}
          />
        </mesh>
        <mesh geometry={starGeo} rotation={[0, Math.PI * 0.5, Math.PI * 0.25]} scale={0.85}>
          <meshStandardMaterial
            ref={starBMatRef}
            color="#fb7185"
            emissive="#f43f5e"
            emissiveIntensity={2.1}
            opacity={0.56}
            {...FLAT_MAT}
          />
        </mesh>
      </group>
    </group>
  );
}
