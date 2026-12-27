import type {
  ActiveEnemy,
  BattleLogEntry,
  BossClearBanner,
  CombatPhase,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroDebuffRuntime,
  HeroState,
  SkillId,
  SkillRuntime,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import { ENEMY_TEMPLATES, createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { TRAIT_META } from '../enemies/enemyTraits';
import { getWaveHealShare } from '../enemies/mobRoles';
import { getFirstEliteHint } from '../enemies/earlyStages';
import {
  BIOMES,
  BIOME_ORDER,
  CAMPAIGN_MAX_STAGE,
  getBiomeForStage,
  getStageTier,
  getWeatherForStage,
  getZoneDisplayName,
} from '../world/worldData';
import { syncSkillSet } from '../skills/skillSets';
import { showRemainingPoison } from './combatDebuffs';
import { NO_RETREAT_MEMORY } from './retreatRule';
import { getHudMainEnemy } from './combatPack';
import { pushCappedVfxEvent } from './combatVfxQueue';

export interface WaveClearAdvanceParams {
  s: GameState;
  hero: HeroState;
  heroHp: number;
  nextLevel: number;
  nextExp: number;
  leveledUp: boolean;
  equipped: GameState['equipped'];
  inventory: GameState['inventory'];
  nextGold: number;
  nextMaterials: number;
  skills: Record<SkillId, SkillRuntime>;
  warCryRemaining: number;
  bulwarkRemaining: number;
  heroDebuffs: HeroDebuffRuntime[];
  enemies: ActiveEnemy[];
  heroComboStep: 0 | 1;
  lastEnemyHitComboDir: 1 | -1;
  lastAttackAt: number;
  lastEnemyHitAt: number;
  lastEnemyAttackAt: number;
  lastEnemySkillAt: number;
  lastHeroHitAt: number;
  lastShakeAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  bossClearBanner: BossClearBanner | null;
  now: number;
}

export function buildWaveClearState(p: WaveClearAdvanceParams): Partial<GameState> {
  const { s, hero, heroHp, nextLevel, nextExp, leveledUp, equipped, skills, warCryRemaining, bulwarkRemaining, enemies, now } = p;
  let { vfxEvents, logs } = p;
  const floatingDamages = showRemainingPoison(p.floatingDamages, p.heroDebuffs, now);

  const waveCfg = getStageWaveConfig(s.stage);
  const stageTier = getStageTier(s.stage);
  let nextStage = s.stage;
  let nextKills = s.killsInStage + 1;
  let clearedFinalBoss = s.clearedFinalBoss;
  let showVictoryModal: boolean = s.showVictoryModal;

  if (s.isFarmingFallback) {
    nextKills = nextKills % waveCfg.wavesInStage;
  } else if (stageTier !== 'normal') {
    if (s.stage === CAMPAIGN_MAX_STAGE && !clearedFinalBoss) {
      clearedFinalBoss = true;
      showVictoryModal = true;
      const finalBossName = ENEMY_TEMPLATES[BIOMES[BIOME_ORDER[BIOME_ORDER.length - 1]].megaBoss].name;
      logs = pushLog(logs, 'system', `🎉 恭喜擊敗第 ${CAMPAIGN_MAX_STAGE} 關終極大 Boss【${finalBossName}】！通關達成！`);
    }
    nextStage = s.stage + 1;
    nextKills = 0;
  } else if (nextKills >= waveCfg.wavesInStage) {
    nextStage = s.stage + 1;
    nextKills = 0;
  }

  const nextBiome = getBiomeForStage(nextStage);
  const nextWeather = getWeatherForStage(nextStage);
  const nextTier = getStageTier(nextStage);
  const nextWave = createEnemyWaveForStage(nextStage, nextKills);
  const nextMainEnemy = getHudMainEnemy(nextWave) ?? nextWave[0];
  const biomeChanged = nextBiome.id !== s.biome;
  const stageChanged = nextStage !== s.stage;
  const nextPhase: CombatPhase = biomeChanged ? 'biome_transition' : stageChanged ? 'walking' : 'respawning';
  const nextPhaseDuration = biomeChanged ? 2.9 : stageChanged ? 1.55 : 0.55;

  if (biomeChanged) logs = pushLog(logs, 'system', `🌍 傳送門啟動！正前往全新生態區：【${nextBiome.name}】`);
  if (nextTier !== 'normal' && stageChanged) {
    vfxEvents = pushCappedVfxEvent(vfxEvents, { id: nextId(), type: 'boss_spawn', createdAt: now }, now);
    const escortNote = nextWave.length > 1 ? `（率領 ${nextWave.length - 1} 名護衛）` : '';
    const traitNote = nextMainEnemy.trait ? `【特性：${TRAIT_META[nextMainEnemy.trait].name}】` : '';
    logs = pushLog(
      logs,
      'system',
      nextTier === 'mega_boss'
        ? `👑 第 ${nextStage} 關【生態區終極大 Boss】${nextMainEnemy.name}${escortNote}${traitNote} 降臨！決死對決！`
        : `⚠️ 第 ${nextStage} 關【大 Boss】${nextMainEnemy.name}${escortNote}${traitNote} 現身！決死對決！`,
    );
  }

  // Only while pushing forward: farming the same elite again needs no lesson
  const eliteHint = nextStage >= s.maxStageReached ? getFirstEliteHint(nextWave, nextStage) : null;
  if (eliteHint) logs = pushLog(logs, 'system', eliteHint);

  // The destination's build is applied on departure, before its maxHp is used for the refill
  const arrivingHero = stageChanged ? syncHeroBuild(hero, nextStage) : hero;
  const arrivingSkills = syncSkillSet(skills, s.skillSets, arrivingHero.builds, stageChanged ? nextStage : s.stage);
  const updatedHero: HeroState = { ...arrivingHero, level: nextLevel, exp: nextExp, hp: heroHp };
  const updatedStats = computeHeroStats(updatedHero, equipped, warCryRemaining > 0, s.skills.war_cry.level);
  updatedHero.hp =
    leveledUp || stageChanged ? updatedStats.maxHp : Math.min(updatedStats.maxHp, heroHp + updatedStats.maxHp * getWaveHealShare(s.stage));
  const nextZoneName = getZoneDisplayName(nextStage);

  return {
    stage: stageChanged ? s.stage : nextStage,
    maxStageReached: Math.max(s.maxStageReached, nextStage),
    hpBeforeAttempt: stageChanged ? null : s.hpBeforeAttempt,
    retreatMemory: stageChanged ? NO_RETREAT_MEMORY : { ...s.retreatMemory, wins: s.retreatMemory.wins + 1 },
    retreatNote: stageChanged ? null : s.retreatNote,
    biome: biomeChanged ? s.biome : nextBiome.id,
    zoneName: stageChanged ? s.zoneName : nextZoneName,
    weather: stageChanged ? s.weather : (s.weatherOverride ?? nextWeather),
    pendingStage: stageChanged ? nextStage : null,
    pendingEnemy: nextMainEnemy,
    pendingEnemies: nextWave,
    pendingBiomeId: biomeChanged ? nextBiome.id : null,
    pendingBiomeName: stageChanged ? nextZoneName : null,
    pendingWeather: stageChanged ? nextWeather : null,
    killsInStage: nextKills,
    wavesInStage: stageChanged ? s.wavesInStage : getStageWaveConfig(nextStage).wavesInStage,
    bossTimer: 0,
    clearedFinalBoss,
    showVictoryModal,
    bossClearBanner: p.bossClearBanner,
    bossRecord: s.bossRecord?.stage === s.stage ? null : s.bossRecord,
    enemies,
    enemy: getHudMainEnemy(enemies) ?? enemies[0],
    heroDebuffs: [],
    enemyAttackCount: 0,
    enemyNextIsSkill: false,
    combatPhase: nextPhase,
    phaseTimer: nextPhaseDuration,
    phaseDuration: Math.max(0.01, nextPhaseDuration),
    portalFlashed: false,
    enemyTelegraphing: false,
    enemyTelegraphRatio: 0,
    heroWindupRatio: 0,
    heroComboStep: p.heroComboStep,
    lastEnemyHitComboDir: p.lastEnemyHitComboDir,
    hitStopRemaining: 0,
    heroActionLockRemaining: 0,
    pendingSkillHits: [],
    pendingEnemyHits: [],
    footstepAcc: 0,
    party: [updatedHero],
    equipped,
    gold: p.nextGold,
    materials: p.nextMaterials,
    inventory: p.inventory,
    ...arrivingSkills,
    warCryRemaining,
    bulwarkRemaining,
    heroAttackAcc: 0,
    enemyAttackAcc: 0,
    lastAttackAt: p.lastAttackAt,
    lastEnemyHitAt: p.lastEnemyHitAt,
    lastEnemyAttackAt: p.lastEnemyAttackAt,
    lastEnemySkillAt: p.lastEnemySkillAt,
    lastHeroHitAt: p.lastHeroHitAt,
    lastShakeAt: p.lastShakeAt,
    vfxEvents,
    floatingDamages,
    logs,
    lastSavedAt: Date.now(),
  };
}
