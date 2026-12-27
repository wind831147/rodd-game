import type {
  CombatPhase,
  CombatVfxEvent,
  GameState,
  HeroState,
} from '../../shared/types';
import { getCombatNow } from '../../shared/devInspectClock';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroRegen } from '../health/healthMath';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import {
  ENEMY_TEMPLATES,
  createEnemyWaveForStage,
} from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { TRAIT_META } from '../enemies/enemyTraits';
import { getWaveHealShare } from '../enemies/mobRoles';
import {
  BIOMES,
  BIOME_ORDER,
  CAMPAIGN_MAX_STAGE,
  getBiomeForStage,
  getStageTier,
  getWeatherForStage,
  getZoneDisplayName,
} from '../world/worldData';
import { getFirstEliteHint } from '../enemies/earlyStages';
import { playSfx } from '../audio';
import { showPoisonLoss, showRemainingPoison, stepPoison, tickHeroDebuffs } from './combatDebuffs';
import { BASIC_ATTACK_MULT, mapSkills } from '../skills/skillsData';
import { syncSkillSet } from '../skills/skillSets';
import { stepAutoRetreat } from './autoRetreat';
import { NO_RETREAT_MEMORY } from './retreatRule';
import { pickAutoCastSkill } from './combatAutoCast';
import { resolveEnemyPackTurn } from './combatEnemyTurn';
import {
  applyPackDamage,
  getHudMainEnemy,
  getPrimaryTarget,
  isWaveCleared,
  settleNewlyKilledEnemies,
} from './combatPack';
import { resolvePendingEnemyHits, resolvePendingSkillHits } from './combatPendingHits';
import {
  pruneVfxEvents,
  pushCappedVfxEvent,
  shouldTriggerClashSpark,
} from './combatVfxQueue';
import {
  type CombatStoreSet,
  applyHeroDefeat,
  logUnlockedSkills,
  stepRespawningPhase,
  stepWalkingTransitionPhase,
} from './combatPhases';

type CombatStoreGet = () => GameState;

export function stepCombatSimulation(
  set: CombatStoreSet,
  get: CombatStoreGet,
  rawDelta: number,
): void {
  const s = get();
  if (s.combatPhase === 'fighting' && s.hitStopRemaining <= 0 && s.speed > 1 && rawDelta * s.speed > 0.055) {
    const sub = Math.min(rawDelta, 0.08) / s.speed;
    for (let i = 0; i < s.speed; i += 1) {
      if (get().combatPhase !== 'fighting' || get().hitStopRemaining > 0) break;
      stepCombatSimulation(set, get, sub);
    }
    return;
  }
  const now = getCombatNow();
  const clampedRaw = Math.min(rawDelta, 0.08);

  if (s.showTitleScreen || s.showSaveModal || s.offlineSummary !== null || s.showVictoryModal) return;

  if (s.combatPhase === 'defeated') {
    const next = stepAutoRetreat(s, now);
    if (next) {
      set(next);
      return;
    }
    const vfxEvents = pruneVfxEvents(s.vfxEvents, now);
    const floatingDamages = s.floatingDamages.filter((d) => now - d.createdAt < 1000);
    if (vfxEvents.length !== s.vfxEvents.length || floatingDamages.length !== s.floatingDamages.length) {
      set({ vfxEvents, floatingDamages });
    }
    return;
  }

  if (s.hitStopRemaining > 0) {
    set({ hitStopRemaining: Math.max(0, s.hitStopRemaining - clampedRaw) });
    return;
  }

  if (s.combatPhase === 'respawning') {
    stepRespawningPhase(s, set, clampedRaw, now);
    return;
  }
  if (s.combatPhase === 'walking' || s.combatPhase === 'biome_transition') {
    stepWalkingTransitionPhase(s, set, clampedRaw, now);
    return;
  }

  // Everything that decides a fight runs on `dt`. Real seconds would make 2x and 3x speed harder
  const dt = clampedRaw * s.speed;
  const hero = s.party[0];
  let heroDebuffs = tickHeroDebuffs(s.heroDebuffs, dt);
  const warCryRemaining = Math.max(0, s.warCryRemaining - dt);
  const stats = computeHeroStats(hero, s.equipped, warCryRemaining > 0, s.skills.war_cry.level, heroDebuffs);
  const bulwarkRemaining = Math.max(0, s.bulwarkRemaining - dt);
  const skills = mapSkills((id) => ({
    ...s.skills[id],
    cooldownRemaining: Math.max(0, s.skills[id].cooldownRemaining - dt),
  }));

  const poison = stepPoison(s.heroDebuffs, heroDebuffs, computeHeroRegen(hero.hp, stats.maxHp, stats.regen, dt), s.stage, dt);
  let { heroHp } = poison;
  heroDebuffs = poison.heroDebuffs;
  let vfxEvents = pruneVfxEvents(s.vfxEvents, now);
  let floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : d.isDebuffCallout ? 1200 : d.isSkillCallout ? 1150 : 1000),
  );
  floatingDamages = showPoisonLoss(floatingDamages, poison.shownLoss, now);
  let bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  const pushVfx = (ev: Omit<CombatVfxEvent, 'id' | 'createdAt'>): void => {
    vfxEvents = pushCappedVfxEvent(vfxEvents, { ...ev, id: nextId(), createdAt: now }, now);
  };

  const heroActionLockRemaining = Math.max(0, s.heroActionLockRemaining - dt);
  const heroLocked = heroActionLockRemaining > 0;
  let heroAttackAcc = heroLocked ? s.heroAttackAcc : s.heroAttackAcc + dt;
  const heroInterval = 1 / Math.max(0.45, stats.aspd);

  let enemies = (s.enemies.length > 0 ? s.enemies : [s.enemy]).map((e) => ({ ...e }));
  let logs = s.logs;
  let inventory = s.inventory;
  let lastAttackAt = s.lastAttackAt;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  let lastEnemyHitComboDir = s.lastEnemyHitComboDir;
  let heroComboStep = s.heroComboStep;
  let lastEnemyAttackAt = s.lastEnemyAttackAt;
  let lastEnemySkillAt = s.lastEnemySkillAt;
  let lastHeroHitAt = s.lastHeroHitAt;
  let lastShakeAt = s.lastShakeAt;
  let activeEnemySkillName = now - s.activeEnemySkillAt < 1400 ? s.activeEnemySkillName : null;
  let activeEnemySkillAt = s.activeEnemySkillAt;

  // 1. Resolve visual-synced pending hero skill hits (Heavy Cleave splash, Whirlwind AoE follow-ups)
  const pendingSkillRes = resolvePendingSkillHits(
    s, enemies, stats, dt, now, lastShakeAt, vfxEvents, floatingDamages, logs,
  );
  enemies = pendingSkillRes.enemies;
  const pendingSkillHits = pendingSkillRes.remainingHits;
  lastEnemyHitAt = pendingSkillRes.lastEnemyHitAt;
  lastEnemyHitComboDir = pendingSkillRes.lastEnemyHitComboDir;
  lastShakeAt = pendingSkillRes.lastShakeAt;
  const pendingHitStop = pendingSkillRes.hitStopRemaining;
  vfxEvents = pendingSkillRes.vfxEvents;
  floatingDamages = pendingSkillRes.floatingDamages;
  logs = pendingSkillRes.logs;

  // 2. Resolve visual-synced pending enemy ranged projectiles/beams & debuffs arriving at Hero
  let pendingEnemyHits = s.pendingEnemyHits;
  if (!isWaveCleared(enemies) && pendingEnemyHits.length > 0) {
    const res = resolvePendingEnemyHits(
      s, heroHp, heroDebuffs, stats, bulwarkRemaining, dt, now, lastHeroHitAt, lastShakeAt, floatingDamages, logs,
    );
    pendingEnemyHits = res.remainingHits;
    heroHp = res.heroHp;
    heroDebuffs = res.heroDebuffs;
    lastHeroHitAt = res.lastHeroHitAt;
    lastShakeAt = res.lastShakeAt;
    floatingDamages = res.floatingDamages;
    logs = res.logs;
    if (heroHp <= 0) {
      applyHeroDefeat(
        s, set, hero, enemies, res.fatalEnemyName ?? s.enemy.name, now,
        lastHeroHitAt, lastEnemyAttackAt, lastEnemySkillAt, vfxEvents, floatingDamages, logs,
      );
      return;
    }
  }

  // 3. Auto-cast ready hero skill from equipped 3-slot bar (blocked while Silenced or action-locked)
  const autoSkill = pickAutoCastSkill(s, enemies, skills, heroActionLockRemaining, heroDebuffs);
  if (autoSkill) {
    const hudEnemy = getHudMainEnemy(enemies) ?? enemies[0];
    set({
      skills,
      warCryRemaining,
      bulwarkRemaining,
      heroDebuffs,
      heroActionLockRemaining,
      heroWindupRatio: 0,
      pendingSkillHits,
      pendingEnemyHits,
      bossTimer: s.bossTimer + dt,
      party: [{ ...hero, hp: heroHp }],
      enemies,
      enemy: hudEnemy,
      lastEnemyHitAt,
      lastEnemyHitComboDir,
      lastHeroHitAt,
      lastShakeAt,
      vfxEvents,
      floatingDamages,
      logs,
    });
    get().castSkill(autoSkill, false);
    return;
  }

  // 4. Hero melee normal attack (single-target on primary enemy, ZERO camera shake on normal/crit!)
  if (!isWaveCleared(enemies) && !heroLocked && heroAttackAcc >= heroInterval) {
    heroAttackAcc -= heroInterval;
    heroComboStep = lastAttackAt === 0 ? 0 : heroComboStep === 0 ? 1 : 0;
    const comboDir: 1 | -1 = heroComboStep === 0 ? 1 : -1;
    const primary = getPrimaryTarget(enemies, s.focusBoss);
    const rawDmg = stats.atk * BASIC_ATTACK_MULT * (0.92 + Math.random() * 0.16);
    const packRes = applyPackDamage({
      enemies,
      mode: 'single',
      baseDamage: rawDmg,
      critRate: stats.critRate,
      critDmg: stats.critDmg,
      isSkill: false,
      comboDir,
      focusBoss: s.focusBoss,
      now,
      vfxEvents,
      floatingDamages,
    });
    enemies = packRes.enemies;
    vfxEvents = packRes.vfxEvents;
    floatingDamages = packRes.floatingDamages;
    lastAttackAt = now;
    lastEnemyHitAt = now;
    lastEnemyHitComboDir = comboDir;

    const wasCrit = packRes.primaryWasCrit;
    playSfx(wasCrit ? 'crit' : 'slash', s.muted, s.biome);
    pushVfx({ type: 'slash', isCrit: wasCrit, comboDir });
    if (shouldTriggerClashSpark(now, lastEnemyAttackAt)) pushVfx({ type: 'clash_spark' });
    if (primary) {
      logs = pushLog(
        logs,
        'combat',
        `羅德揮砍 ${primary.name} 造成 ${packRes.primaryDmg.toLocaleString()} 點${wasCrit ? '暴擊' : ''}傷害`,
      );
    }
  }

  // 5. Independent attack & Boss Debuff loop for every alive enemy in the current pack
  const enemyTurn = resolveEnemyPackTurn({
    s, hero, enemies, dt, now, warCryRemaining, bulwarkRemaining, heroHp, heroDebuffs, pendingEnemyHits,
    lastAttackAt, lastEnemyHitAt, lastHeroHitAt, lastEnemyAttackAt, lastEnemySkillAt,
    lastShakeAt, activeEnemySkillName, activeEnemySkillAt, vfxEvents, floatingDamages, logs,
  });
  ({
    heroHp, heroDebuffs, pendingEnemyHits, lastHeroHitAt, lastEnemyAttackAt,
    lastEnemySkillAt, lastShakeAt, activeEnemySkillName, activeEnemySkillAt,
    vfxEvents, floatingDamages, logs,
  } = enemyTurn);
  if (enemyTurn.fatalEnemyName) {
    applyHeroDefeat(
      s, set, hero, enemies, enemyTurn.fatalEnemyName, now,
      lastHeroHitAt, lastEnemyAttackAt, lastEnemySkillAt, vfxEvents, floatingDamages, logs,
    );
    return;
  }

  // 6. Settle any newly killed enemies (individually, immediately on death!)
  const settle = settleNewlyKilledEnemies({
    enemies, stage: s.stage, biome: s.biome, muted: s.muted, now,
    inventory, equipped: s.equipped, autoEquipStronger: s.autoEquipStronger,
    dismantleRarities: s.dismantleRarities, vfxEvents, floatingDamages, logs, bossClearBanner,
  });
  let equipped = settle.equipped;
  ({ enemies, inventory, vfxEvents, floatingDamages, logs, bossClearBanner } = settle);

  let nextLevel = hero.level;
  let nextExp = hero.exp + settle.expGain;
  let leveledUp = false;
  if (settle.expGain > 0) {
    while (nextExp >= getExpToNextLevel(nextLevel)) {
      nextExp -= getExpToNextLevel(nextLevel);
      nextLevel += 1;
      leveledUp = true;
    }
    if (leveledUp) {
      playSfx('level_up', s.muted, s.biome);
      logs = pushLog(logs, 'exp', `升級！羅德達到 Lv.${nextLevel}！（技能點 +${nextLevel - hero.level}）`);
      logs = logUnlockedSkills(hero.level, nextLevel, logs);
    }
  }

  const nextGold = s.gold + settle.goldGain;
  const nextMaterials = s.materials + settle.matGain;

  // 7. Handle full wave clear -> next wave respawn OR stage/biome transition
  if (isWaveCleared(enemies)) {
    floatingDamages = showRemainingPoison(floatingDamages, heroDebuffs, now);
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
      pushVfx({ type: 'boss_spawn' });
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

    set({
      stage: stageChanged ? s.stage : nextStage,
      maxStageReached: Math.max(s.maxStageReached, nextStage),
      // A win pays the lent HP back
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
      bossClearBanner,
      // A beaten Boss has no best try left to show
      bossRecord: s.bossRecord?.stage === s.stage ? null : s.bossRecord,
      enemies,
      enemy: getHudMainEnemy(enemies) ?? enemies[0],
      // Whoever inflicted them is dead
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
      heroComboStep,
      lastEnemyHitComboDir,
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      footstepAcc: 0,
      party: [updatedHero],
      equipped,
      gold: nextGold,
      materials: nextMaterials,
      inventory,
      ...arrivingSkills,
      warCryRemaining,
      bulwarkRemaining,
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      lastAttackAt,
      lastEnemyHitAt,
      lastEnemyAttackAt,
      lastEnemySkillAt,
      lastHeroHitAt,
      lastShakeAt,
      vfxEvents,
      floatingDamages,
      logs,
      lastSavedAt: Date.now(),
    });
    return;
  }

  // 8. Sync Hero windup & HUD main enemy telegraph state (ZERO DPS drift)
  const heroWindupWindow = Math.min(0.14, heroInterval * 0.3);
  const heroTimeToHit = Math.max(0, heroInterval - heroAttackAcc);
  const heroWindupRatio =
    !heroLocked && heroTimeToHit <= heroWindupWindow
      ? Math.max(0, Math.min(1, 1 - heroTimeToHit / Math.max(0.001, heroWindupWindow)))
      : 0;

  const hudEnemy = getHudMainEnemy(enemies) ?? enemies[0];
  const anySkillTele = enemies.some((e) => e.hp > 0 && e.telegraphing && e.nextIsSkill);
  const updatedHero: HeroState = { ...hero, level: nextLevel, exp: nextExp, hp: heroHp };
  if (leveledUp) {
    const lvStats = computeHeroStats(updatedHero, equipped, warCryRemaining > 0, s.skills.war_cry.level, heroDebuffs);
    updatedHero.hp = lvStats.maxHp;
  }
  const hitStopRemaining = Math.max(pendingHitStop, lastShakeAt === now ? 0.055 : 0);

  set({
    party: [updatedHero],
    equipped,
    enemies,
    enemy: hudEnemy,
    heroDebuffs,
    enemyAttackCount: hudEnemy.attackCount,
    enemyNextIsSkill: anySkillTele || hudEnemy.nextIsSkill,
    enemyTelegraphing: anySkillTele || hudEnemy.telegraphing,
    enemyTelegraphRatio: hudEnemy.telegraphRatio,
    activeEnemySkillName,
    activeEnemySkillAt,
    hitStopRemaining,
    heroActionLockRemaining,
    heroWindupRatio,
    heroComboStep,
    lastEnemyHitComboDir,
    pendingSkillHits,
    pendingEnemyHits,
    bossClearBanner,
    gold: nextGold,
    materials: nextMaterials,
    inventory,
    skills,
    warCryRemaining,
    bulwarkRemaining,
    bossTimer: s.bossTimer + dt,
    heroAttackAcc,
    enemyAttackAcc: hudEnemy.attackAcc,
    lastAttackAt,
    lastEnemyHitAt,
    lastEnemyAttackAt,
    lastEnemySkillAt,
    lastHeroHitAt,
    lastShakeAt,
    vfxEvents,
    floatingDamages,
    logs,
  });
}
