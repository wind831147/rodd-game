import type { CombatPhase, CombatVfxEvent, FloatingDamage, GameState, HeroState, SkillId, SkillRuntime } from '../../shared/types';
import { getCombatNow } from '../../shared/devInspectClock';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroRegen, computeMitigatedDamage } from '../health/healthMath';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { ENEMY_SKILLS, createEnemyForStage } from '../enemies/enemyData';
import { getBiomeForStage, getStageTier, getWeatherForStage } from '../world/worldData';
import { RARITY_META, rollEquipmentDrop } from '../equipment/equipmentData';
import { isSkillUnlocked } from '../skills/skillsData';
import { playSfx } from '../audio';
import {
  getEnemyCastOriginY,
  getEnemyRangedImpactDelay,
  pruneVfxEvents,
  pushCappedVfxEvent,
  shouldTriggerClashSpark,
} from './combatVfxQueue';
import {
  type CombatStoreSet,
  applyHeroDefeat,
  autoUnlockSkillsOnLevelUp,
  resolvePendingEnemyHits,
  resolvePendingSkillHits,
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
  const now = getCombatNow();
  const clampedRaw = Math.min(rawDelta, 0.08);

  if (s.showTitleScreen || s.showSaveModal || s.offlineSummary !== null || s.showVictoryModal) return;

  if (s.combatPhase === 'defeated') {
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

  const dt = clampedRaw * s.speed;
  const hero = s.party[0];
  const stats = computeHeroStats(hero, s.equipped, s.warCryRemaining > 0, s.skills.war_cry.level);
  const warCryRemaining = Math.max(0, s.warCryRemaining - dt);
  const skills: Record<SkillId, SkillRuntime> = {
    heavy_cleave: { ...s.skills.heavy_cleave, cooldownRemaining: Math.max(0, s.skills.heavy_cleave.cooldownRemaining - dt) },
    whirlwind: { ...s.skills.whirlwind, cooldownRemaining: Math.max(0, s.skills.whirlwind.cooldownRemaining - dt) },
    war_cry: { ...s.skills.war_cry, cooldownRemaining: Math.max(0, s.skills.war_cry.cooldownRemaining - dt) },
  };

  let heroHp = computeHeroRegen(hero.hp, stats.maxHp, stats.regen, dt);
  let vfxEvents = pruneVfxEvents(s.vfxEvents, now);
  let floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : d.isSkillCallout ? 1150 : 1000),
  );
  let bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  const pushVfx = (ev: Omit<CombatVfxEvent, 'id' | 'createdAt'>): void => {
    vfxEvents = pushCappedVfxEvent(vfxEvents, { ...ev, id: nextId(), createdAt: now }, now);
  };
  const pushFloat = (d: Omit<FloatingDamage, 'id' | 'createdAt'>): void => {
    floatingDamages = [...floatingDamages, { ...d, id: nextId(), createdAt: now }];
  };

  const heroActionLockRemaining = Math.max(0, s.heroActionLockRemaining - clampedRaw);
  const heroLocked = heroActionLockRemaining > 0;
  let heroAttackAcc = heroLocked ? s.heroAttackAcc : s.heroAttackAcc + dt;
  let enemyAttackAcc = s.enemyAttackAcc + dt;
  const heroInterval = 1 / Math.max(0.5, stats.aspd);

  const enemy = { ...s.enemy };
  let logs = s.logs;
  let lastAttackAt = s.lastAttackAt;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  let lastEnemyHitComboDir = s.lastEnemyHitComboDir;
  let heroComboStep = s.heroComboStep;
  let lastEnemyAttackAt = s.lastEnemyAttackAt;
  let lastEnemySkillAt = s.lastEnemySkillAt;
  let lastHeroHitAt = s.lastHeroHitAt;
  let lastShakeAt = s.lastShakeAt;
  let enemyAttackCount = s.enemyAttackCount;
  let activeEnemySkillName = now - s.activeEnemySkillAt < 1400 ? s.activeEnemySkillName : null;
  let activeEnemySkillAt = s.activeEnemySkillAt;

  // 1. Resolve visual-synced pending hero skill hits (Heavy Cleave 0.24s slam, Whirlwind follow-ups)
  const pendingSkillRes = resolvePendingSkillHits(s, enemy, stats, clampedRaw, now, lastShakeAt, vfxEvents, floatingDamages, logs);
  const pendingSkillHits = pendingSkillRes.remainingHits;
  lastEnemyHitAt = pendingSkillRes.lastEnemyHitAt;
  lastEnemyHitComboDir = pendingSkillRes.lastEnemyHitComboDir;
  lastShakeAt = pendingSkillRes.lastShakeAt;
  const pendingHitStop = pendingSkillRes.hitStopRemaining;
  vfxEvents = pendingSkillRes.vfxEvents;
  floatingDamages = pendingSkillRes.floatingDamages;
  logs = pendingSkillRes.logs;

  let enemyDied = enemy.hp <= 0;

  // 2. Resolve visual-synced pending enemy ranged projectiles/beams arriving at Hero
  let pendingEnemyHits = s.pendingEnemyHits;
  if (!enemyDied && pendingEnemyHits.length > 0) {
    const res = resolvePendingEnemyHits(s, heroHp, stats, clampedRaw, now, lastHeroHitAt, lastShakeAt, floatingDamages, logs);
    pendingEnemyHits = res.remainingHits;
    heroHp = res.heroHp;
    lastHeroHitAt = res.lastHeroHitAt;
    lastShakeAt = res.lastShakeAt;
    floatingDamages = res.floatingDamages;
    logs = res.logs;
    if (heroHp <= 0) {
      applyHeroDefeat(s, set, hero, res.fatalEnemyName ?? enemy.name, now, lastHeroHitAt, lastEnemyAttackAt, lastEnemySkillAt, vfxEvents, floatingDamages, logs);
      return;
    }
  }

  // 3. Auto-cast ready hero skill from equipped 3-slot bar (paused during action lock)
  if (!enemyDied && !heroLocked && s.autoCastSkills) {
    const preferredOrder: SkillId[] = ['war_cry', 'heavy_cleave', 'whirlwind'];
    for (const sid of preferredOrder) {
      if (s.equippedSkillSlots.includes(sid) && isSkillUnlocked(sid, hero.level) && skills[sid].cooldownRemaining <= 0) {
        set({
          skills,
          warCryRemaining,
          heroActionLockRemaining,
          heroWindupRatio: 0,
          pendingSkillHits,
          pendingEnemyHits,
          bossTimer: 0,
          party: [{ ...hero, hp: heroHp }],
          enemy,
          lastEnemyHitAt,
          lastEnemyHitComboDir,
          lastHeroHitAt,
          lastShakeAt,
          vfxEvents,
          floatingDamages,
          logs,
        });
        get().castSkill(sid, false);
        return;
      }
    }
  }

  // 4. Hero melee normal attack (strictly ZERO camera shake on normal attacks & crits!)
  if (!enemyDied && !heroLocked && heroAttackAcc >= heroInterval) {
    heroAttackAcc -= heroInterval;
    const isCrit = Math.random() < stats.critRate;
    const rawDmg = stats.atk * (0.92 + Math.random() * 0.16);
    const dmg = Math.max(1, Math.round(isCrit ? rawDmg * stats.critDmg : rawDmg));
    enemy.hp = Math.max(0, enemy.hp - dmg);

    heroComboStep = lastAttackAt === 0 ? 0 : heroComboStep === 0 ? 1 : 0;
    const comboDir: 1 | -1 = heroComboStep === 0 ? 1 : -1;
    lastAttackAt = now;
    lastEnemyHitAt = now;
    lastEnemyHitComboDir = comboDir;

    playSfx(isCrit ? 'crit' : 'slash', s.muted, s.biome);
    pushVfx({ type: 'slash', isCrit, comboDir });
    pushVfx({ type: 'enemy_hit', isCrit, comboDir });
    if (shouldTriggerClashSpark(now, lastEnemyAttackAt)) pushVfx({ type: 'clash_spark' });
    pushFloat({ amount: dmg, isCrit, isSkill: false });
    logs = pushLog(logs, 'combat', `羅德揮砍 ${enemy.name} 造成 ${dmg.toLocaleString()} 點${isCrit ? '暴擊' : ''}傷害`);

    if (enemy.hp <= 0) enemyDied = true;
  }

  // 5. Enemy melee strike OR enemy active skill (ranged skills use visual-sync travel delay)
  const skillCadence = enemy.tier === 'normal' ? 3 : 2;
  if (!enemyDied && enemyAttackAcc >= enemy.attackInterval) {
    enemyAttackAcc -= enemy.attackInterval;
    enemyAttackCount += 1;
    const useEnemySkill = enemyAttackCount % skillCadence === 0;
    const skillDef = ENEMY_SKILLS[enemy.id];
    const rawEnemyAtk = useEnemySkill ? enemy.atk * skillDef.multiplier : enemy.atk;
    const rangedDelay = useEnemySkill ? getEnemyRangedImpactDelay(enemy.id) : 0;
    lastEnemyAttackAt = now;

    if (useEnemySkill && rangedDelay > 0) {
      lastEnemySkillAt = now;
      activeEnemySkillName = `${enemy.name}・${skillDef.name}`;
      activeEnemySkillAt = now;
      playSfx('enemy_skill', s.muted, s.biome);
      pushVfx({ type: skillDef.vfxType, originY: getEnemyCastOriginY(enemy.id), color: skillDef.color });
      pendingEnemyHits = [
        ...pendingEnemyHits,
        { delayRemaining: rangedDelay, rawDamage: rawEnemyAtk, skillName: skillDef.name, enemyName: enemy.name },
      ];
    } else {
      const mitigated = computeMitigatedDamage(rawEnemyAtk, stats.def);
      heroHp = Math.max(0, heroHp - mitigated);
      lastHeroHitAt = now;

      if (useEnemySkill) {
        lastEnemySkillAt = now;
        if (now - lastShakeAt >= 600) lastShakeAt = now;
        activeEnemySkillName = `${enemy.name}・${skillDef.name}`;
        activeEnemySkillAt = now;
        playSfx('enemy_skill', s.muted, s.biome);
        pushVfx({ type: skillDef.vfxType, originY: getEnemyCastOriginY(enemy.id), color: skillDef.color });
        pushVfx({ type: 'dash_ring', originZ: -2.2, color: skillDef.color });
        pushFloat({ amount: mitigated, isCrit: true, isSkill: true, isHeroDamage: true, label: skillDef.name });
        logs = pushLog(logs, 'combat', `⚡ ${enemy.name} 施放【${skillDef.name}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`);
      } else {
        playSfx('slash', s.muted, s.biome);
        pushVfx({ type: 'enemy_strike' });
        pushFloat({ amount: mitigated, isCrit: false, isSkill: false, isHeroDamage: true });
      }

      if (shouldTriggerClashSpark(now, Math.max(lastAttackAt, lastEnemyHitAt))) pushVfx({ type: 'clash_spark' });

      if (heroHp <= 0) {
        applyHeroDefeat(s, set, hero, enemy.name, now, lastHeroHitAt, lastEnemyAttackAt, lastEnemySkillAt, vfxEvents, floatingDamages, logs);
        return;
      }
    }
  }

  // 6. Handle enemy defeat & stage/biome transition
  if (enemyDied) {
    playSfx('enemy_death', s.muted, s.biome);
    pushVfx({ type: 'enemy_death' });

    const goldGain = enemy.goldReward;
    const expGain = enemy.expReward;
    const matGain = enemy.tier === 'mega_boss' ? 12 : enemy.tier === 'major_boss' ? 4 : Math.random() < 0.35 ? 1 : 0;

    if (enemy.tier === 'normal') {
      pushFloat({ amount: goldGain, isCrit: false, isSkill: false, isKillCallout: true, label: '⚔️ 擊倒！' });
    } else {
      bossClearBanner = {
        id: nextId(),
        stage: s.stage,
        bossName: enemy.name,
        tier: enemy.tier,
        goldGain,
        expGain,
        createdAt: now,
        durationMs: enemy.tier === 'mega_boss' ? 2600 : 2100,
      };
    }

    let nextLevel = hero.level;
    let nextExp = hero.exp + expGain;
    let leveledUp = false;
    while (nextExp >= getExpToNextLevel(nextLevel)) {
      nextExp -= getExpToNextLevel(nextLevel);
      nextLevel += 1;
      leveledUp = true;
    }
    let equippedSkillSlots = s.equippedSkillSlots;
    if (leveledUp) {
      playSfx('level_up', s.muted, s.biome);
      logs = pushLog(logs, 'exp', `升級！羅德達到 Lv.${nextLevel}！（技能點 +${nextLevel - hero.level}）`);
      const unlockedRes = autoUnlockSkillsOnLevelUp(hero.level, nextLevel, equippedSkillSlots, logs);
      equippedSkillSlots = unlockedRes.equippedSkillSlots;
      logs = unlockedRes.logs;
    }

    const dropped = rollEquipmentDrop(s.stage, enemy.tier);
    let inventory = s.inventory;
    if (dropped) {
      inventory = [dropped, ...inventory].slice(0, 40);
      logs = pushLog(logs, 'loot', `獲得【${RARITY_META[dropped.rarity].label}】${dropped.name}（戰力 ${dropped.powerScore}）`);
    }
    logs = pushLog(
      logs,
      'loot',
      `擊敗 ${enemy.name}！+${goldGain.toLocaleString()} 金幣、+${expGain.toLocaleString()} 經驗${matGain > 0 ? `、+${matGain} 素材` : ''}`,
    );

    let nextStage = s.stage;
    let nextKills = s.killsInStage + 1;
    let clearedFinalBoss = s.clearedFinalBoss;
    let showVictoryModal: boolean = s.showVictoryModal;

    if (s.isFarmingFallback) {
      nextKills = nextKills % 5;
    } else if (enemy.tier !== 'normal') {
      if (s.stage === 150 && !clearedFinalBoss) {
        clearedFinalBoss = true;
        showVictoryModal = true;
        logs = pushLog(logs, 'system', '🎉 恭喜擊敗第 150 關終極大 Boss【永凍冰晶巨龍・極地之王】！通關達成！');
      }
      nextStage = s.stage + 1;
      nextKills = 0;
    } else if (nextKills >= 5) {
      nextStage = s.stage + 1;
      nextKills = 0;
    }

    const nextBiome = getBiomeForStage(nextStage);
    const nextWeather = getWeatherForStage(nextStage);
    const nextTier = getStageTier(nextStage);
    const nextEnemy = createEnemyForStage(nextStage, nextKills);
    const biomeChanged = nextBiome.id !== s.biome;
    const stageChanged = nextStage !== s.stage;
    const nextPhase: CombatPhase = biomeChanged ? 'biome_transition' : stageChanged ? 'walking' : 'respawning';
    const nextPhaseDuration = biomeChanged ? 2.9 : stageChanged ? 1.55 : 0.55;

    if (biomeChanged) logs = pushLog(logs, 'system', `🌍 傳送門啟動！正前往全新生態區：【${nextBiome.name}】`);
    if (nextTier !== 'normal' && stageChanged) {
      pushVfx({ type: 'boss_spawn' });
      logs = pushLog(
        logs,
        'system',
        nextTier === 'mega_boss'
          ? `👑 第 ${nextStage} 關【生態區終極大 Boss】${nextEnemy.name} 降臨！決死對決！`
          : `⚠️ 第 ${nextStage} 關【大 Boss】${nextEnemy.name} 現身！決死對決！`,
      );
    }

    const updatedHero: HeroState = { ...hero, level: nextLevel, exp: nextExp, hp: heroHp };
    const updatedStats = computeHeroStats(updatedHero, s.equipped, warCryRemaining > 0, s.skills.war_cry.level);
    updatedHero.hp =
      leveledUp || stageChanged ? updatedStats.maxHp : Math.min(updatedStats.maxHp, heroHp + updatedStats.maxHp * 0.08);

    set({
      stage: stageChanged ? s.stage : nextStage,
      maxStageReached: Math.max(s.maxStageReached, nextStage),
      biome: biomeChanged ? s.biome : nextBiome.id,
      zoneName: biomeChanged ? s.zoneName : nextBiome.name,
      weather: stageChanged ? s.weather : (s.weatherOverride ?? nextWeather),
      pendingStage: stageChanged ? nextStage : null,
      pendingEnemy: nextEnemy,
      pendingBiomeId: biomeChanged ? nextBiome.id : null,
      pendingBiomeName: biomeChanged ? nextBiome.name : null,
      pendingWeather: stageChanged ? nextWeather : null,
      killsInStage: nextKills,
      bossTimer: 0,
      clearedFinalBoss,
      showVictoryModal,
      bossClearBanner,
      enemy,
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
      gold: s.gold + goldGain,
      materials: s.materials + matGain,
      inventory,
      skills,
      equippedSkillSlots,
      warCryRemaining,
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

  // 7. Derive pre-emptive in-interval windup & telegraph ratios (ZERO DPS drift)
  const heroWindupWindow = Math.min(0.14, heroInterval * 0.3);
  const heroTimeToHit = Math.max(0, heroInterval - heroAttackAcc);
  const heroWindupRatio =
    !heroLocked && heroTimeToHit <= heroWindupWindow
      ? Math.max(0, Math.min(1, 1 - heroTimeToHit / Math.max(0.001, heroWindupWindow)))
      : 0;

  const nextIsSkill = (enemyAttackCount + 1) % skillCadence === 0;
  const telegraphWindow = nextIsSkill ? 0.65 : 0.45;
  const enemyTimeToHit = Math.max(0, enemy.attackInterval - enemyAttackAcc);
  const enemyTelegraphing = enemyTimeToHit <= telegraphWindow;
  const enemyTelegraphRatio = enemyTelegraphing
    ? Math.max(0, Math.min(1, 1 - enemyTimeToHit / telegraphWindow))
    : 0;
  const hitStopRemaining = Math.max(pendingHitStop, lastShakeAt === now ? 0.055 : 0);

  set({
    party: [{ ...hero, hp: heroHp }],
    enemy,
    enemyAttackCount,
    enemyNextIsSkill: nextIsSkill,
    enemyTelegraphing,
    enemyTelegraphRatio,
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
    skills,
    warCryRemaining,
    bossTimer: 0,
    heroAttackAcc,
    enemyAttackAcc,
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
