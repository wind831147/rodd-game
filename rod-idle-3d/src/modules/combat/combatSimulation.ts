import type { CombatPhase, GameState, HeroState, SkillId, SkillRuntime } from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroRegen, computeMitigatedDamage } from '../health/healthMath';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { ENEMY_SKILLS, createEnemyForStage } from '../enemies/enemyData';
import { getBiomeForStage, getStageTier, getWeatherForStage } from '../world/worldData';
import { RARITY_META, rollEquipmentDrop } from '../equipment/equipmentData';
import { isSkillUnlocked } from '../skills/skillsData';
import { playSfx } from '../audio';
import {
  type CombatStoreSet,
  autoUnlockSkillsOnLevelUp,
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
  const now = performance.now();
  const clampedRaw = Math.min(rawDelta, 0.08);

  // Pause combat while Title Screen, Save Transfer, Offline Summary, or Victory modal is open
  if (s.showTitleScreen || s.showSaveModal || s.offlineSummary !== null || s.showVictoryModal) {
    return;
  }

  // Defeated screen: pause combat cleanly until player chooses Retreat or Retry!
  if (s.combatPhase === 'defeated') {
    const vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1100);
    const floatingDamages = s.floatingDamages.filter((d) => now - d.createdAt < 1000);
    if (vfxEvents.length !== s.vfxEvents.length || floatingDamages.length !== s.floatingDamages.length) {
      set({ vfxEvents, floatingDamages });
    }
    return;
  }

  // Hit-stop freeze-frame on crits/skills
  if (s.hitStopRemaining > 0) {
    set({ hitStopRemaining: Math.max(0, s.hitStopRemaining - clampedRaw) });
    return;
  }

  // Handle brief post-kill respawning pause within the same stage
  if (s.combatPhase === 'respawning') {
    stepRespawningPhase(s, set, clampedRaw, now);
    return;
  }

  // Handle A -> Portal -> B walking & biome_transition phases
  if (s.combatPhase === 'walking' || s.combatPhase === 'biome_transition') {
    stepWalkingTransitionPhase(s, set, clampedRaw, now);
    return;
  }

  const dt = clampedRaw * s.speed;
  const hero = s.party[0];
  const stats = computeHeroStats(
    hero,
    s.equipped,
    s.warCryRemaining > 0,
    s.skills.war_cry.level,
  );

  const warCryRemaining = Math.max(0, s.warCryRemaining - dt);
  const skills: Record<SkillId, SkillRuntime> = {
    heavy_cleave: {
      ...s.skills.heavy_cleave,
      cooldownRemaining: Math.max(0, s.skills.heavy_cleave.cooldownRemaining - dt),
    },
    whirlwind: {
      ...s.skills.whirlwind,
      cooldownRemaining: Math.max(0, s.skills.whirlwind.cooldownRemaining - dt),
    },
    war_cry: {
      ...s.skills.war_cry,
      cooldownRemaining: Math.max(0, s.skills.war_cry.cooldownRemaining - dt),
    },
  };

  let heroHp = computeHeroRegen(hero.hp, stats.maxHp, stats.regen, dt);

  // Boss battles are pure HP/survival RPG duels — bossTimer always remains 0
  const bossTimer = 0;

  let vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1200);
  let floatingDamages = s.floatingDamages.filter(
    (d) => now - d.createdAt < (d.isKillCallout ? 1350 : d.isSkillCallout ? 1150 : 1000),
  );
  let bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  const heroActionLockRemaining = Math.max(0, s.heroActionLockRemaining - clampedRaw);
  const heroLocked = heroActionLockRemaining > 0;

  let heroAttackAcc = heroLocked ? s.heroAttackAcc : s.heroAttackAcc + dt;
  let enemyAttackAcc = s.enemyAttackAcc + dt;
  const heroInterval = 1 / Math.max(0.5, stats.aspd);

  const enemy = { ...s.enemy };
  let logs = s.logs;
  let lastAttackAt = s.lastAttackAt;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  let lastEnemyAttackAt = s.lastEnemyAttackAt;
  let lastEnemySkillAt = s.lastEnemySkillAt;
  let lastHeroHitAt = s.lastHeroHitAt;
  let lastShakeAt = s.lastShakeAt;
  let enemyAttackCount = s.enemyAttackCount;
  let activeEnemySkillName =
    now - s.activeEnemySkillAt < 1400 ? s.activeEnemySkillName : null;
  let activeEnemySkillAt = s.activeEnemySkillAt;

  // Step delayed multi-hit skill ticks (e.g. Whirlwind 2nd & 3rd hits)
  const pendingRes = resolvePendingSkillHits(
    s,
    enemy,
    stats,
    dt,
    now,
    vfxEvents,
    floatingDamages,
    logs,
  );
  const pendingSkillHits = pendingRes.remainingHits;
  lastEnemyHitAt = pendingRes.lastEnemyHitAt;
  vfxEvents = pendingRes.vfxEvents;
  floatingDamages = pendingRes.floatingDamages;
  logs = pendingRes.logs;

  let enemyDied = enemy.hp <= 0;

  // Auto-cast ready hero skill from equipped 3-slot bar (paused during War Cry action lock)
  if (!enemyDied && !heroLocked && s.autoCastSkills) {
    const preferredOrder: SkillId[] = ['war_cry', 'heavy_cleave', 'whirlwind'];
    for (const sid of preferredOrder) {
      if (
        s.equippedSkillSlots.includes(sid) &&
        isSkillUnlocked(sid, hero.level) &&
        skills[sid].cooldownRemaining <= 0
      ) {
        set({
          skills,
          warCryRemaining,
          heroActionLockRemaining,
          pendingSkillHits,
          bossTimer: 0,
          party: [{ ...hero, hp: heroHp }],
          enemy,
          lastEnemyHitAt,
          vfxEvents,
          floatingDamages,
          logs,
        });
        get().castSkill(sid, false);
        return;
      }
    }
  }

  // Hero melee normal attack (paused during War Cry action lock; normal crits do NOT shake camera)
  if (!enemyDied && !heroLocked && heroAttackAcc >= heroInterval) {
    heroAttackAcc -= heroInterval;
    const isCrit = Math.random() < stats.critRate;
    const rawDmg = stats.atk * (0.92 + Math.random() * 0.16);
    const dmg = Math.max(1, Math.round(isCrit ? rawDmg * stats.critDmg : rawDmg));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    lastAttackAt = now;
    lastEnemyHitAt = now;

    playSfx(isCrit ? 'crit' : 'slash', s.muted, s.biome);
    vfxEvents = [
      ...vfxEvents,
      { id: nextId(), type: 'slash', isCrit, createdAt: now },
      { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
    ];
    floatingDamages = [
      ...floatingDamages,
      { id: nextId(), amount: dmg, isCrit, isSkill: false, createdAt: now },
    ];
    logs = pushLog(
      logs,
      'combat',
      `羅德揮砍 ${enemy.name} 造成 ${dmg.toLocaleString()} 點${isCrit ? '暴擊' : ''}傷害`,
    );

    if (enemy.hp <= 0) {
      enemyDied = true;
    }
  }

  // Enemy melee strike OR enemy active skill!
  const skillCadence = enemy.tier === 'normal' ? 3 : 2;
  if (!enemyDied && enemyAttackAcc >= enemy.attackInterval) {
    enemyAttackAcc -= enemy.attackInterval;
    enemyAttackCount += 1;
    const useEnemySkill = enemyAttackCount % skillCadence === 0;
    const skillDef = ENEMY_SKILLS[enemy.id];

    const rawEnemyAtk = useEnemySkill ? enemy.atk * skillDef.multiplier : enemy.atk;
    const mitigated = computeMitigatedDamage(rawEnemyAtk, stats.def);
    heroHp = Math.max(0, heroHp - mitigated);
    lastEnemyAttackAt = now;
    lastHeroHitAt = now;

    if (useEnemySkill) {
      lastEnemySkillAt = now;
      if (now - lastShakeAt >= 600) {
        lastShakeAt = now;
      }
      activeEnemySkillName = `${enemy.name}・${skillDef.name}`;
      activeEnemySkillAt = now;
      playSfx('enemy_skill', s.muted, s.biome);
      vfxEvents = [...vfxEvents, { id: nextId(), type: skillDef.vfxType, createdAt: now }];
      floatingDamages = [
        ...floatingDamages,
        {
          id: nextId(),
          amount: mitigated,
          isCrit: true,
          isSkill: true,
          isHeroDamage: true,
          label: skillDef.name,
          createdAt: now,
        },
      ];
      logs = pushLog(
        logs,
        'combat',
        `⚡ ${enemy.name} 施放【${skillDef.name}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`,
      );
    } else {
      playSfx('slash', s.muted, s.biome);
      vfxEvents = [...vfxEvents, { id: nextId(), type: 'enemy_strike', createdAt: now }];
      floatingDamages = [
        ...floatingDamages,
        {
          id: nextId(),
          amount: mitigated,
          isCrit: false,
          isSkill: false,
          isHeroDamage: true,
          createdAt: now,
        },
      ];
    }

    if (heroHp <= 0) {
      playSfx('enemy_death', s.muted, s.biome);
      set({
        party: [{ ...hero, hp: 0 }],
        combatPhase: 'defeated',
        defeatReason: 'hero_died',
        defeatEnemyName: enemy.name,
        bossTimer: 0,
        enemyTelegraphing: false,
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
        footstepAcc: 0,
        logs: pushLog(logs, 'system', `☠️ 羅德遭 ${enemy.name} 擊倒！請強化屬性或穿戴裝備後再戰。`),
      });
      return;
    }
  }

  // Handle enemy defeat
  if (enemyDied) {
    playSfx('enemy_death', s.muted, s.biome);
    vfxEvents = [...vfxEvents, { id: nextId(), type: 'enemy_death', createdAt: now }];

    const goldGain = enemy.goldReward;
    const expGain = enemy.expReward;
    const matGain =
      enemy.tier === 'mega_boss' ? 12 : enemy.tier === 'major_boss' ? 4 : Math.random() < 0.35 ? 1 : 0;

    if (enemy.tier === 'normal') {
      floatingDamages = [
        ...floatingDamages,
        {
          id: nextId(),
          amount: goldGain,
          isCrit: false,
          isSkill: false,
          isKillCallout: true,
          label: '⚔️ 擊倒！',
          createdAt: now,
        },
      ];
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
      const levelsGained = nextLevel - hero.level;
      playSfx('level_up', s.muted, s.biome);
      logs = pushLog(logs, 'exp', `升級！羅德達到 Lv.${nextLevel}！（技能點 +${levelsGained}）`);
      const unlockedRes = autoUnlockSkillsOnLevelUp(hero.level, nextLevel, equippedSkillSlots, logs);
      equippedSkillSlots = unlockedRes.equippedSkillSlots;
      logs = unlockedRes.logs;
    }

    const dropped = rollEquipmentDrop(s.stage, enemy.tier);
    let inventory = s.inventory;
    if (dropped) {
      inventory = [dropped, ...inventory].slice(0, 40);
      logs = pushLog(
        logs,
        'loot',
        `獲得【${RARITY_META[dropped.rarity].label}】${dropped.name}（戰力 ${dropped.powerScore}）`,
      );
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
    const nextPhase: CombatPhase = biomeChanged
      ? 'biome_transition'
      : stageChanged
        ? 'walking'
        : 'respawning';
    const nextPhaseDuration = biomeChanged ? 2.9 : stageChanged ? 1.55 : 0.55;

    if (biomeChanged) {
      logs = pushLog(logs, 'system', `🌍 傳送門啟動！正前往全新生態區：【${nextBiome.name}】`);
    }
    if (nextTier !== 'normal' && stageChanged) {
      vfxEvents = [...vfxEvents, { id: nextId(), type: 'boss_spawn', createdAt: now }];
      logs = pushLog(
        logs,
        'system',
        nextTier === 'mega_boss'
          ? `👑 第 ${nextStage} 關【生態區終極大 Boss】${nextEnemy.name} 降臨！決死對決！`
          : `⚠️ 第 ${nextStage} 關【大 Boss】${nextEnemy.name} 現身！決死對決！`,
      );
    }

    const updatedHero: HeroState = { ...hero, level: nextLevel, exp: nextExp, hp: heroHp };
    const updatedStats = computeHeroStats(
      updatedHero,
      s.equipped,
      warCryRemaining > 0,
      s.skills.war_cry.level,
    );
    updatedHero.hp =
      leveledUp || stageChanged
        ? updatedStats.maxHp
        : Math.min(updatedStats.maxHp, heroHp + updatedStats.maxHp * 0.08);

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
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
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

  const nextIsSkill = (enemyAttackCount + 1) % skillCadence === 0;
  const enemyTelegraphing = enemy.attackInterval - enemyAttackAcc <= (nextIsSkill ? 0.65 : 0.45);
  const hitStopRemaining = lastShakeAt === now ? 0.055 : 0;

  set({
    party: [{ ...hero, hp: heroHp }],
    enemy,
    enemyAttackCount,
    enemyNextIsSkill: nextIsSkill,
    enemyTelegraphing,
    activeEnemySkillName,
    activeEnemySkillAt,
    hitStopRemaining,
    heroActionLockRemaining,
    pendingSkillHits,
    bossClearBanner,
    skills,
    warCryRemaining,
    bossTimer,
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
