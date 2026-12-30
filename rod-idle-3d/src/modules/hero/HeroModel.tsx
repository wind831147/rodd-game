import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { GroundMarks } from '../../shared/GroundMarks';
import type { CombatPhase, HeroDebuffRuntime, Rarity, SkillId } from '../../shared/types';
import { getCombatDelta, getCombatNow } from '../../shared/devInspectClock';
import {
  createHeroPoseInput,
  createHeroPoseState,
  evaluateHeroCombatPose,
} from './heroCombatPose';

export interface HeroModelProps {
  weaponRarity: Rarity;
  lastAttackAt: number;
  lastSkillAt: number;
  lastSkillId: SkillId | null;
  lastHeroHitAt: number;
  warCryActive: boolean;
  heroDebuffs?: HeroDebuffRuntime[];
  combatPhase?: CombatPhase;
  phaseProgress?: number;
  heroWindupRatio?: number;
  heroComboStep?: 0 | 1;
  /** Where the floor rings go when the model itself is drawn as a sprite */
  groundHost?: THREE.Object3D;
}

interface BladeStyle {
  color: string;
  emissive: string;
  emissiveHex: number;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
}

const WEAPON_RARITY_STYLE: Record<Rarity, BladeStyle> = {
  common: { color: '#cbd5e1', emissive: '#334155', emissiveHex: 0x334155, emissiveIntensity: 0.12, metalness: 0.55, roughness: 0.4 },
  rare: { color: '#60a5fa', emissive: '#2563eb', emissiveHex: 0x2563eb, emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.3 },
  epic: { color: '#c084fc', emissive: '#7c3aed', emissiveHex: 0x7c3aed, emissiveIntensity: 0.78, metalness: 0.7, roughness: 0.25 },
  legendary: { color: '#fde047', emissive: '#f59e0b', emissiveHex: 0xf59e0b, emissiveIntensity: 1.05, metalness: 0.8, roughness: 0.2 },
};

export function HeroModel({
  weaponRarity,
  lastAttackAt,
  lastSkillAt,
  lastSkillId,
  lastHeroHitAt,
  warCryActive,
  heroDebuffs = [],
  combatPhase = 'fighting',
  phaseProgress = 0,
  heroWindupRatio = 0,
  heroComboStep = 0,
  groundHost,
}: HeroModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const debuffRingRef = useRef<THREE.Mesh>(null);
  const debuffRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const chestMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bladeTipMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const collapseProgressRef = useRef(0);
  const animTimeRef = useRef(0);
  const poseRef = useRef(createHeroPoseState());
  const poseInputRef = useRef(createHeroPoseInput());

  const bladeStyle = WEAPON_RARITY_STYLE[weaponRarity];

  useFrame((_, delta) => {
    const dt = getCombatDelta(delta);
    animTimeRef.current += dt;
    const t = animTimeRef.current;
    const now = getCombatNow();

    const root = rootRef.current;
    const body = bodyRef.current;
    const cape = capeRef.current;
    const rightArm = rightArmRef.current;
    if (!root || !body || !cape || !rightArm) return;

    const isDefeated = combatPhase === 'defeated';
    collapseProgressRef.current = isDefeated ? Math.min(1, collapseProgressRef.current + dt * 5.2) : 0;

    const inp = poseInputRef.current;
    inp.now = now;
    inp.t = t;
    inp.combatPhase = combatPhase;
    inp.phaseProgress = phaseProgress;
    inp.collapseProgress = collapseProgressRef.current;
    inp.lastAttackAt = lastAttackAt;
    inp.lastSkillAt = lastSkillAt;
    inp.lastSkillId = lastSkillId;
    inp.lastHeroHitAt = lastHeroHitAt;
    inp.warCryActive = warCryActive;
    inp.heroWindupRatio = heroWindupRatio;
    inp.heroComboStep = heroComboStep;

    const pose = poseRef.current;
    evaluateHeroCombatPose(inp, pose);

    root.position.set(0, 0, 2.2 + pose.offsetZ);
    root.rotation.y = pose.spinY;
    root.scale.setScalar(pose.rootScale);
    body.position.y = pose.offsetY;
    body.rotation.set(pose.bodyRotX, pose.bodyRotY, pose.bodyRotZ);
    cape.rotation.x = pose.capeRotX;
    rightArm.rotation.set(pose.rightArmRotX, pose.rightArmRotY, pose.rightArmRotZ);

    if (headRef.current) headRef.current.rotation.set(pose.headRotX, pose.headRotY, 0);
    if (leftArmRef.current) leftArmRef.current.rotation.set(pose.leftArmRotX, pose.leftArmRotY, pose.leftArmRotZ);
    if (leftLegRef.current) leftLegRef.current.rotation.x = pose.leftLegRotX;
    if (rightLegRef.current) rightLegRef.current.rotation.x = pose.rightLegRotX;

    if (chestMatRef.current) {
      chestMatRef.current.emissive.setHex(pose.chestEmissiveHex);
      chestMatRef.current.emissiveIntensity = pose.chestEmissiveIntensity;
    }

    const bladeMat = bladeMatRef.current;
    const bladeTipMat = bladeTipMatRef.current;
    if (bladeMat && bladeTipMat) {
      if (pose.bladeGlowBoost > 0.001 && pose.bladeGlowHex !== 0) {
        bladeMat.emissive.setHex(pose.bladeGlowHex);
        bladeTipMat.emissive.setHex(pose.bladeGlowHex);
        const glow = bladeStyle.emissiveIntensity + pose.bladeGlowBoost;
        bladeMat.emissiveIntensity = glow;
        bladeTipMat.emissiveIntensity = glow * 1.12;
      } else {
        bladeMat.emissive.setHex(bladeStyle.emissiveHex);
        bladeTipMat.emissive.setHex(bladeStyle.emissiveHex);
        bladeMat.emissiveIntensity = bladeStyle.emissiveIntensity;
        bladeTipMat.emissiveIntensity = bladeStyle.emissiveIntensity;
      }
    }

    const aura = auraRef.current;
    if (aura) {
      aura.visible = warCryActive && !isDefeated;
      if (warCryActive && !isDefeated) {
        aura.rotation.z += dt * 2.4;
        const pulse = 1 + Math.sin(t * 6) * 0.08;
        aura.scale.set(pulse, pulse, 1);
      }
    }

    const debuffRing = debuffRingRef.current;
    const debuffMat = debuffRingMatRef.current;
    if (debuffRing && debuffMat) {
      const hasDebuff = heroDebuffs.length > 0 && !isDefeated;
      debuffRing.visible = hasDebuff;
      if (hasDebuff) {
        const hasSilence = heroDebuffs.some((d) => d.id === 'silence');
        const hasArmorBreak = heroDebuffs.some((d) => d.id === 'armor_break');
        const isPoisoned = heroDebuffs.some((d) => d.id === 'poison');
        const hex = hasSilence ? 0xf472b6 : hasArmorBreak ? 0xfb7185 : isPoisoned ? 0x4ade80 : 0xa855f7;
        debuffMat.color.setHex(hex);
        debuffMat.emissive.setHex(hex);
        debuffMat.opacity = 0.55 + 0.2 * Math.sin(t * 7.5);
        debuffRing.rotation.z -= dt * 2.1;
        const pulse = 1 + Math.sin(t * 5.2) * 0.07;
        debuffRing.scale.set(pulse, pulse, 1);
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, 2.2]}>
      <GroundMarks host={groundHost}>
        {/* War Cry Golden Aura Ring at feet */}
        <mesh ref={auraRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={warCryActive}>
          <ringGeometry args={[0.72, 1.02, 16]} />
          <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={1.1} flatShading transparent opacity={0.85} side={2} />
        </mesh>
        {/* Active Boss Debuff Aura Ring at feet */}
        <mesh ref={debuffRingRef} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.88, 1.12, 18]} />
          <meshStandardMaterial ref={debuffRingMatRef} color="#a855f7" emissive="#a855f7" emissiveIntensity={1.2} flatShading transparent opacity={0.7} depthWrite={false} side={2} />
        </mesh>
      </GroundMarks>

      <group ref={bodyRef} name="actor-body">
        {/* Left Leg + Boot (pivoted at hip y = 0.52, boot bottom at y = 0) */}
        <group ref={leftLegRef} position={[-0.18, 0.52, 0]}>
          <mesh position={[0, -0.17, 0]} castShadow>
            <boxGeometry args={[0.18, 0.36, 0.2]} />
            <meshStandardMaterial color="#475569" metalness={0.45} roughness={0.45} flatShading />
          </mesh>
          <mesh position={[0, -0.43, -0.02]} castShadow>
            <boxGeometry args={[0.2, 0.18, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} flatShading />
          </mesh>
        </group>

        {/* Right Leg + Boot (pivoted at hip y = 0.52, boot bottom at y = 0) */}
        <group ref={rightLegRef} position={[0.18, 0.52, 0]}>
          <mesh position={[0, -0.17, 0]} castShadow>
            <boxGeometry args={[0.18, 0.36, 0.2]} />
            <meshStandardMaterial color="#475569" metalness={0.45} roughness={0.45} flatShading />
          </mesh>
          <mesh position={[0, -0.43, -0.02]} castShadow>
            <boxGeometry args={[0.2, 0.18, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} flatShading />
          </mesh>
        </group>

        {/* Chestplate & Gold Belt */}
        <mesh position={[0, 0.82, 0]} castShadow>
          <boxGeometry args={[0.56, 0.58, 0.34]} />
          <meshStandardMaterial ref={chestMatRef} color="#1e3a8a" metalness={0.55} roughness={0.35} flatShading />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <boxGeometry args={[0.58, 0.1, 0.36]} />
          <meshStandardMaterial color="#eab308" metalness={0.7} roughness={0.3} flatShading />
        </mesh>

        {/* Pauldrons */}
        <mesh position={[-0.38, 1.04, 0]} rotation={[0, 0, 0.25]} castShadow>
          <dodecahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.3} flatShading />
        </mesh>
        <mesh position={[0.38, 1.04, 0]} rotation={[0, 0, -0.25]} castShadow>
          <dodecahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.3} flatShading />
        </mesh>

        {/* Articulated Head / Helmet / Visor / Crest (neck pivot y = 1.14, exact rest world coords) */}
        <group ref={headRef} position={[0, 1.14, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.36, 0.38, 0.36]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} flatShading />
          </mesh>
          <mesh position={[0, 0.18, -0.17]}>
            <boxGeometry args={[0.28, 0.1, 0.05]} />
            <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.45} flatShading />
          </mesh>
          <mesh position={[0, 0.43, 0.02]} castShadow>
            <coneGeometry args={[0.08, 0.18, 4]} />
            <meshStandardMaterial color="#dc2626" roughness={0.6} flatShading />
          </mesh>
        </group>

        {/* Flowing Crimson Cape (pivoted at upper back) */}
        <group ref={capeRef} position={[0, 1.06, 0.18]}>
          <mesh position={[0, -0.44, 0.06]} castShadow>
            <boxGeometry args={[0.52, 0.88, 0.05]} />
            <meshStandardMaterial color="#dc2626" roughness={0.7} flatShading />
          </mesh>
        </group>

        {/* Articulated Left Arm (overlaps left pauldron; zero detached joint) */}
        <group ref={leftArmRef} position={[-0.38, 0.96, -0.04]}>
          <mesh position={[0, -0.18, -0.02]} castShadow>
            <boxGeometry args={[0.16, 0.42, 0.16]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} flatShading />
          </mesh>
        </group>

        {/* Right Arm + 1.75-unit Faceted Greatsword */}
        <group ref={rightArmRef} position={[0.38, 0.96, -0.04]}>
          <mesh position={[0, -0.18, -0.08]} castShadow>
            <boxGeometry args={[0.16, 0.4, 0.16]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} flatShading />
          </mesh>
          <group position={[0, -0.32, -0.22]} rotation={[-Math.PI * 0.38, 0, 0]}>
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 0.32, 6]} />
              <meshStandardMaterial color="#451a03" roughness={0.8} flatShading />
            </mesh>
            <mesh position={[0, 0.04, 0]} castShadow>
              <boxGeometry args={[0.42, 0.08, 0.1]} />
              <meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.25} flatShading />
            </mesh>
            <mesh position={[0, 0.66, 0]} castShadow>
              <boxGeometry args={[0.19, 1.18, 0.06]} />
              <meshStandardMaterial
                ref={bladeMatRef} color={bladeStyle.color} emissive={bladeStyle.emissive}
                emissiveIntensity={bladeStyle.emissiveIntensity} metalness={bladeStyle.metalness}
                roughness={bladeStyle.roughness} flatShading
              />
            </mesh>
            <mesh position={[0, 1.4, 0]} castShadow>
              <coneGeometry args={[0.12, 0.3, 4]} />
              <meshStandardMaterial
                ref={bladeTipMatRef} color={bladeStyle.color} emissive={bladeStyle.emissive}
                emissiveIntensity={bladeStyle.emissiveIntensity} metalness={bladeStyle.metalness}
                roughness={bladeStyle.roughness} flatShading
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
