import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { CombatPhase, EnemyModelId, EnemyTier } from '../../shared/types';
import { NormalEnemySilhouette } from './NormalEnemyMeshes';
import { BossEnemySilhouette } from './BossEnemyMeshes';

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

function isBossEnemyId(enemyId: EnemyModelId): boolean {
  return enemyId.startsWith('boss_') || enemyId.startsWith('mega_');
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
      mat.emissive.setHex(0xffffff);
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
  const emissiveModeRef = useRef<EmissiveMode>('none');
  const wasRespawningRef = useRef(false);
  const spawnAtRef = useRef(0);

  // Reset flash state when enemy changes
  useEffect(() => {
    emissiveModeRef.current = 'none';
  }, [enemyId]);

  useFrame((state, delta) => {
    const now = performance.now();
    const t = state.clock.elapsedTime;

    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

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

    // Idle bobbing
    const bobSpeed = tier === 'mega_boss' ? 1.8 : tier === 'major_boss' ? 2.2 : 3.0;
    const bobAmp = enemyId === 'ice_wisp' ? 0.14 : 0.05;
    let offsetX = 0;
    let offsetY = Math.sin(t * bobSpeed) * bobAmp;
    let offsetZ = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;

    if (isTransition) {
      // Dramatic stage entry after portal flash: z = -5.4 -> -2.2 (Bosses slam down from y = 3.2 -> 0)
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
        offsetY += Math.abs(Math.sin(t * 13)) * 0.22 * (1 - easeOut);
        bodyRotX = 0.18 * (1 - easeOut);
      }

      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    } else {
      const skillElapsed = now - lastSkillAt;
      const isSkillCast = lastSkillAt > 0 && skillElapsed >= 0 && skillElapsed < 580;
      const atkElapsed = now - lastAttackAt;
      const isMeleeAttack = !isSkillCast && lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 440;

      // Telegraph before attack/skill
      if (isTelegraphing && combatPhase === 'fighting' && !isSkillCast && !isMeleeAttack) {
        if (enemyNextIsSkill) {
          // Skill telegraph: intense shake + crouched charge
          bodyRotX = -0.34;
          offsetX = Math.sin(t * 58) * 0.11;
          bodyRotZ = Math.cos(t * 52) * 0.1;
          const throb = Math.sin(t * 32) * 0.04;
          scaleX = 1.12 + throb;
          scaleY = 0.88 - throb;
          scaleZ = 1.12 + throb;
        } else {
          // Normal telegraph: lean back & coil
          bodyRotX = -0.26;
          scaleX = 1.08;
          scaleY = 0.9;
          scaleZ = 1.08;
        }
      }

      // Monster Active Skill Cast (580ms): rear up (y + 0.6, scale 1.25), glow crimson/gold, slam forward (+1.8 Z)
      if (isSkillCast) {
        const p = skillElapsed / 580;
        if (p < 0.42) {
          const up = p / 0.42;
          const ease = 1 - (1 - up) * (1 - up);
          offsetY += 0.6 * ease;
          offsetZ -= 0.35 * ease;
          bodyRotX = -0.34 * ease;
          bodyRotZ = Math.sin(up * Math.PI * 5) * 0.08;
          const s = 1 + 0.25 * ease;
          scaleX = s;
          scaleY = s;
          scaleZ = s;
        } else if (p < 0.70) {
          const slam = (p - 0.42) / 0.28;
          const slamEase = 1 - (1 - slam) * (1 - slam);
          offsetZ = -0.35 + 2.15 * slamEase; // slams forward to offsetZ = +1.8
          offsetY += (1 - slam * slam) * 0.6;
          bodyRotX = -0.34 + slamEase * 0.74;
          bodyRotY = Math.sin(slam * Math.PI) * 0.35;
          scaleX = 1.25 - slam * 0.08;
          scaleY = 1.25 - slam * 0.25;
          scaleZ = 1.25 + slam * 0.1;
        } else {
          const ret = (p - 0.70) / 0.30;
          const inv = 1 - ret;
          offsetZ = 1.8 * inv * inv;
          bodyRotX = 0.4 * inv;
          scaleX = 1 + 0.17 * inv;
          scaleY = 1;
          scaleZ = 1 + 0.35 * inv;
        }
      } else if (isMeleeAttack) {
        // Monster Melee Charge & Swipe (440ms): charge +2.7 Z into hero (z = -2.2 -> +0.5) with ferocious body twist
        if (atkElapsed < 150) {
          const p = atkElapsed / 150;
          const lunge = 1 - (1 - p) * (1 - p);
          offsetZ += 2.7 * lunge;
          offsetY += Math.sin(p * Math.PI) * 0.24;
          bodyRotX = 0.32 * lunge;
          bodyRotY = -0.35 * (1 - lunge) + 0.65 * lunge;
          bodyRotZ = -0.26 * Math.sin(p * Math.PI);
        } else if (atkElapsed < 230) {
          const s = (atkElapsed - 150) / 80;
          offsetZ += 2.7 * (1 - s * 0.15);
          bodyRotX = 0.32 - s * 0.1;
          bodyRotY = 0.65 - s * 1.05;
          bodyRotZ = 0.24 * Math.sin(s * Math.PI);
        } else {
          const r = (atkElapsed - 230) / 210;
          const inv = 1 - r;
          offsetZ += 2.7 * 0.85 * inv * inv;
          offsetY += Math.sin(r * Math.PI) * 0.2;
          bodyRotX = 0.22 * inv;
          bodyRotY = -0.4 * inv;
          bodyRotZ = 0;
        }
      }

      // Brisk spawn arrival animation right after 'respawning' ends (320ms leap-in + landing bounce)
      const spawnElapsed = now - spawnAtRef.current;
      if (spawnAtRef.current > 0 && spawnElapsed >= 0 && spawnElapsed < 320) {
        const sp = spawnElapsed / 320;
        const easeOut = 1 - (1 - sp) * (1 - sp);
        offsetZ -= 1.85 * (1 - easeOut);
        offsetY += Math.sin(sp * Math.PI) * 0.46;
        bodyRotX += 0.22 * (1 - easeOut);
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

      // Heavy Hit Reaction (240ms): bright white flash, violent -0.55 Z knockback, squash & backward tilt
      const hitElapsed = now - lastHitAt;
      const isHit = lastHitAt > 0 && hitElapsed >= 0 && hitElapsed < 240;
      if (isHit) {
        const hp = 1 - hitElapsed / 240;
        offsetZ -= hp * 0.55;
        bodyRotX -= hp * 0.38;
        scaleX *= 1 + hp * 0.22;
        scaleY *= 1 - hp * 0.22;
        scaleZ *= 1 + hp * 0.14;
        applyEmissiveOverride(body, 'hit', 1.3 * (0.45 + 0.55 * hp));
        emissiveModeRef.current = 'hit';
      } else if (isSkillCast) {
        const p = skillElapsed / 580;
        if (p < 0.42) {
          // Vivid crimson charge glow
          const intensity = 0.9 + 0.6 * (p / 0.42);
          applyEmissiveOverride(body, 'skill_cast', intensity, 0xf43f5e);
        } else {
          // Blazing gold slam flash
          const fade = 1 - ((p - 0.42) / 0.58) * 0.65;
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

    root.position.set(offsetX, 0, -2.2 + offsetZ);
    body.position.y = offsetY;
    body.rotation.set(bodyRotX, bodyRotY, bodyRotZ);
    body.scale.set(scaleX, scaleY, scaleZ);

    // Boss aura rings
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
      {/* Major Boss: Single Rotating Aura Ring */}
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

      {/* Mega Boss: Dual Counter-Rotating Aura Rings */}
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

      <group ref={bodyRef}>
        {isBossEnemyId(enemyId) ? (
          <BossEnemySilhouette enemyId={enemyId} />
        ) : (
          <NormalEnemySilhouette enemyId={enemyId} />
        )}
      </group>
    </group>
  );
}
