import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroState,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { SKILLS, SKILL_ORDER, isSkillUnlocked } from '../skills/skillsData';
import { playSfx } from '../audio';
import { getHudMainEnemy } from './combatPack';
import { pruneVfxEvents, pushCappedVfxEvent } from './combatVfxQueue';
import { getAutoRetreatAt } from './autoRetreat';
import { createDefeatReport, updateBossRecord } from './defeatReport';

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
  const vfxEvents = pruneVfxEvents(s.vfxEvents, now);
  const floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : d.isDebuffCallout ? 1200 : 1000),
  );
  const bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  if (nextTimer <= 0) {
    const arrivedEnemies = s.pendingEnemies ?? createEnemyWaveForStage(s.stage, s.killsInStage);
    const mainEnemy = getHudMainEnemy(arrivedEnemies) ?? arrivedEnemies[0];
    playSfx(mainEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, mainEnemy.biome);
    set({
      combatPhase: 'fighting',
      phaseTimer: 0,
      enemies: arrivedEnemies,
      enemy: mainEnemy,
      wavesInStage: getStageWaveConfig(s.stage).wavesInStage,
      pendingEnemy: null,
      pendingEnemies: null,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      enemyAttackCount: 0,
      enemyNextIsSkill: false,
      pendingEnemyHits: [],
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
  let vfxEvents = pruneVfxEvents(s.vfxEvents, now);
  const floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : d.isDebuffCallout ? 1200 : 1000),
  );
  const bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  let portalFlashed = s.portalFlashed;
  let stage = s.stage;
  let enemy = s.enemy;
  let enemies = s.enemies;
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
    vfxEvents = pushCappedVfxEvent(
      vfxEvents,
      { id: nextId(), type: 'portal_flash', createdAt: now },
      now,
    );
    if (s.pendingStage !== null) stage = s.pendingStage;
    if (s.pendingEnemies && s.pendingEnemies.length > 0) {
      enemies = s.pendingEnemies;
      enemy = getHudMainEnemy(enemies) ?? enemies[0];
    } else if (s.pendingEnemy !== null) {
      enemy = s.pendingEnemy;
      enemies = [s.pendingEnemy];
    }
    if (s.pendingBiomeId) biome = s.pendingBiomeId;
    if (s.pendingBiomeName) zoneName = s.pendingBiomeName;
    if (s.pendingWeather) weather = s.weatherOverride ?? s.pendingWeather;
  }

  if (nextTimer <= 0) {
    const arrivedStage = s.pendingStage ?? stage;
    const arrivedEnemies = s.pendingEnemies ?? enemies;
    const arrivedEnemy = getHudMainEnemy(arrivedEnemies) ?? s.pendingEnemy ?? enemy;
    const arrivedBiome = s.pendingBiomeId ?? biome;
    playSfx(arrivedEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, arrivedBiome);
    set({
      combatPhase: 'fighting',
      phaseTimer: 0,
      portalFlashed: false,
      stage: arrivedStage,
      wavesInStage: getStageWaveConfig(arrivedStage).wavesInStage,
      enemies: arrivedEnemies,
      enemy: arrivedEnemy,
      biome: arrivedBiome,
      zoneName: s.pendingBiomeName ?? zoneName,
      weather: s.weatherOverride ?? s.pendingWeather ?? weather,
      heroDebuffs: [],
      pendingStage: null,
      pendingEnemy: null,
      pendingEnemies: null,
      pendingBiomeId: null,
      pendingBiomeName: null,
      pendingWeather: null,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      pendingEnemyHits: [],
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
      enemies,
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

export function applyHeroDefeat(
  s: GameState,
  set: CombatStoreSet,
  hero: HeroState,
  /** Pack after this step's hero damage; the report only, the store keeps its own */
  reportEnemies: ActiveEnemy[],
  killerName: string,
  now: number,
  lastHeroHitAt: number,
  lastEnemyAttackAt: number,
  lastEnemySkillAt: number,
  vfxEvents: CombatVfxEvent[],
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): void {
  playSfx('enemy_death', s.muted, s.biome);
  const defeatReport = createDefeatReport({ ...s, enemies: reportEnemies }, hero, killerName, floatingDamages);
  set({
    party: [{ ...hero, hp: 0 }],
    hpBeforeAttempt: null,
    combatPhase: 'defeated',
    defeatReason: 'hero_died',
    defeatEnemyName: killerName,
    defeatReport,
    autoRetreatAt: getAutoRetreatAt(s, now),
    bossRecord: updateBossRecord(s.bossRecord, defeatReport),
    bossTimer: 0,
    heroDebuffs: [],
    enemyTelegraphing: false,
    enemyTelegraphRatio: 0,
    heroWindupRatio: 0,
    lastHeroHitAt,
    lastEnemyAttackAt,
    lastEnemySkillAt,
    lastShakeAt: now,
    vfxEvents,
    floatingDamages,
    heroAttackAcc: 0,
    enemyAttackAcc: 0,
    heroActionLockRemaining: 0,
    pendingSkillHits: [],
    pendingEnemyHits: [],
    footstepAcc: 0,
    logs: pushLog(logs, 'system', `☠️ 羅德遭 ${killerName} 擊倒！請強化屬性或穿戴裝備後再戰。`),
  });
}

/** New skills are only announced: learning and placing them stays the player's choice */
export function logUnlockedSkills(
  prevLevel: number,
  nextLevel: number,
  logs: BattleLogEntry[],
): BattleLogEntry[] {
  return SKILL_ORDER.filter((id) => !isSkillUnlocked(id, prevLevel) && isSkillUnlocked(id, nextLevel)).reduce(
    (next, id) =>
      pushLog(
        next,
        'skill',
        `✨ 達到 Lv.${SKILLS[id].unlockLevel}！已可學習新技能【${SKILLS[id].name}】，請點擊下方「技能」學習並配置至技能欄。`,
      ),
    logs,
  );
}
