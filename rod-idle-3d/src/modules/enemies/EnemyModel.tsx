import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { CombatPhase, EnemyModelId, EnemyTier } from '../../shared/types';
import { ENEMY_TEMPLATES } from './enemyData';
import {
  ENEMY_RIG_PROFILES,
  animateEnemyRig,
  captureEnemyRig,
  type CapturedRig,
} from './enemyRig';
import { ForestEnemyMeshes } from './ForestEnemyMeshes';
import { DesertEnemyMeshes } from './DesertEnemyMeshes';
import { IcefieldEnemyMeshes } from './IcefieldEnemyMeshes';

export interface EnemyModelProps {
  enemyId: EnemyModelId;
  tier: EnemyTier;
  lastHitAt: number;
  lastAttackAt: number;
  lastSkillAt?: number;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
  isTelegraphing?: boolean;
  enemyNextIsSkill?: boolean;
}

type EmissiveMode = 'none' | 'hit' | 'telegraph' | 'skill_telegraph' | 'skill_cast';

function EnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
  const biome = ENEMY_TEMPLATES[enemyId].biome;
  if (biome === 'forest') return <ForestEnemyMeshes enemyId={enemyId} />;
  if (biome === 'desert') return <DesertEnemyMeshes enemyId={enemyId} />;
  return <IcefieldEnemyMeshes enemyId={enemyId} />;
}

function applyEmissiveOverride(
  group: THREE.Group,
  mode: EmissiveMode,
  intensity = 0.85,
  hexOverride?: number,
) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || !mat.isMeshStandardMaterial) return;

    if (mat.userData.origEmissiveHex === undefined) {
      mat.userData.origEmissiveHex = mat.emissive.getHex();
      mat.userData.origEmissiveIntensity = mat.emissiveIntensity;
    }

    if (mode === 'none') {
      mat.emissive.setHex(mat.userData.origEmissiveHex as number);
      mat.emissiveIntensity = mat.userData.origEmissiveIntensity as number;
    } else if (hexOverride !== undefined) {
      mat.emissive.setHex(hexOverride);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'hit') {
      mat.emissive.setHex(0xfff3c4);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'telegraph') {
      mat.emissive.setHex(0xff3b30);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'skill_telegraph') {
      mat.emissive.setHex(0xec4899);
      mat.emissiveIntensity = intensity;
    } else if (mode === 'skill_cast') {
      mat.emissive.setHex(0xf43f5e);
      mat.emissiveIntensity = intensity;
    }
  });
}

export function EnemyModel({
  enemyId,
  tier,
  lastHitAt,
  lastAttackAt,
  lastSkillAt = 0,
  combatPhase = 'fighting',
  phaseProgress = 0,
  isTelegraphing = false,
  enemyNextIsSkill = false,
}: EnemyModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const rigRef = useRef<CapturedRig>({});
  const emissiveModeRef = useRef<EmissiveMode>('none');
  const wasRespawningRef = useRef(false);
  const spawnAtRef = useRef(0);

  // Freshly capture articulated rig joints & reset emissive cache whenever enemyId remounts
  useLayoutEffect(() => {
    emissiveModeRef.current = 'none';
    if (bodyRef.current) {
      rigRef.current = captureEnemyRig(bodyRef.current);
    } else {
      rigRef.current = {};
    }
  }, [enemyId]);

  useFrame((state, delta) => {
    const now = performance.now();
    const t = state.clock.elapsedTime;

    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    const profile = ENEMY_RIG_PROFILES[enemyId];

    // Cleanly hide enemy during same-stage post-kill respawning pause
    if (combatPhase === 'respawning') {
      wasRespawningRef.current = true;
      root.visible = false;
      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
      return;
    }

    const isTransition = combatPhase === 'walking' || combatPhase === 'biome_transition';
    if (isTransition) {
      wasRespawningRef.current = false;
      spawnAtRef.current = 0;
    } else if (wasRespawningRef.current && combatPhase === 'fighting') {
      wasRespawningRef.current = false;
      spawnAtRef.current = now;
    }

    const flashPoint = combatPhase === 'biome_transition' ? 0.48 : 0.62;
    const clampedProgress = Math.max(0, Math.min(1, phaseProgress));

    // Hide enemy before portal flash while hero runs into portal on cleared stage
    if (isTransition && clampedProgress < flashPoint) {
      root.visible = false;
      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
      return;
    }

    root.visible = true;

    let offsetX = 0;
    // Floating wisps hover cleanly; grounded creatures stay planted (minimal breathing y >= 0)
    let offsetY =
      profile.archetype === 'floating'
        ? Math.sin(t * profile.bobSpeed) * profile.bobAmp
        : Math.max(0, Math.sin(t * profile.bobSpeed)) * profile.bobAmp;
    let offsetZ = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;

    let isMoving = false;
    let isSkillCast = false;
    let skillProgress = 0;
    let isMeleeAttack = false;
    let meleeProgress = 0;
    let isHit = false;
    let hitStrength = 0;

    if (isTransition) {
      isMoving = true;
      const arrive = (clampedProgress - flashPoint) / (1 - flashPoint);
      const easeOut = 1 - (1 - arrive) * (1 - arrive);
      offsetZ = -3.2 * (1 - easeOut);

      if (tier === 'major_boss' || tier === 'mega_boss') {
        const dropT = Math.min(1, arrive / 0.78);
        offsetY = offsetY * arrive + 3.2 * (1 - dropT * dropT);
        if (arrive > 0.78) {
          const impact = Math.sin(((arrive - 0.78) / 0.22) * Math.PI);
          scaleX = 1 + impact * 0.16;
          scaleY = 1 - impact * 0.18;
          scaleZ = 1 + impact * 0.16;
        }
      } else {
        offsetY += Math.abs(Math.sin(t * 13)) * 0.2 * (1 - easeOut);
        bodyRotX = 0.16 * (1 - easeOut);
      }

      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    } else {
      const skillElapsed = now - lastSkillAt;
      isSkillCast = lastSkillAt > 0 && skillElapsed >= 0 && skillElapsed < 580;
      const atkElapsed = now - lastAttackAt;
      isMeleeAttack = !isSkillCast && lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 440;

      // Telegraph before attack/skill
      if (isTelegraphing && combatPhase === 'fighting' && !isSkillCast && !isMeleeAttack) {
        if (enemyNextIsSkill) {
          bodyRotX = -0.28;
          offsetX = Math.sin(t * 58) * 0.1;
          bodyRotZ = Math.cos(t * 52) * 0.08;
          const throb = Math.sin(t * 32) * 0.035;
          scaleX = 1.1 + throb;
          scaleY = 0.9 - throb;
          scaleZ = 1.1 + throb;
        } else {
          bodyRotX = -0.2;
          scaleX = 1.06;
          scaleY = 0.92;
          scaleZ = 1.06;
        }
      }

      // Monster Active Skill Cast (580ms): rear up, glow crimson/gold, slam forward with tier-safe clearance
      if (isSkillCast) {
        skillProgress = skillElapsed / 580;
        const p = skillProgress;
        const slamDist = profile.skillLunge;
        if (p < 0.42) {
          const up = p / 0.42;
          const ease = 1 - (1 - up) * (1 - up);
          offsetY += (tier === 'mega_boss' ? 0.36 : 0.55) * ease;
          offsetZ -= 0.32 * ease;
          bodyRotX = -0.26 * ease;
          bodyRotZ = Math.sin(up * Math.PI * 5) * 0.06;
          const s = 1 + 0.18 * ease;
          scaleX = s;
          scaleY = s;
          scaleZ = s;
        } else if (p < 0.70) {
          const slam = (p - 0.42) / 0.28;
          const slamEase = 1 - (1 - slam) * (1 - slam);
          offsetZ = -0.32 + (slamDist + 0.32) * slamEase;
          offsetY += (1 - slam * slam) * (tier === 'mega_boss' ? 0.36 : 0.55);
          bodyRotX = -0.26 + slamEase * 0.58;
          bodyRotY = Math.sin(slam * Math.PI) * 0.26;
          scaleX = 1.18 - slam * 0.06;
          scaleY = 1.18 - slam * 0.22;
          scaleZ = 1.18 + slam * 0.08;
        } else {
          const ret = (p - 0.70) / 0.30;
          const inv = 1 - ret;
          offsetZ = slamDist * inv * inv;
          bodyRotX = 0.32 * inv;
          scaleX = 1 + 0.12 * inv;
          scaleY = 1;
          scaleZ = 1 + 0.26 * inv;
        }
      } else if (isMeleeAttack) {
        meleeProgress = atkElapsed / 440;
        const lungeDist = profile.meleeLunge;
        if (atkElapsed < 150) {
          const p = atkElapsed / 150;
          const lunge = 1 - (1 - p) * (1 - p);
          offsetZ += lungeDist * lunge;
          offsetY += Math.sin(p * Math.PI) * (tier === 'mega_boss' ? 0.14 : 0.22);
          bodyRotX = 0.24 * lunge;
          bodyRotY = -0.28 * (1 - lunge) + 0.48 * lunge;
          bodyRotZ = -0.18 * Math.sin(p * Math.PI);
        } else if (atkElapsed < 230) {
          const s = (atkElapsed - 150) / 80;
          offsetZ += lungeDist * (1 - s * 0.14);
          bodyRotX = 0.24 - s * 0.08;
          bodyRotY = 0.48 - s * 0.82;
          bodyRotZ = 0.18 * Math.sin(s * Math.PI);
        } else {
          const r = (atkElapsed - 230) / 210;
          const inv = 1 - r;
          offsetZ += lungeDist * 0.86 * inv * inv;
          offsetY += Math.sin(r * Math.PI) * 0.16;
          bodyRotX = 0.16 * inv;
          bodyRotY = -0.34 * inv;
          bodyRotZ = 0;
        }
      }

      // Brisk spawn arrival leap-in after respawning pause (320ms)
      const spawnElapsed = now - spawnAtRef.current;
      if (spawnAtRef.current > 0 && spawnElapsed >= 0 && spawnElapsed < 320) {
        isMoving = true;
        const sp = spawnElapsed / 320;
        const easeOut = 1 - (1 - sp) * (1 - sp);
        offsetZ -= 1.85 * (1 - easeOut);
        offsetY += Math.sin(sp * Math.PI) * 0.42;
        bodyRotX += 0.2 * (1 - easeOut);
        const popScale = 0.35 + 0.65 * easeOut;
        scaleX *= popScale;
        scaleY *= popScale;
        scaleZ *= popScale;
        if (sp > 0.72) {
          const land = Math.sin(((sp - 0.72) / 0.28) * Math.PI);
          scaleX *= 1 + land * 0.14;
          scaleY *= 1 - land * 0.16;
          scaleZ *= 1 + land * 0.14;
        }
      }

      // Subtle crisp hit reaction (130ms) that preserves monster silhouette & color readability
      const hitElapsed = now - lastHitAt;
      isHit = lastHitAt > 0 && hitElapsed >= 0 && hitElapsed < 130;
      if (isHit) {
        hitStrength = 1 - hitElapsed / 130;
        offsetZ -= hitStrength * (tier === 'mega_boss' ? 0.24 : 0.38);
        bodyRotX -= hitStrength * (tier === 'mega_boss' ? 0.16 : 0.24);
        scaleX *= 1 + hitStrength * 0.12;
        scaleY *= 1 - hitStrength * 0.12;
        scaleZ *= 1 + hitStrength * 0.08;
        applyEmissiveOverride(body, 'hit', 0.42 * (0.35 + 0.65 * hitStrength));
        emissiveModeRef.current = 'hit';
      } else if (isSkillCast) {
        if (skillProgress < 0.42) {
          const intensity = 0.9 + 0.6 * (skillProgress / 0.42);
          applyEmissiveOverride(body, 'skill_cast', intensity, 0xf43f5e);
        } else {
          const fade = 1 - ((skillProgress - 0.42) / 0.58) * 0.65;
          applyEmissiveOverride(body, 'skill_cast', 1.4 * fade, 0xfacc15);
        }
        emissiveModeRef.current = 'skill_cast';
      } else if (isTelegraphing && combatPhase === 'fighting') {
        if (enemyNextIsSkill) {
          const pulse = 0.65 + 0.75 * (0.5 + 0.5 * Math.sin(t * 28));
          applyEmissiveOverride(body, 'skill_telegraph', pulse);
          emissiveModeRef.current = 'skill_telegraph';
        } else {
          const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 22));
          applyEmissiveOverride(body, 'telegraph', pulse);
          emissiveModeRef.current = 'telegraph';
        }
      } else if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    }

    // Drive articulated joints (legs, arms, wings, jaw, tail, core, orbits)
    animateEnemyRig(rigRef.current, profile, {
      t,
      isMoving,
      isTelegraphing: isTelegraphing && combatPhase === 'fighting',
      enemyNextIsSkill,
      isMelee: isMeleeAttack,
      meleeProgress,
      isSkill: isSkillCast,
      skillProgress,
      isHit,
      hitStrength,
    });

    root.position.set(offsetX, 0, -2.2 + offsetZ);
    body.position.y = offsetY;
    body.rotation.set(bodyRotX, bodyRotY, bodyRotZ);
    body.scale.set(scaleX, scaleY, scaleZ);

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * (tier === 'mega_boss' ? 1.2 : 0.9);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= delta * 1.9;
    }
  });

  const isMajor = tier === 'major_boss';
  const isMega = tier === 'mega_boss';

  return (
    <group ref={rootRef} position={[0, 0, -2.2]}>
      {isMajor && (
        <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.18, 1.46, 20]} />
          <meshStandardMaterial
            color="#f97316"
            emissive="#ea580c"
            emissiveIntensity={1.1}
            flatShading
            transparent
            opacity={0.85}
            side={2}
          />
        </mesh>
      )}

      {isMega && (
        <>
          <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.65, 1.98, 24]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.25}
              flatShading
              transparent
              opacity={0.9}
              side={2}
            />
          </mesh>
          <mesh ref={innerRingRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.42, 16]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#e11d48"
              emissiveIntensity={1.2}
              flatShading
              transparent
              opacity={0.85}
              side={2}
            />
          </mesh>
        </>
      )}

      {/* CRITICAL: key={enemyId} forces a clean Three.js remount so materials & transforms NEVER leak across swaps */}
      <group ref={bodyRef}>
        <EnemySilhouette key={enemyId} enemyId={enemyId} />
      </group>
    </group>
  );
}
