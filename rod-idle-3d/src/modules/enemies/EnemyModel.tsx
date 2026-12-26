import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CombatPhase, EnemyModelId, EnemyTier, EnemyTraitId } from '../../shared/types';
import { getCombatDelta, getCombatNow } from '../../shared/devInspectClock';
import { BossTraitParts } from './BossTraitParts';
import { createBossFlash, stepBossFlash } from './bossFlash';
import { ENEMY_TEMPLATES } from './enemyData';
import { computeEnemyBodyMotion, createEnemyBodyMotion, type EnemyBodyMotion } from './enemyChoreography';
import { ENEMY_RIG_PROFILES, animateEnemyRig, captureEnemyRig, type CapturedRig } from './enemyRig';
import { ForestEnemyMeshes } from './ForestEnemyMeshes';
import { ForestNewcomerMeshes, isForestNewcomer } from './ForestNewcomerMeshes';
import { DesertEnemyMeshes } from './DesertEnemyMeshes';
import { IcefieldEnemyMeshes } from './IcefieldEnemyMeshes';

export interface EnemyModelProps {
  enemyId: EnemyModelId;
  tier: EnemyTier;
  /** Extra parts on Boss bodies, a coloured ring under elites */
  trait?: EnemyTraitId | null;
  isElite?: boolean;
  /** The latest hit was a skill or a crit */
  isStrongHit?: boolean;
  lastHitAt: number;
  lastAttackAt: number;
  lastSkillAt?: number;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
  isTelegraphing?: boolean;
  enemyNextIsSkill?: boolean;
  telegraphRatio?: number;
  lastHitComboDir?: 1 | -1;
  originX?: number;
  originZ?: number;
  isDead?: boolean;
  isPrimaryTarget?: boolean;
}

type EmissiveMode = 'none' | 'hit' | 'telegraph' | 'skill_telegraph' | 'skill_cast';

const MODE_HEX: Record<Exclude<EmissiveMode, 'none'>, number> = {
  hit: 0xfff3c4,
  telegraph: 0xf59e0b,
  skill_telegraph: 0xec4899,
  skill_cast: 0xf43f5e,
};

const ELITE_SCALE = 1.2;
/** Same hues as the trait parts on Boss bodies, light enough to read on every ground */
const ELITE_RING_COLOR: Record<EnemyTraitId, string> = {
  armor: '#e7d3ae',
  flurry: '#ef4444',
  crush: '#fb923c',
  regen: '#4ade80',
};

function EnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
  if (isForestNewcomer(enemyId)) return <ForestNewcomerMeshes enemyId={enemyId} />;
  const biome = ENEMY_TEMPLATES[enemyId].biome;
  if (biome === 'forest') return <ForestEnemyMeshes enemyId={enemyId} />;
  if (biome === 'desert') return <DesertEnemyMeshes enemyId={enemyId} />;
  return <IcefieldEnemyMeshes enemyId={enemyId} />;
}

/** Eyes, core and gems. The body, wings and horns of the late Bosses glow faintly and must keep their colour */
const BOSS_ACCENT_THRESHOLD = 1;
/** A cream glow of 0.1 still greyed out dark bodies, so the glint brightens each material's own colour */
const BOSS_FLASH_TINT = 2.5;

function rememberEmissive(mat: THREE.MeshStandardMaterial) {
  if (mat.userData.origEmissiveHex !== undefined) return;
  mat.userData.origEmissiveHex = mat.emissive.getHex();
  mat.userData.origEmissiveIntensity = mat.emissiveIntensity;
}

/** Adds the glint on top of each material's own glow; eyes and cores are left alone */
function applyBossFlash(group: THREE.Group, strength: number) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isTraitPart) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || !mat.isMeshStandardMaterial) return;
    rememberEmissive(mat);
    const origInt = mat.userData.origEmissiveIntensity as number;
    mat.emissive.setHex(mat.userData.origEmissiveHex as number);
    mat.emissiveIntensity = origInt;
    if (origInt > BOSS_ACCENT_THRESHOLD && mat.userData.origEmissiveHex !== 0) return;
    mat.emissive.multiplyScalar(origInt);
    mat.emissive.r += mat.color.r * strength * BOSS_FLASH_TINT;
    mat.emissive.g += mat.color.g * strength * BOSS_FLASH_TINT;
    mat.emissive.b += mat.color.b * strength * BOSS_FLASH_TINT;
    mat.emissiveIntensity = 1;
  });
}

function applyEmissiveOverride(
  group: THREE.Group,
  mode: EmissiveMode,
  bodyIntensity = 0.28,
  hexOverride?: number,
  accentIntensity?: number,
  accentThreshold = 0.2,
) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isTraitPart) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || !mat.isMeshStandardMaterial) return;

    rememberEmissive(mat);

    const origHex = mat.userData.origEmissiveHex as number;
    const origInt = mat.userData.origEmissiveIntensity as number;

    if (mode === 'none') {
      mat.emissive.setHex(origHex);
      mat.emissiveIntensity = origInt;
    } else if (accentIntensity !== undefined && origHex !== 0x000000 && origInt > accentThreshold) {
      // Preserve natural eye/core/rune glow and pulse cleanly without washing out opaque body albedo
      mat.emissive.setHex(hexOverride ?? MODE_HEX[mode]);
      mat.emissiveIntensity = Math.max(origInt, accentIntensity);
    } else if (bodyIntensity <= 0) {
      mat.emissive.setHex(origHex);
      mat.emissiveIntensity = origInt;
    } else {
      mat.emissive.setHex(hexOverride ?? MODE_HEX[mode]);
      mat.emissiveIntensity = bodyIntensity;
    }
  });
}

export function EnemyModel({
  enemyId,
  tier,
  trait = null,
  isElite = false,
  isStrongHit = false,
  lastHitAt,
  lastAttackAt,
  lastSkillAt = 0,
  combatPhase = 'fighting',
  phaseProgress = 0,
  isTelegraphing = false,
  enemyNextIsSkill = false,
  telegraphRatio = 0,
  lastHitComboDir = 1,
  originX = 0,
  originZ = -2.2,
  isDead = false,
  isPrimaryTarget = false,
}: EnemyModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const skillTelegraphRingRef = useRef<THREE.Mesh>(null);
  const skillTelegraphInnerRef = useRef<THREE.Mesh>(null);
  const skillTelegraphMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const skillTelegraphInnerMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const rigRef = useRef<CapturedRig>({});
  const bodyMotionRef = useRef<EnemyBodyMotion>(createEnemyBodyMotion());
  const emissiveModeRef = useRef<EmissiveMode>('none');
  const bossFlashRef = useRef(createBossFlash());
  const wasRespawningRef = useRef(false);
  const spawnAtRef = useRef(0);
  const animTimeRef = useRef(0);
  const orbitAngleRef = useRef(0);

  // Freshly capture articulated rig joints & reset emissive cache whenever enemyId remounts
  useLayoutEffect(() => {
    emissiveModeRef.current = 'none';
    rigRef.current = bodyRef.current ? captureEnemyRig(bodyRef.current) : {};
  }, [enemyId]);

  useFrame((_, delta) => {
    const now = getCombatNow();
    const dt = Math.min(getCombatDelta(delta), 0.05);
    animTimeRef.current += dt;
    const t = animTimeRef.current;

    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    const profile = ENEMY_RIG_PROFILES[enemyId];
    const hideRings = () => {
      if (skillTelegraphRingRef.current) skillTelegraphRingRef.current.visible = false;
      if (skillTelegraphInnerRef.current) skillTelegraphInnerRef.current.visible = false;
    };

    if (combatPhase === 'respawning' || isDead) {
      if (combatPhase === 'respawning') wasRespawningRef.current = true;
      root.visible = false;
      hideRings();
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
    if (isTransition && clampedProgress < flashPoint) {
      root.visible = false;
      hideRings();
      if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
      return;
    }

    root.visible = true;
    const motion = bodyMotionRef.current;
    const clampedTele = Math.max(0, Math.min(1, telegraphRatio));

    let isMoving = false;
    let isSkillCast = false;
    let skillProgress = 0;
    let isMeleeAttack = false;
    let meleeProgress = 0;
    let isHit = false;
    let hitStrength = 0;
    let showSkillRing = false;

    if (isTransition) {
      isMoving = true;
      const arrive = (clampedProgress - flashPoint) / (1 - flashPoint);
      const easeOut = 1 - (1 - arrive) * (1 - arrive);
      motion.offsetX = 0;
      motion.offsetY = profile.archetype === 'floating' ? Math.sin(t * profile.bobSpeed) * profile.bobAmp : 0;
      motion.offsetZ = -3.2 * (1 - easeOut);
      motion.bodyRotX = 0; motion.bodyRotY = 0; motion.bodyRotZ = 0;
      motion.scaleX = 1; motion.scaleY = 1; motion.scaleZ = 1;

      if (tier === 'major_boss' || tier === 'mega_boss') {
        const dropT = Math.min(1, arrive / 0.78);
        motion.offsetY = motion.offsetY * arrive + 3.2 * (1 - dropT * dropT);
        if (arrive > 0.78) {
          const impact = Math.sin(((arrive - 0.78) / 0.22) * Math.PI);
          motion.scaleX = 1 + impact * 0.16; motion.scaleY = 1 - impact * 0.18; motion.scaleZ = 1 + impact * 0.16;
        }
      } else {
        motion.offsetY += Math.abs(Math.sin(t * 13)) * 0.2 * (1 - easeOut);
        motion.bodyRotX = 0.16 * (1 - easeOut);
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
      const hitElapsed = now - lastHitAt;
      isHit = lastHitAt > 0 && hitElapsed >= 0 && hitElapsed < 130;

      if (isSkillCast) skillProgress = skillElapsed / 580;
      if (isMeleeAttack) meleeProgress = atkElapsed / 440;
      if (isHit) hitStrength = 1 - hitElapsed / 130;

      const activeTelegraph = isTelegraphing && combatPhase === 'fighting' && !isSkillCast && !isMeleeAttack;
      showSkillRing = activeTelegraph && enemyNextIsSkill;

      computeEnemyBodyMotion(
        profile,
        tier,
        {
          t,
          isTelegraphing: activeTelegraph,
          enemyNextIsSkill,
          telegraphRatio: clampedTele,
          isMelee: isMeleeAttack,
          meleeElapsed: atkElapsed,
          isSkill: isSkillCast,
          skillElapsed,
          isHit,
          hitStrength,
          hitComboDir: lastHitComboDir,
        },
        motion,
      );

      // Brisk spawn arrival leap-in after respawning pause (320ms)
      const spawnElapsed = now - spawnAtRef.current;
      if (spawnAtRef.current > 0 && spawnElapsed >= 0 && spawnElapsed < 320) {
        isMoving = true;
        const sp = spawnElapsed / 320;
        const easeOut = 1 - (1 - sp) * (1 - sp);
        motion.offsetZ -= 1.85 * (1 - easeOut);
        motion.offsetY += Math.sin(sp * Math.PI) * 0.42;
        motion.bodyRotX += 0.2 * (1 - easeOut);
        const popScale = 0.35 + 0.65 * easeOut;
        motion.scaleX *= popScale; motion.scaleY *= popScale; motion.scaleZ *= popScale;
        if (sp > 0.72) {
          const land = Math.sin(((sp - 0.72) / 0.28) * Math.PI);
          motion.scaleX *= 1 + land * 0.14; motion.scaleY *= 1 - land * 0.16; motion.scaleZ *= 1 + land * 0.14;
        }
      }

      // Strict Emissive Ceilings (NO silhouette washout; preserve eyes/armor/bark/biome colors!)
      const isBoss = tier !== 'normal';
      const accentThreshold = isBoss ? BOSS_ACCENT_THRESHOLD : undefined;
      const flashInt = isBoss
        ? stepBossFlash(bossFlashRef.current, lastHitAt, isStrongHit, now)
        : isHit
          ? 0.3 * (0.35 + 0.65 * hitStrength)
          : 0;
      if (flashInt > 0) {
        if (isBoss) applyBossFlash(body, flashInt);
        else applyEmissiveOverride(body, 'hit', flashInt, 0xfff3c4);
        emissiveModeRef.current = 'hit';
      } else if (isSkillCast) {
        // Restore natural body albedo cleanly on cast release (zero orange/pink statue washout)
        if (emissiveModeRef.current !== 'none') {
          applyEmissiveOverride(body, 'none');
          emissiveModeRef.current = 'none';
        }
      } else if (activeTelegraph) {
        if (enemyNextIsSkill) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 26);
          const accentInt = Math.min(0.75, 0.45 + 0.22 * clampedTele + pulse * 0.08);
          applyEmissiveOverride(body, 'skill_telegraph', 0, 0xec4899, accentInt, accentThreshold);
          emissiveModeRef.current = 'skill_telegraph';
        } else {
          const pulse = 0.5 + 0.5 * Math.sin(t * 18);
          const accentInt = Math.min(0.65, 0.38 + 0.2 * clampedTele + pulse * 0.07);
          applyEmissiveOverride(body, 'telegraph', 0, 0xf59e0b, accentInt, accentThreshold);
          emissiveModeRef.current = 'telegraph';
        }
      } else if (emissiveModeRef.current !== 'none') {
        applyEmissiveOverride(body, 'none');
        emissiveModeRef.current = 'none';
      }
    }

    const orbitRate =
      isTelegraphing && combatPhase === 'fighting'
        ? enemyNextIsSkill ? 11.5 : 7.2
        : isSkillCast ? 10.0 : isMeleeAttack ? 7.5 : 1.8;
    orbitAngleRef.current += dt * orbitRate;

    animateEnemyRig(rigRef.current, profile, {
      t,
      orbitAngle: orbitAngleRef.current,
      isMoving,
      isTelegraphing: isTelegraphing && combatPhase === 'fighting',
      enemyNextIsSkill,
      telegraphRatio: clampedTele,
      isMelee: isMeleeAttack,
      meleeProgress,
      isSkill: isSkillCast,
      skillProgress,
      isHit,
      hitStrength,
      hitComboDir: lastHitComboDir,
    });

    root.position.set(originX + motion.offsetX, 0, originZ + motion.offsetZ);
    body.position.y = motion.offsetY;
    body.rotation.set(motion.bodyRotX, motion.bodyRotY, motion.bodyRotZ);
    body.scale.set(motion.scaleX, motion.scaleY, motion.scaleZ);

    // Skill-only contracting floor danger ring (y = 0.08, max opacity <= 0.65, depthWrite = false)
    const tierBase = tier === 'mega_boss' ? 2.45 : tier === 'major_boss' ? 1.9 : 1.28;
    if (skillTelegraphRingRef.current && skillTelegraphMatRef.current) {
      skillTelegraphRingRef.current.visible = showSkillRing;
      if (showSkillRing) {
        const contract = tierBase * (1.28 - 0.54 * clampedTele);
        skillTelegraphRingRef.current.scale.set(contract, contract, 1);
        skillTelegraphRingRef.current.rotation.z += dt * 2.6;
        skillTelegraphMatRef.current.opacity = Math.min(0.65, 0.34 + 0.24 * clampedTele + (0.5 + 0.5 * Math.sin(t * 24)) * 0.07);
      }
    }
    if (skillTelegraphInnerRef.current && skillTelegraphInnerMatRef.current) {
      skillTelegraphInnerRef.current.visible = showSkillRing;
      if (showSkillRing) {
        const innerScale = tierBase * (0.72 + 0.14 * Math.sin(t * 20));
        skillTelegraphInnerRef.current.scale.set(innerScale, innerScale, 1);
        skillTelegraphInnerRef.current.rotation.z -= dt * 3.4;
        skillTelegraphInnerMatRef.current.opacity = Math.min(0.55, 0.26 + 0.24 * clampedTele);
      }
    }

    if (outerRingRef.current) outerRingRef.current.rotation.z += dt * (tier === 'mega_boss' ? 1.2 : 0.9);
    if (innerRingRef.current) innerRingRef.current.rotation.z -= dt * 1.9;
  });

  const isMajor = tier === 'major_boss';
  const isMega = tier === 'mega_boss';

  return (
    <group ref={rootRef} position={[originX, 0, originZ]} scale={isElite ? ELITE_SCALE : 1}>
      {isElite && trait && (
        <mesh ref={outerRingRef} position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.92, 1.16, 6]} />
          <meshStandardMaterial color="#000000" emissive={ELITE_RING_COLOR[trait]} emissiveIntensity={1.1} transparent opacity={0.9} depthWrite={false} side={2} />
        </mesh>
      )}
      {isPrimaryTarget && tier === 'normal' && (
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.88, 20]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.95} flatShading transparent opacity={0.62} depthWrite={false} side={2} />
        </mesh>
      )}
      {isPrimaryTarget && tier === 'normal' && (
        // The part behind the hero shines through, so the target stays readable on phones
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.88, 20]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.5} depthWrite={false} depthFunc={THREE.GreaterDepth} side={2} />
        </mesh>
      )}
      {isMajor && (
        <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.18, 1.46, 20]} />
          <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.1} flatShading transparent opacity={0.85} side={2} />
        </mesh>
      )}
      {isMega && (
        <>
          <mesh ref={outerRingRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.65, 1.98, 24]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.25} flatShading transparent opacity={0.9} side={2} />
          </mesh>
          <mesh ref={innerRingRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.42, 16]} />
            <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={1.2} flatShading transparent opacity={0.85} side={2} />
          </mesh>
        </>
      )}

      {/* Skill-only contracting magenta-gold danger ring (y = 0.08, clears Boss aura rings) */}
      <mesh ref={skillTelegraphRingRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.84, 1.0, 20]} />
        <meshStandardMaterial ref={skillTelegraphMatRef} color="#f472b6" emissive="#ec4899" emissiveIntensity={1.5} flatShading transparent opacity={0.6} depthWrite={false} side={2} />
      </mesh>
      <mesh ref={skillTelegraphInnerRef} position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.88, 0.96, 12]} />
        <meshStandardMaterial ref={skillTelegraphInnerMatRef} color="#fde047" emissive="#f59e0b" emissiveIntensity={1.35} flatShading transparent opacity={0.5} depthWrite={false} side={2} />
      </mesh>

      {/* CRITICAL: key={enemyId} forces a clean Three.js remount so materials & transforms NEVER leak across swaps */}
      <group ref={bodyRef}>
        <EnemySilhouette key={enemyId} enemyId={enemyId} />
        {trait && tier !== 'normal' && <BossTraitParts enemyId={enemyId} trait={trait} />}
      </group>
    </group>
  );
}
