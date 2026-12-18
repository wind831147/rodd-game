import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { CombatPhase, Rarity, SkillId } from '../../shared/types';

export interface HeroModelProps {
  weaponRarity: Rarity;
  lastAttackAt: number;
  lastSkillAt: number;
  lastSkillId: SkillId | null;
  lastHeroHitAt: number;
  warCryActive: boolean;
  combatPhase?: CombatPhase;
  phaseProgress?: number;
}

interface BladeStyle {
  color: string;
  emissive: string;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
}

const WEAPON_RARITY_STYLE: Record<Rarity, BladeStyle> = {
  common: { color: '#cbd5e1', emissive: '#334155', emissiveIntensity: 0.12, metalness: 0.55, roughness: 0.4 },
  rare: { color: '#60a5fa', emissive: '#2563eb', emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.3 },
  epic: { color: '#c084fc', emissive: '#7c3aed', emissiveIntensity: 0.78, metalness: 0.7, roughness: 0.25 },
  legendary: { color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.05, metalness: 0.8, roughness: 0.2 },
};

export function HeroModel({
  weaponRarity,
  lastAttackAt,
  lastSkillAt,
  lastSkillId,
  lastHeroHitAt,
  warCryActive,
  combatPhase = 'fighting',
  phaseProgress = 0,
}: HeroModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const chestMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const collapseProgressRef = useRef(0);

  const bladeStyle = WEAPON_RARITY_STYLE[weaponRarity];

  useFrame((state, delta) => {
    const now = performance.now();
    const t = state.clock.elapsedTime;

    const root = rootRef.current;
    const body = bodyRef.current;
    const cape = capeRef.current;
    const rightArm = rightArmRef.current;
    const leftLeg = leftLegRef.current;
    const rightLeg = rightLegRef.current;
    const aura = auraRef.current;
    const chestMat = chestMatRef.current;

    if (!root || !body || !cape || !rightArm) return;

    // Base idle transforms (sword blade angled forward-up toward -Z)
    let offsetZ = 0;
    let offsetY = Math.sin(t * 3.2) * 0.035;
    let rootScale = 1;
    let spinY = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let armRotX = 0.25 + Math.sin(t * 3.2) * 0.04;
    let armRotY = -0.15;
    let armRotZ = -0.18;
    let capeRotX = -0.22 - Math.sin(t * 2.8) * 0.07;
    let leftLegRotX = 0;
    let rightLegRotX = 0;

    const isDefeated = combatPhase === 'defeated';
    const isWalking = combatPhase === 'walking' || combatPhase === 'biome_transition';

    if (isDefeated) {
      collapseProgressRef.current = Math.min(1, collapseProgressRef.current + delta * 5.2);
    } else {
      collapseProgressRef.current = 0;
    }

    // Skill animations take priority over normal attack
    const skillElapsed = now - lastSkillAt;
    const isWarCry =
      lastSkillAt > 0 && lastSkillId === 'war_cry' && skillElapsed >= 0 && skillElapsed < 650;
    const isHeavyCleave =
      lastSkillAt > 0 && lastSkillId === 'heavy_cleave' && skillElapsed >= 0 && skillElapsed < 580;
    const isWhirlwind =
      lastSkillAt > 0 && lastSkillId === 'whirlwind' && skillElapsed >= 0 && skillElapsed < 1000;
    const atkElapsed = now - lastAttackAt;
    const isNormalAttack = lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 480;

    if (isDefeated) {
      // Collapse visibly onto the ground, dropping greatsword flat
      const cRaw = collapseProgressRef.current;
      const c = 1 - (1 - cRaw) * (1 - cRaw);
      offsetZ = 0.16 * c;
      offsetY = -0.48 * c;
      bodyRotX = 1.15 * c;
      bodyRotY = 0;
      armRotX = 0.25 + (0.9 - 0.25) * c;
      armRotY = -0.15 + (-1.48 - -0.15) * c;
      armRotZ = -0.18 + (0.45 - -0.18) * c;
      capeRotX = -0.22 * (1 - c) - 0.08 * c;
      leftLegRotX = -0.3 * c;
      rightLegRotX = 0.22 * c;
    } else if (isWalking) {
      // A -> Portal -> B physical run across the floating island
      const p = Math.max(0, Math.min(1, phaseProgress));
      const flashPoint = combatPhase === 'biome_transition' ? 0.48 : 0.62;
      const stride = Math.sin(t * 16);

      if (p < flashPoint) {
        // Run forward from z = 2.2 all the way into the portal at z = -3.4 (offsetZ: 0 -> -5.6)
        const runOut = p / flashPoint;
        offsetZ = -5.6 * runOut;
        if (runOut > 0.72) {
          const shrinkT = (runOut - 0.72) / 0.28;
          rootScale = 1 - shrinkT * shrinkT * 0.85; // 1.0 -> 0.15 cleanly at portal entry
        } else {
          rootScale = 1;
        }
        leftLegRotX = stride * 0.72;
        rightLegRotX = -stride * 0.72;
        bodyRotX = -0.26;
        offsetY = Math.abs(stride) * 0.13;
        capeRotX = -0.78 - stride * 0.15;
        armRotX = 0.42 + stride * 0.26;
        armRotY = -0.14;
        armRotZ = -0.22;
      } else {
        // Emerge at back entry point (z = 4.2 -> 2.2, offsetZ: +2.0 -> 0) and scale back to 1.0
        const runIn = (p - flashPoint) / (1 - flashPoint);
        const easeOut = 1 - (1 - runIn) * (1 - runIn);
        offsetZ = 2.0 * (1 - easeOut);
        if (runIn < 0.35) {
          const growT = runIn / 0.35;
          const growEase = 1 - (1 - growT) * (1 - growT);
          rootScale = 0.15 + growEase * 0.85;
        } else {
          rootScale = 1;
        }
        const strideAmp = runIn > 0.82 ? 1 - (runIn - 0.82) / 0.18 : 1;
        leftLegRotX = stride * 0.72 * strideAmp;
        rightLegRotX = -stride * 0.72 * strideAmp;
        bodyRotX = -0.26 * strideAmp;
        offsetY = Math.abs(stride) * 0.13 * strideAmp;
        capeRotX = -0.22 - (0.56 + stride * 0.15) * strideAmp;
        armRotX = 0.25 + (0.17 + stride * 0.26) * strideAmp;
        armRotY = -0.14;
        armRotZ = -0.2;
      }
    } else if (isWarCry) {
      // 650ms full War Cry roar animation: raise greatsword skyward, lean chest back, bellow with cape surging
      const p = skillElapsed / 650;
      if (p < 0.28) {
        const up = p / 0.28;
        const easeOut = 1 - (1 - up) * (1 - up);
        offsetY = easeOut * 0.14;
        bodyRotX = 0.28 * easeOut;
        armRotX = 0.25 + easeOut * 2.85;
        armRotY = -0.15 * (1 - easeOut);
        armRotZ = -0.18 + easeOut * 0.28;
        capeRotX = -0.22 - easeOut * 0.65;
        leftLegRotX = 0.18 * easeOut;
        rightLegRotX = -0.18 * easeOut;
      } else if (p < 0.76) {
        const roarWave = Math.sin(((p - 0.28) / 0.48) * Math.PI * 5);
        offsetY = 0.14 + roarWave * 0.03;
        bodyRotX = 0.28 + roarWave * 0.05;
        armRotX = 3.1 + roarWave * 0.08;
        armRotY = 0;
        armRotZ = 0.1;
        capeRotX = -0.88 - Math.abs(roarWave) * 0.14;
        leftLegRotX = 0.18;
        rightLegRotX = -0.18;
      } else {
        const rec = (p - 0.76) / 0.24;
        const inv = 1 - rec;
        offsetY = 0.14 * inv;
        bodyRotX = 0.28 * inv;
        armRotX = 0.25 + 2.85 * inv;
        armRotY = -0.15 * rec;
        armRotZ = -0.18 * rec + 0.1 * inv;
        capeRotX = -0.22 - 0.66 * inv;
        leftLegRotX = 0.18 * inv;
        rightLegRotX = -0.18 * inv;
      }
    } else if (isHeavyCleave) {
      // 580ms: leap y + 1.5 to z = -0.5 (offsetZ = -2.7) and violently slam greatsword straight down
      const p = skillElapsed / 580;
      if (p < 0.44) {
        const up = p / 0.44;
        const easeOut = 1 - (1 - up) * (1 - up);
        offsetY = Math.sin(up * Math.PI * 0.5) * 1.5;
        offsetZ = -2.7 * easeOut;
        bodyRotX = 0.28 * up;
        armRotX = 0.25 + up * 2.95;
        armRotY = -0.15 * (1 - up);
        armRotZ = -0.18 * (1 - up);
        capeRotX = -0.78;
        leftLegRotX = 0.45 * up;
        rightLegRotX = -0.45 * up;
      } else if (p < 0.70) {
        const down = (p - 0.44) / 0.26;
        const slam = down * down;
        offsetY = (1 - slam) * 1.5;
        offsetZ = -2.7;
        bodyRotX = 0.28 - slam * 0.8;
        armRotX = 3.2 - slam * 3.65;
        armRotY = 0;
        armRotZ = 0;
        capeRotX = -0.95;
        leftLegRotX = 0.45 - slam * 0.25;
        rightLegRotX = -0.45 - slam * 0.15;
      } else {
        const ret = (p - 0.70) / 0.30;
        const inv = 1 - ret;
        offsetZ = -2.7 * inv;
        offsetY = Math.sin(ret * Math.PI) * 0.36;
        bodyRotX = -0.52 * inv;
        armRotX = -0.45 * inv + 0.25 * ret;
        armRotY = -0.15 * ret;
        armRotZ = -0.18 * ret;
        capeRotX = -0.22 - inv * 0.55;
        leftLegRotX = 0.2 * inv;
        rightLegRotX = -0.6 * inv;
      }
    } else if (isWhirlwind) {
      // 1000ms slow, deliberate whirlwind spin (540 deg = 3*PI) so player clearly feels the sweeping greatsword arc
      const p = skillElapsed / 1000;
      const spinEase = p < 0.12 ? (p / 0.12) * 0.08 : 0.08 + ((p - 0.12) / 0.88) * 0.92;
      spinY = spinEase * Math.PI * 3;
      if (p < 0.16) {
        const d = p / 0.16;
        offsetZ = -2.55 * (1 - (1 - d) * (1 - d));
      } else if (p < 0.82) {
        offsetZ = -2.55;
      } else {
        const r = (p - 0.82) / 0.18;
        offsetZ = -2.55 * (1 - r);
      }
      offsetY = 0.2 + Math.sin(p * Math.PI) * 0.1;
      bodyRotX = -0.16;
      armRotX = 0.12;
      armRotY = -1.42;
      armRotZ = 1.22;
      capeRotX = -0.95;
    } else if (isNormalAttack) {
      // 480ms: 0-90ms wind-up, 90-250ms dash forward 2.7 units (z = 2.2 -> -0.5) & 165-deg cleave, 250-480ms recoil hop back
      if (atkElapsed < 90) {
        const w = atkElapsed / 90;
        const we = 1 - (1 - w) * (1 - w);
        bodyRotX = we * 0.24;
        bodyRotY = -we * 0.45;
        offsetY = -we * 0.07;
        armRotX = 0.25 + we * 2.75;
        armRotY = -0.15 - we * 0.45;
        armRotZ = -0.18 - we * 0.22;
        capeRotX = -0.22 + we * 0.1;
        leftLegRotX = we * 0.28;
        rightLegRotX = -we * 0.28;
      } else if (atkElapsed < 250) {
        const c = (atkElapsed - 90) / 160;
        const dash = 1 - (1 - c) * (1 - c);
        offsetZ = -2.7 * dash;
        offsetY = Math.sin(c * Math.PI) * 0.16;
        bodyRotX = 0.24 - dash * 0.58;
        bodyRotY = -0.45 + dash * 1.15;
        // Huge 165-deg (~2.9 rad) diagonal cleave straight through enemy
        armRotX = 3.0 - dash * 2.9;
        armRotY = -0.6 + dash * 1.45;
        armRotZ = -0.4 + dash * 1.15;
        capeRotX = -0.22 - dash * 0.68;
        leftLegRotX = 0.28 + dash * 0.32;
        rightLegRotX = -0.28 - dash * 0.32;
      } else {
        const r = (atkElapsed - 250) / 230;
        const inv = 1 - r;
        offsetZ = -2.7 * inv * inv;
        offsetY = Math.sin(r * Math.PI) * 0.34;
        bodyRotX = -0.34 * inv;
        bodyRotY = 0.7 * inv;
        armRotX = 0.1 * inv + 0.25 * r;
        armRotY = 0.85 * inv + -0.15 * r;
        armRotZ = 0.75 * inv + -0.18 * r;
        capeRotX = -0.22 - inv * 0.55;
        leftLegRotX = 0.6 * inv;
        rightLegRotX = -0.6 * inv;
      }
    }

    // Hero hit recoil & chestplate emissive (defeated dark crimson pulse takes priority)
    const hitElapsed = now - lastHeroHitAt;
    const isHit = lastHeroHitAt > 0 && hitElapsed >= 0 && hitElapsed < 200;
    if (isDefeated) {
      if (chestMat) {
        const pulse = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(t * 5));
        chestMat.emissive.setHex(0x991b1b);
        chestMat.emissiveIntensity = pulse;
      }
    } else if (isHit) {
      const hp = 1 - hitElapsed / 200;
      offsetZ += hp * 0.3;
      bodyRotX += hp * 0.2;
      if (chestMat) {
        chestMat.emissive.setHex(0xef4444);
        chestMat.emissiveIntensity = hp * 1.15;
      }
    } else if (chestMat) {
      chestMat.emissive.setHex(0x000000);
      chestMat.emissiveIntensity = 0;
    }

    root.position.set(0, 0, 2.2 + offsetZ);
    root.rotation.y = spinY;
    root.scale.setScalar(rootScale);
    body.position.y = offsetY;
    body.rotation.set(bodyRotX, bodyRotY, 0);
    cape.rotation.x = capeRotX;
    rightArm.rotation.set(armRotX, armRotY, armRotZ);
    if (leftLeg) leftLeg.rotation.x = leftLegRotX;
    if (rightLeg) rightLeg.rotation.x = rightLegRotX;

    if (aura) {
      aura.visible = warCryActive && !isDefeated;
      if (warCryActive && !isDefeated) {
        aura.rotation.z += delta * 2.4;
        const pulse = 1 + Math.sin(t * 6) * 0.08;
        aura.scale.set(pulse, pulse, 1);
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, 0, 2.2]}>
      {/* War Cry Golden Aura Ring at feet */}
      <mesh ref={auraRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={warCryActive}>
        <ringGeometry args={[0.72, 1.02, 16]} />
        <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={1.1} flatShading transparent opacity={0.85} side={2} />
      </mesh>

      <group ref={bodyRef}>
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

        {/* Chestplate */}
        <mesh position={[0, 0.82, 0]} castShadow>
          <boxGeometry args={[0.56, 0.58, 0.34]} />
          <meshStandardMaterial ref={chestMatRef} color="#1e3a8a" metalness={0.55} roughness={0.35} flatShading />
        </mesh>

        {/* Gold Belt / Waist Trim */}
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

        {/* Helmet / Head (top ~1.58, crest reaches ~1.66) */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <boxGeometry args={[0.36, 0.38, 0.36]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} flatShading />
        </mesh>
        {/* Helmet Visor facing -Z */}
        <mesh position={[0, 1.32, -0.17]}>
          <boxGeometry args={[0.28, 0.1, 0.05]} />
          <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.45} flatShading />
        </mesh>
        {/* Helmet Crest */}
        <mesh position={[0, 1.57, 0.02]} castShadow>
          <coneGeometry args={[0.08, 0.18, 4]} />
          <meshStandardMaterial color="#dc2626" roughness={0.6} flatShading />
        </mesh>

        {/* Flowing Crimson Cape (pivoted at upper back) */}
        <group ref={capeRef} position={[0, 1.06, 0.18]}>
          <mesh position={[0, -0.44, 0.06]} castShadow>
            <boxGeometry args={[0.52, 0.88, 0.05]} />
            <meshStandardMaterial color="#dc2626" roughness={0.7} flatShading />
          </mesh>
        </group>

        {/* Left Arm */}
        <mesh position={[-0.38, 0.78, -0.06]} rotation={[0.25, 0, 0.12]} castShadow>
          <boxGeometry args={[0.16, 0.42, 0.16]} />
          <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} flatShading />
        </mesh>

        {/* Right Arm + 1.75-unit Faceted Greatsword */}
        <group ref={rightArmRef} position={[0.38, 0.96, -0.04]}>
          {/* Right Gauntlet */}
          <mesh position={[0, -0.18, -0.08]} castShadow>
            <boxGeometry args={[0.16, 0.4, 0.16]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} flatShading />
          </mesh>

          {/* Greatsword (total length ~1.75 units pointing forward/up toward -Z) */}
          <group position={[0, -0.32, -0.22]} rotation={[-Math.PI * 0.38, 0, 0]}>
            {/* Grip */}
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, 0.32, 6]} />
              <meshStandardMaterial color="#451a03" roughness={0.8} flatShading />
            </mesh>
            {/* Crossguard */}
            <mesh position={[0, 0.04, 0]} castShadow>
              <boxGeometry args={[0.42, 0.08, 0.1]} />
              <meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.25} flatShading />
            </mesh>
            {/* Main Faceted Blade */}
            <mesh position={[0, 0.66, 0]} castShadow>
              <boxGeometry args={[0.19, 1.18, 0.06]} />
              <meshStandardMaterial {...bladeStyle} flatShading />
            </mesh>
            {/* Tapered Blade Tip */}
            <mesh position={[0, 1.4, 0]} castShadow>
              <coneGeometry args={[0.12, 0.3, 4]} />
              <meshStandardMaterial {...bladeStyle} flatShading />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
