import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { Vector3 } from 'three';
import type { ActiveEnemy, FloatingDamage } from '../../shared/types';
import { getCombatDelta, getCombatNow, isInspectPaused } from '../../shared/devInspectClock';
import { useGameStore } from '../../store/gameStore';
import { FloatingIsland, WeatherSystem, getSkyConfig } from '../world';
import { requestCameraReset, subscribeCameraReset } from '../world/cameraResetBus';
import { HeroModel, type HeroModelProps } from '../hero';
import { EnemyModel, type EnemyModelProps } from '../enemies';
import { WIDE_VIEW, getCameraView, type CameraView, type GetCameraView } from './cameraViews';
import { getPrimaryTarget } from './combatPack';
import { CombatVfx } from './ImpactVfx3D';
import { useHd2dModule } from './useHd2dModule';

type Vec3 = [number, number, number];

interface ViewControls {
  target: Vector3;
  update: () => void;
}

/** The HD-2D look narrows these, so 3D has to spell out its unlimited turn to get it back */
const FREE_ORBIT = {
  minDistance: 5.2,
  maxDistance: 12.5,
  minPolarAngle: 0.45,
  maxPolarAngle: Math.PI / 2.25,
  minAzimuthAngle: -Infinity,
  maxAzimuthAngle: Infinity,
};

/** Gives dark bodies an edge against dark lava rock */
const VOLCANO_FILL_INTENSITY = 0.35;

interface SimulationDriverProps {
  getView: GetCameraView;
  onOrbitStateChange: (moved: boolean) => void;
}

function SimulationDriver({ getView, onOrbitStateChange }: SimulationDriverProps) {
  const stepSimulation = useGameStore((s) => s.stepSimulation);
  const lastShakeAt = useGameStore((s) => s.lastShakeAt);
  const lastSkillAt = useGameStore((s) => s.lastSkillAt);
  const lastEnemySkillAt = useGameStore((s) => s.lastEnemySkillAt);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const { camera, size } = useThree();
  const controls = useThree((state) => state.controls) as ViewControls | null;
  const basePos = useRef<Vec3>([...WIDE_VIEW.position]);
  const swoopOffset = useRef<Vec3>([0, 0, 0]);
  const phaseClock = useRef(0);
  const lastView = useRef<CameraView | null>(null);
  const resetPending = useRef(false);
  const reportedMoved = useRef(false);

  useEffect(() => subscribeCameraReset(() => { resetPending.current = true; }), []);

  useFrame((_, delta) => {
    const combatDelta = getCombatDelta(delta);
    if (!isInspectPaused() && combatDelta > 0) {
      stepSimulation(combatDelta);
    }

    // Only when the screen shape changes class, the look changes or user requests camera reset
    const view = getView(size.width / Math.max(1, size.height));
    if (controls && 'fov' in camera && (lastView.current !== view || resetPending.current)) {
      lastView.current = view;
      resetPending.current = false;
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
      camera.position.set(...view.position);
      controls.target.set(...view.target);
      controls.update();
      for (let i = 0; i < 3; i += 1) {
        basePos.current[i] = view.position[i];
        swoopOffset.current[i] = 0;
      }
      if (reportedMoved.current) {
        reportedMoved.current = false;
        onOrbitStateChange(false);
      }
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
      const dx = basePos.current[0] - view.position[0];
      const dy = basePos.current[1] - view.position[1];
      const dz = basePos.current[2] - view.position[2];
      const moved = dx * dx + dy * dy + dz * dz > 0.9;
      if (moved !== reportedMoved.current) {
        reportedMoved.current = moved;
        onOrbitStateChange(moved);
      }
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

/** The damage number of a hit carries the same timestamp as the hit itself */
function isLatestHitStrong(enemy: ActiveEnemy, floats: FloatingDamage[]): boolean {
  if (enemy.tier === 'normal') return false;
  return floats.some(
    (d) =>
      (d.isCrit || d.isSkill) &&
      !d.isHeroDamage &&
      d.createdAt === enemy.lastHitAt &&
      d.originX === enemy.originX,
  );
}

export function BattleScene() {
  const hd2d = useHd2dModule();
  const [cameraMoved, setCameraMoved] = useState(false);
  const activeTab = useGameStore((s) => s.activeTab);
  const showTitleScreen = useGameStore((s) => s.showTitleScreen);
  const biome = useGameStore((s) => s.biome);
  const weather = useGameStore((s) => s.weather);
  const enemies = useGameStore((s) => s.enemies);
  const focusBoss = useGameStore((s) => s.focusBoss);
  const heroDebuffs = useGameStore((s) => s.heroDebuffs);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const phaseTimer = useGameStore((s) => s.phaseTimer);
  const phaseDuration = useGameStore((s) => s.phaseDuration);
  const heroWindupRatio = useGameStore((s) => s.heroWindupRatio);
  const heroComboStep = useGameStore((s) => s.heroComboStep);
  const weaponRarity = useGameStore((s) => s.equipped.weapon?.rarity ?? 'common');
  const lastAttackAt = useGameStore((s) => s.lastAttackAt);
  const lastSkillAt = useGameStore((s) => s.lastSkillAt);
  const lastSkillId = useGameStore((s) => s.lastSkillId);
  const lastHeroHitAt = useGameStore((s) => s.lastHeroHitAt);
  const warCryActive = useGameStore((s) => s.warCryRemaining > 0);
  const vfxEvents = useGameStore((s) => s.vfxEvents);
  const floatingDamages = useGameStore((s) => s.floatingDamages);

  const primaryTargetId = getPrimaryTarget(enemies, focusBoss)?.instanceId ?? null;
  const isMultiPack = enemies.length > 1;

  const phaseProgress =
    combatPhase === 'walking' || combatPhase === 'biome_transition'
      ? Math.max(0, Math.min(1, 1 - phaseTimer / Math.max(0.01, phaseDuration)))
      : 0;

  const sky = getSkyConfig(biome, weather);

  const heroProps: HeroModelProps = {
    weaponRarity,
    lastAttackAt,
    lastSkillAt,
    lastSkillId,
    lastHeroHitAt,
    warCryActive,
    heroDebuffs,
    combatPhase,
    phaseProgress,
    heroWindupRatio,
    heroComboStep,
  };
  const pack: { id: string; props: EnemyModelProps }[] = enemies.map((e) => ({
    id: e.instanceId,
    props: {
      enemyId: e.id,
      tier: e.tier,
      trait: e.trait,
      isElite: e.isElite,
      isStrongHit: isLatestHitStrong(e, floatingDamages),
      originX: e.originX,
      originZ: e.originZ,
      isDead: e.hp <= 0,
      isPrimaryTarget: isMultiPack && e.instanceId === primaryTargetId,
      lastHitAt: e.lastHitAt,
      lastAttackAt: e.lastAttackAt,
      lastSkillAt: e.lastSkillAt,
      combatPhase,
      phaseProgress,
      isTelegraphing: e.telegraphing,
      enemyNextIsSkill: e.nextIsSkill,
      telegraphRatio: e.telegraphRatio,
      lastHitComboDir: e.lastHitComboDir,
    },
  }));

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas
        shadows
        dpr={hd2d ? hd2d.HD2D_DPR : [1, 2]}
        camera={{ position: WIDE_VIEW.position, fov: WIDE_VIEW.fov, near: 0.1, far: 100 }}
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

      {/* Cold rim from behind and the left: only the volcano needs it, elsewhere it is off */}
      <directionalLight position={[-7, 6, -5]} color="#93c5fd" intensity={weather === 'volcano' ? VOLCANO_FILL_INTENSITY : 0} />

      {hd2d ? (
        <hd2d.Hd2dStage
          hero={heroProps}
          enemies={pack}
          biome={biome}
          weather={weather}
          sky={sky}
          combatPhase={combatPhase}
          phaseProgress={phaseProgress}
        />
      ) : (
        <>
          <WeatherSystem weather={weather} biome={biome} />

          <FloatingIsland
            biome={biome}
            weather={weather}
            combatPhase={combatPhase}
            phaseProgress={phaseProgress}
          />

          <HeroModel {...heroProps} />

          {pack.map(({ id, props }) => (
            <EnemyModel key={id} {...props} />
          ))}
        </>
      )}

      <CombatVfx vfxEvents={vfxEvents} floatingDamages={floatingDamages} getView={hd2d?.getHd2dView} />

      <SimulationDriver getView={hd2d ? hd2d.getHd2dView : getCameraView} onOrbitStateChange={setCameraMoved} />

      <OrbitControls
        makeDefault
        enablePan={false}
        {...(hd2d ? hd2d.HD2D_ORBIT : FREE_ORBIT)}
      />
      </Canvas>
      {cameraMoved && !activeTab && !showTitleScreen && (
        <button
          type="button"
          className="hud-btn hud-btn-gold"
          onClick={requestCameraReset}
          style={{
            position: 'absolute',
            right: 12,
            top: 66,
            zIndex: 18,
            padding: '5px 10px',
            fontSize: 11.5,
          }}
          title="重設 3D 戰鬥視角"
        >
          🎥 重設視角
        </button>
      )}
    </div>
  );
}
