import type { GameState } from '../../shared/types';
import { nextId } from '../../shared/format';
import { createEnemyForStage } from '../enemies/enemyData';
import { playSfx } from '../audio';

export type CombatStoreSet = (
  partial: Partial<GameState> | ((state: GameState) => Partial<GameState>),
) => void;

export function stepRespawningPhase(
  s: GameState,
  set: CombatStoreSet,
  clampedRaw: number,
  now: number,
): void {
  const nextTimer = Math.max(0, s.phaseTimer - clampedRaw);
  const vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1200);
  const floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000),
  );
  const bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  if (nextTimer <= 0) {
    const arrivedEnemy = s.pendingEnemy ?? createEnemyForStage(s.stage, s.killsInStage);
    playSfx(
      arrivedEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry',
      s.muted,
      arrivedEnemy.biome,
    );
    set({
      combatPhase: 'fighting',
      phaseTimer: 0,
      enemy: arrivedEnemy,
      pendingEnemy: null,
      enemyTelegraphing: false,
      enemyAttackCount: 0,
      enemyNextIsSkill: false,
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      bossClearBanner,
      vfxEvents,
      floatingDamages,
    });
  } else {
    set({ phaseTimer: nextTimer, bossClearBanner, vfxEvents, floatingDamages });
  }
}

export function stepWalkingTransitionPhase(
  s: GameState,
  set: CombatStoreSet,
  clampedRaw: number,
  now: number,
): void {
  const nextTimer = Math.max(0, s.phaseTimer - clampedRaw);
  const progress = 1 - nextTimer / Math.max(0.01, s.phaseDuration);
  let vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1200);
  const floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000),
  );
  const bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  let portalFlashed = s.portalFlashed;
  let stage = s.stage;
  let enemy = s.enemy;
  let biome = s.biome;
  let zoneName = s.zoneName;
  let weather = s.weather;

  let footstepAcc = s.footstepAcc + clampedRaw;
  while (footstepAcc >= 0.32) {
    footstepAcc -= 0.32;
    playSfx('footstep', s.muted, biome);
  }

  const flashThreshold = s.combatPhase === 'biome_transition' ? 0.48 : 0.62;
  if (!portalFlashed && progress >= flashThreshold) {
    portalFlashed = true;
    playSfx('portal_warp', s.muted, s.pendingBiomeId ?? biome);
    vfxEvents = [...vfxEvents, { id: nextId(), type: 'portal_flash', createdAt: now }];
    // Atomically swap stage, enemy, biome, and weather right inside the portal flash!
    if (s.pendingStage !== null) stage = s.pendingStage;
    if (s.pendingEnemy !== null) enemy = s.pendingEnemy;
    if (s.pendingBiomeId) biome = s.pendingBiomeId;
    if (s.pendingBiomeName) zoneName = s.pendingBiomeName;
    if (s.pendingWeather) weather = s.weatherOverride ?? s.pendingWeather;
  }

  if (nextTimer <= 0) {
    const arrivedEnemy = s.pendingEnemy ?? enemy;
    const arrivedBiome = s.pendingBiomeId ?? biome;
    playSfx(
      arrivedEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry',
      s.muted,
      arrivedBiome,
    );
    set({
      combatPhase: 'fighting',
      phaseTimer: 0,
      portalFlashed: false,
      stage: s.pendingStage ?? stage,
      enemy: arrivedEnemy,
      biome: arrivedBiome,
      zoneName: s.pendingBiomeName ?? zoneName,
      weather: s.weatherOverride ?? s.pendingWeather ?? weather,
      pendingStage: null,
      pendingEnemy: null,
      pendingBiomeId: null,
      pendingBiomeName: null,
      pendingWeather: null,
      enemyTelegraphing: false,
      footstepAcc: 0,
      bossClearBanner,
      vfxEvents,
      floatingDamages,
    });
  } else {
    set({
      phaseTimer: nextTimer,
      portalFlashed,
      stage,
      enemy,
      biome,
      zoneName,
      weather,
      footstepAcc,
      bossClearBanner,
      vfxEvents,
      floatingDamages,
    });
  }
}
