import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatVfxEvent } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getCrescentBladeGeometry, getStarSpikeGeometry } from '../../shared/vfxGeometry';

interface ShardSpec {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  baseScale: number;
  color: string;
}

interface AcidGlobSpec {
  delay: number;
  flight: number;
  arcX: number;
  arcY: number;
  radius: number;
  color: string;
}

function updateShards(
  specs: ShardSpec[],
  meshes: (THREE.Mesh | null)[],
  mats: (THREE.MeshStandardMaterial | null)[],
  time: number,
  fade: number,
  gravity: number,
  mode: 'stretch' | 'uniform' | 'clampY',
) {
  for (let i = 0; i < specs.length; i += 1) {
    const mesh = meshes[i];
    const mat = mats[i];
    const sp = specs[i];
    if (mesh) {
      mesh.visible = true;
      const y = sp.vy * time - gravity * time * time;
      mesh.position.set(sp.vx * time, mode === 'clampY' ? Math.max(0, y) : y, sp.vz * time);
      mesh.rotation.set(sp.rx * time, sp.ry * time, 0);
      if (mode === 'stretch') {
        mesh.scale.set(
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (0.45 + fade * 0.8),
          sp.baseScale * (1.2 + fade * 1.3),
        );
      } else {
        mesh.scale.setScalar(Math.max(0.001, sp.baseScale * (0.4 + fade * 0.85)));
      }
    }
    if (mat) mat.opacity = fade;
  }
}

export function EnemyStrikeVfx({ event }: { event: CombatVfxEvent }) {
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

  const outerClawGeo = useMemo(() => getCrescentBladeGeometry('enemy_claw_outer'), []);
  const innerClawGeo = useMemo(() => getCrescentBladeGeometry('enemy_claw_inner'), []);
  const starGeo = useMemo(() => getStarSpikeGeometry(), []);

  const sparks = useMemo<ShardSpec[]>(() => {
    const palette = ['#ef4444', '#fb7185', '#ffe4e6', '#f43f5e'];
    return Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * Math.PI * 2 + (event.id % 5) * 0.5;
      const speed = 3.4 + ((i * 19 + event.id) % 6) * 0.36;
      return {
        vx: Math.cos(angle) * speed,
        vy: 0.8 + ((i * 13 + event.id) % 5) * 0.35,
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
    const dt = Math.min(getCombatDelta(delta), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    const easeOut = 1 - (1 - t) * (1 - t);
    if (clawGroupRef.current) {
      clawGroupRef.current.scale.setScalar(0.74 + easeOut * 0.62);
      clawGroupRef.current.rotation.y = -0.92 + easeOut * 1.84;
    }

    // Strict mobile portrait ceiling: enemy claw outer arcs <= 0.78 opacity
    const arcOpacity = t < 0.16 ? t / 0.16 : 1 - (t - 0.16) / 0.84;
    for (let i = 0; i < 3; i += 1) {
      const mat = clawMatRefs.current[i];
      if (mat) mat.opacity = arcOpacity * (i === 1 ? 0.76 : 0.7);
    }
    if (coreMatRef.current) coreMatRef.current.opacity = arcOpacity * 0.74;

    if (flashRef.current && flashMatRef.current) {
      const flashT = Math.min(1, t / 0.42);
      const flashScale = 0.54 * (1 - flashT * 0.78) * (0.4 + Math.sin(flashT * Math.PI) * 0.9);
      flashRef.current.scale.setScalar(Math.max(0.001, flashScale));
      flashRef.current.rotation.z = tiltZ + elapsedRef.current * 4.5;
      flashMatRef.current.opacity = (1 - flashT) * 0.82;
    }

    updateShards(sparks, sparkRefs.current, sparkMatRefs.current, elapsedRef.current, 1 - t, 3.8, 'stretch');
  });

  return (
    <group ref={rootRef} position={[0, 1.05, 1.95]}>
      {/* Triple razor-tapered crimson crescent claw arcs (outer opacity <= 0.76) */}
      <group rotation={[-0.18, -0.32, tiltZ]}>
        <group ref={clawGroupRef} rotation={[Math.PI * 0.46, -0.92, 0]}>
          <mesh geometry={outerClawGeo} position={[0, 0, 0.22]} scale={[0.88, 0.88, 1]}>
            <meshStandardMaterial ref={(el) => { clawMatRefs.current[0] = el; }} color="#ef4444" emissive="#f43f5e" emissiveIntensity={2.1} flatShading transparent opacity={0.7} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={outerClawGeo}>
            <meshStandardMaterial ref={(el) => { clawMatRefs.current[1] = el; }} color="#dc2626" emissive="#ef4444" emissiveIntensity={2.3} flatShading transparent opacity={0.76} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={innerClawGeo} position={[0, 0, 0.03]}>
            <meshStandardMaterial ref={coreMatRef} color="#ffe4e6" emissive="#fb7185" emissiveIntensity={2.4} flatShading transparent opacity={0.74} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={outerClawGeo} position={[0, 0, -0.22]} scale={[0.88, 0.88, 1]}>
            <meshStandardMaterial ref={(el) => { clawMatRefs.current[2] = el; }} color="#ef4444" emissive="#f43f5e" emissiveIntensity={2.1} flatShading transparent opacity={0.7} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>
      {/* Faceted crimson star impact glint */}
      <mesh ref={flashRef} geometry={starGeo} rotation={[-0.15, -0.35, 0]}>
        <meshStandardMaterial ref={flashMatRef} color="#ffe4e6" emissive="#ef4444" emissiveIntensity={2.4} flatShading transparent opacity={0.82} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* Crimson hit sparks */}
      {sparks.map((sp, idx) => (
        <mesh key={idx} ref={(el) => { sparkRefs.current[idx] = el; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={(el) => { sparkMatRefs.current[idx] = el; }} color={sp.color} emissive={sp.color} emissiveIntensity={2.1} flatShading transparent opacity={0.92} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function EnemyAcidVfx({ event }: { event: CombatVfxEvent }) {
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
  const duration = 0.66;
  const burstStart = 0.22;
  const startY = event.originY ?? 1.1;

  const globs = useMemo<AcidGlobSpec[]>(
    () => [
      { delay: 0.0, flight: 0.22, arcX: -0.44, arcY: 0.92, radius: 0.22, color: '#84cc16' },
      { delay: 0.025, flight: 0.22, arcX: 0.0, arcY: 1.12, radius: 0.26, color: '#4ade80' },
      { delay: 0.055, flight: 0.22, arcX: 0.44, arcY: 0.86, radius: 0.21, color: '#a3e635' },
    ],
    [],
  );

  const droplets = useMemo<ShardSpec[]>(() => {
    const palette = ['#a3e635', '#4ade80', '#bef264', '#84cc16'];
    return Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2 + (event.id % 5) * 0.35;
      const speed = 2.4 + ((i * 29 + event.id) % 6) * 0.32;
      return {
        vx: Math.cos(angle) * speed,
        vy: 1.6 + ((i * 17 + event.id) % 5) * 0.36,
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
    const dt = Math.min(getCombatDelta(delta), 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    if (time >= duration) {
      root.visible = false;
      return;
    }

    // 3 arcing acid globs from [0, startY, -2.0] to [0, 1.0, 2.2]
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
      const gy = startY + (1.0 - startY) * localT + g.arcY * sinArc;
      const gz = -2.0 + 4.2 * localT;

      if (globMesh) {
        globMesh.visible = true;
        globMesh.position.set(gx, gy, gz);
        globMesh.rotation.set(time * 9 + i, time * 7, 0);
        const pulse = 1 + sinArc * 0.22;
        globMesh.scale.set(g.radius * 0.92 * pulse, g.radius * 0.92 * pulse, g.radius * 1.42 * pulse);
      }

      if (trailMesh) {
        const pTrail = Math.max(0, localT - 0.11);
        const sinTrail = Math.sin(pTrail * Math.PI);
        trailMesh.visible = localT > 0.06;
        trailMesh.position.set(
          g.arcX * sinTrail,
          startY + (1.0 - startY) * pTrail + g.arcY * sinTrail,
          -2.0 + 4.2 * pTrail,
        );
        trailMesh.rotation.set(time * 7, time * 9, 0);
        trailMesh.scale.setScalar(g.radius * 0.56);
      }
    }

    // Venom burst synced to arrival at hero [0, 1.0, 2.2] (burstStart = 0.22s)
    const burstGroup = burstGroupRef.current;
    if (!burstGroup) return;
    if (time < burstStart) {
      burstGroup.visible = false;
      return;
    }
    burstGroup.visible = true;
    const bt = Math.min(1, (time - burstStart) / (duration - burstStart));
    const bTime = time - burstStart;
    const easeOut = 1 - (1 - bt) * (1 - bt);
    const fade = 1 - bt;

    if (burstCoreRef.current && burstCoreMatRef.current) {
      const coreScale = 0.26 + Math.sin(Math.min(1, bt * 1.6) * Math.PI) * 0.72;
      burstCoreRef.current.scale.setScalar(Math.max(0.001, coreScale));
      burstCoreRef.current.rotation.set(bTime * 5, bTime * 6, 0);
      burstCoreMatRef.current.opacity = fade * 0.76;
    }

    if (splashRingRef.current && splashRingMatRef.current) {
      const ringScale = 0.35 + easeOut * 1.9;
      splashRingRef.current.scale.set(ringScale, ringScale, 1);
      splashRingMatRef.current.opacity = fade * 0.78;
    }

    updateShards(droplets, dropRefs.current, dropMatRefs.current, bTime, fade, 4.6, 'uniform');
  });

  return (
    <group ref={rootRef}>
      {globs.map((g, idx) => (
        <group key={idx}>
          <mesh ref={(el) => { globRefs.current[idx] = el; }} visible={false}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={g.color} emissive="#a3e635" emissiveIntensity={2.2} flatShading transparent opacity={0.92} depthWrite={false} />
          </mesh>
          <mesh ref={(el) => { trailRefs.current[idx] = el; }} visible={false}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#bef264" emissive="#84cc16" emissiveIntensity={1.9} flatShading transparent opacity={0.76} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <group ref={burstGroupRef} position={[0, 1.0, 2.2]} visible={false}>
        <mesh ref={burstCoreRef}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={burstCoreMatRef} color="#bef264" emissive="#84cc16" emissiveIntensity={2.3} flatShading transparent opacity={0.76} depthWrite={false} />
        </mesh>
        <mesh ref={splashRingRef} position={[0, -0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.13, 5, 18]} />
          <meshStandardMaterial ref={splashRingMatRef} color="#84cc16" emissive="#4ade80" emissiveIntensity={2.1} flatShading transparent opacity={0.78} depthWrite={false} />
        </mesh>
        {droplets.map((d, idx) => (
          <mesh key={idx} ref={(el) => { dropRefs.current[idx] = el; }}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial ref={(el) => { dropMatRefs.current[idx] = el; }} color={d.color} emissive={d.color} emissiveIntensity={2.0} flatShading transparent opacity={0.92} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EnemySlamVfx({ event }: { event: CombatVfxEvent }) {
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
    const dt = Math.min(getCombatDelta(delta), 0.05);
    elapsedRef.current += dt;
    const time = elapsedRef.current;
    const t = time / duration;
    if (t >= 1) {
      root.visible = false;
      return;
    }

    if (originRingRef.current && originRingMatRef.current) {
      const ot = Math.min(1, time / 0.42);
      const os = 0.45 + (1 - (1 - ot) * (1 - ot)) * 1.9;
      originRingRef.current.scale.set(os, os, 1);
      originRingMatRef.current.opacity = (1 - ot) * 0.82;
    }

    const rollT = Math.min(1, time / rollDuration);
    const easeRoll = 1 - (1 - rollT) * (1 - rollT);
    const afterT = time > rollDuration ? (time - rollDuration) / (duration - rollDuration) : 0;

    if (waveGroupRef.current) {
      const radialScale = 0.52 + easeRoll * 1.45 + afterT * 0.7;
      waveGroupRef.current.position.set(0, 0.12, -2.0 + 4.2 * easeRoll);
      waveGroupRef.current.scale.set(radialScale, 1, radialScale);
      waveGroupRef.current.rotation.y += dt * 4.2;
    }

    const waveOpacity = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
    if (waveOuterMatRef.current) waveOuterMatRef.current.opacity = waveOpacity * 0.82;
    if (waveInnerMatRef.current) waveInnerMatRef.current.opacity = waveOpacity * 0.78;

    const spikeHeight = Math.max(0.05, (0.35 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.9) * (1 - afterT * 0.7));
    for (let i = 0; i < spikes.length; i += 1) {
      const mesh = spikeRefs.current[i];
      const mat = spikeMatRefs.current[i];
      if (mesh) {
        mesh.scale.set(1, spikeHeight, 1);
        mesh.position.y = 0.32 * spikeHeight;
      }
      if (mat) mat.opacity = waveOpacity * 0.82;
    }

    const impactStart = 0.34;
    if (time < impactStart) {
      if (heroRingRef.current) heroRingRef.current.visible = false;
      for (let i = 0; i < debris.length; i += 1) {
        const mesh = debrisRefs.current[i];
        if (mesh) mesh.visible = false;
      }
      return;
    }

    const dTime = time - impactStart;
    const ht = Math.min(1, dTime / (duration - impactStart));
    if (heroRingRef.current && heroRingMatRef.current) {
      heroRingRef.current.visible = true;
      const hs = 0.45 + (1 - (1 - ht) * (1 - ht)) * 2.1;
      heroRingRef.current.scale.set(hs, hs, 1);
      heroRingMatRef.current.opacity = (1 - ht) * 0.82;
    }
    updateShards(debris, debrisRefs.current, debrisMatRefs.current, dTime, 1 - ht, 5.2, 'clampY');
  });

  return (
    <group ref={rootRef}>
      <mesh ref={originRingRef} position={[0, 0.12, -2.0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.95, 0.12, 5, 14]} />
        <meshStandardMaterial ref={originRingMatRef} color="#10b981" emissive="#34d399" emissiveIntensity={2.1} flatShading transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <group ref={waveGroupRef} position={[0, 0.12, -2.0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.16, 5, 12]} />
          <meshStandardMaterial ref={waveOuterMatRef} color="#10b981" emissive="#34d399" emissiveIntensity={2.2} flatShading transparent opacity={0.82} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, Math.PI / 12]}>
          <torusGeometry args={[0.68, 0.11, 5, 12]} />
          <meshStandardMaterial ref={waveInnerMatRef} color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.3} flatShading transparent opacity={0.78} depthWrite={false} />
        </mesh>
        {spikes.map((sp, idx) => (
          <mesh key={idx} ref={(el) => { spikeRefs.current[idx] = el; }} position={[sp.x, 0.32, sp.z]} rotation={[Math.sin(sp.angle) * 0.24, -sp.angle, -Math.cos(sp.angle) * 0.24]}>
            <coneGeometry args={[0.19, 0.86, 5]} />
            <meshStandardMaterial ref={(el) => { spikeMatRefs.current[idx] = el; }} color={sp.color} emissive={sp.emissive} emissiveIntensity={2.1} flatShading transparent opacity={0.82} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={heroRingRef} position={[0, 0.12, 2.2]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1.0, 0.14, 5, 16]} />
        <meshStandardMaterial ref={heroRingMatRef} color="#fbbf24" emissive="#fde047" emissiveIntensity={2.4} flatShading transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <group position={[0, 0.18, 2.2]}>
        {debris.map((d, idx) => (
          <mesh key={idx} ref={(el) => { debrisRefs.current[idx] = el; }} visible={false}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial ref={(el) => { debrisMatRefs.current[idx] = el; }} color={d.color} emissive={d.color} emissiveIntensity={2.0} flatShading transparent opacity={0.92} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
