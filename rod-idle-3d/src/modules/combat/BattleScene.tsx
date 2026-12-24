import { useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { getCombatDelta, getCombatNow, isInspectPaused } from '../../shared/devInspectClock';
import { useGameStore } from '../../store/gameStore';
import { FloatingIsland, WeatherSystem, getSkyConfig } from '../world';
import { HeroModel } from '../hero';
import { EnemyModel } from '../enemies';
import { CombatVfx } from './ImpactVfx3D';

function SimulationDriver() {
  const stepSimulation = useGameStore((s) => s.stepSimulation);
  const lastShakeAt = useGameStore((s) => s.lastShakeAt);
  const lastSkillAt = useGameStore((s) => s.lastSkillAt);
  const lastEnemySkillAt = useGameStore((s) => s.lastEnemySkillAt);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const { camera, size } = useThree();
  const basePos = useRef<[number, number, number]>([-3.2, 3.6, 7.2]);
  const swoopOffset = useRef<[number, number, number]>([0, 0, 0]);
  const phaseClock = useRef(0);
  const lastFov = useRef(44);

  useFrame((_, delta) => {
    const combatDelta = getCombatDelta(delta);
    if (!isInspectPaused() && combatDelta > 0) {
      stepSimulation(combatDelta);
    }

    // Responsive FOV for portrait phones so Hero & Boss stay framed cleanly between top/bottom HUD
    const aspect = size.width / Math.max(1, size.height);
    const targetFov = aspect < 0.72 ? 58 : aspect < 1.0 ? 51 : 44;
    if ('fov' in camera && Math.abs(lastFov.current - targetFov) > 0.2) {
      lastFov.current = targetFov;
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    const now = getCombatNow();
    const shakeAge = now - lastShakeAt;
    const hasShake = lastShakeAt > 0 && shakeAge >= 0;
    const isSkillPunch =
      (lastSkillAt > 0 && now - lastSkillAt < 260) ||
      (lastEnemySkillAt > 0 && now - lastEnemySkillAt < 260);
    const shakeDuration = isSkillPunch ? 240 : 190;
    const shakeActive = hasShake && shakeAge < shakeDuration;

    // Remove previous frame's swoop offset before capturing OrbitControls position
    if (!shakeActive) {
      basePos.current[0] = camera.position.x - swoopOffset.current[0];
      basePos.current[1] = camera.position.y - swoopOffset.current[1];
      basePos.current[2] = camera.position.z - swoopOffset.current[2];
    }

    // Subtle dramatic camera zoom/swoop during biome_transition
    if (combatPhase === 'biome_transition') {
      phaseClock.current += combatDelta;
      const targetX = Math.sin(phaseClock.current * 1.6) * 0.65;
      const targetY = 0.45 + Math.sin(phaseClock.current * 2.2) * 0.15;
      const targetZ = -1.15;
      const lerp = Math.min(1, combatDelta * 3.2);
      swoopOffset.current[0] += (targetX - swoopOffset.current[0]) * lerp;
      swoopOffset.current[1] += (targetY - swoopOffset.current[1]) * lerp;
      swoopOffset.current[2] += (targetZ - swoopOffset.current[2]) * lerp;
    } else {
      phaseClock.current = 0;
      const lerp = Math.min(1, combatDelta * 5.0);
      swoopOffset.current[0] += (0 - swoopOffset.current[0]) * lerp;
      swoopOffset.current[1] += (0 - swoopOffset.current[1]) * lerp;
      swoopOffset.current[2] += (0 - swoopOffset.current[2]) * lerp;
    }

    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    if (shakeActive) {
      const progress = shakeAge / shakeDuration;
      const decay = (1 - progress) * (1 - progress);
      const strength = isSkillPunch ? 0.34 : 0.24;
      const wave = Math.sin(progress * Math.PI * 5);
      // Directional punch-shake toward the clash point + damped oscillation
      shakeX = wave * strength * decay * 0.9;
      shakeY = (Math.cos(progress * Math.PI * 6) * 0.7 - 0.35) * strength * decay;
      shakeZ = -Math.sin(progress * Math.PI) * strength * decay * 1.15;
    }

    camera.position.x = basePos.current[0] + swoopOffset.current[0] + shakeX;
    camera.position.y = basePos.current[1] + swoopOffset.current[1] + shakeY;
    camera.position.z = basePos.current[2] + swoopOffset.current[2] + shakeZ;
  });

  return null;
}

export function BattleScene() {
  const biome = useGameStore((s) => s.biome);
  const weather = useGameStore((s) => s.weather);
  const enemy = useGameStore((s) => s.enemy);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const phaseTimer = useGameStore((s) => s.phaseTimer);
  const phaseDuration = useGameStore((s) => s.phaseDuration);
  const enemyTelegraphing = useGameStore((s) => s.enemyTelegraphing);
  const enemyTelegraphRatio = useGameStore((s) => s.enemyTelegraphRatio);
  const enemyNextIsSkill = useGameStore((s) => s.enemyNextIsSkill);
  const lastEnemyHitComboDir = useGameStore((s) => s.lastEnemyHitComboDir);
  const heroWindupRatio = useGameStore((s) => s.heroWindupRatio);
  const heroComboStep = useGameStore((s) => s.heroComboStep);
  const weaponRarity = useGameStore((s) => s.equipped.weapon?.rarity ?? 'common');
  const lastAttackAt = useGameStore((s) => s.lastAttackAt);
  const lastSkillAt = useGameStore((s) => s.lastSkillAt);
  const lastSkillId = useGameStore((s) => s.lastSkillId);
  const lastHeroHitAt = useGameStore((s) => s.lastHeroHitAt);
  const lastEnemyHitAt = useGameStore((s) => s.lastEnemyHitAt);
  const lastEnemyAttackAt = useGameStore((s) => s.lastEnemyAttackAt);
  const lastEnemySkillAt = useGameStore((s) => s.lastEnemySkillAt);
  const warCryActive = useGameStore((s) => s.warCryRemaining > 0);
  const vfxEvents = useGameStore((s) => s.vfxEvents);
  const floatingDamages = useGameStore((s) => s.floatingDamages);

  const phaseProgress =
    combatPhase === 'walking' || combatPhase === 'biome_transition'
      ? Math.max(0, Math.min(1, 1 - phaseTimer / Math.max(0.01, phaseDuration)))
      : 0;

  const sky = getSkyConfig(biome, weather);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-3.2, 3.6, 7.2], fov: 44, near: 0.1, far: 100 }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      {/* Dynamic sky background & atmospheric fog attached directly to Scene root */}
      <color attach="background" args={[sky.bg]} />
      <fog attach="fog" args={[sky.fog, 20, 56]} />

      {/* Biome + Weather tailored lighting */}
      <hemisphereLight
        color={sky.hemiSky}
        groundColor={sky.hemiGround}
        intensity={sky.hemiIntensity}
      />
      <directionalLight
        position={[9, 14, 7]}
        color={sky.dirColor}
        intensity={sky.dirIntensity}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={35}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0005}
      />

      <WeatherSystem weather={weather} biome={biome} />

      <FloatingIsland
        biome={biome}
        weather={weather}
        combatPhase={combatPhase}
        phaseProgress={phaseProgress}
      />

      <HeroModel
        weaponRarity={weaponRarity}
        lastAttackAt={lastAttackAt}
        lastSkillAt={lastSkillAt}
        lastSkillId={lastSkillId}
        lastHeroHitAt={lastHeroHitAt}
        warCryActive={warCryActive}
        combatPhase={combatPhase}
        phaseProgress={phaseProgress}
        heroWindupRatio={heroWindupRatio}
        heroComboStep={heroComboStep}
      />

      <EnemyModel
        enemyId={enemy.id}
        tier={enemy.tier}
        lastHitAt={lastEnemyHitAt}
        lastAttackAt={lastEnemyAttackAt}
        lastSkillAt={lastEnemySkillAt}
        combatPhase={combatPhase}
        phaseProgress={phaseProgress}
        isTelegraphing={enemyTelegraphing}
        enemyNextIsSkill={enemyNextIsSkill}
        telegraphRatio={enemyTelegraphRatio}
        lastHitComboDir={lastEnemyHitComboDir}
      />

      <CombatVfx vfxEvents={vfxEvents} floatingDamages={floatingDamages} />

      <SimulationDriver />

      <OrbitControls
        target={[0, 1.0, -0.4]}
        enablePan={false}
        minDistance={5.2}
        maxDistance={12.5}
        minPolarAngle={0.45}
        maxPolarAngle={Math.PI / 2.25}
      />
    </Canvas>
  );
}
