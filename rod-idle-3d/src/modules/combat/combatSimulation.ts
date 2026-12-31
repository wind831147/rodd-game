import type {
  CombatVfxEvent,
  GameState,
  HeroState,
} from '../../shared/types';
import { getCombatNow } from '../../shared/devInspectClock';
import { nextId, pushLog } from '../../shared/format';
import { getActiveAffixes } from '../equipment/equipmentAffixes';
import { computeHeroRegen } from '../health/healthMath';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { playSfx } from '../audio';
import { showPoisonLoss, stepPoison, tickHeroDebuffs } from './combatDebuffs';
import { BASIC_ATTACK_MULT, mapSkills } from '../skills/skillsData';
import { getAppliedSkillVariant } from '../skills/skillSets';
import { stepAutoRetreat } from './autoRetreat';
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
import { buildWaveClearState } from './combatStageAdvance';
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

function runOneStep(set: CombatStoreSet, get: CombatStoreGet, clampedRaw: number): void {
  const s = get();
  const now = getCombatNow();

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
  const warCryVariant = getAppliedSkillVariant(s, 'war_cry');
  const stats = computeHeroStats(hero, s.equipped, warCryRemaining > 0, s.skills.war_cry.level, heroDebuffs, warCryVariant);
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

  // 1. Resolve visual-synced pending hero skill hits (Heavy Cleave splash, Whirlwind AoE follow-ups, Sunder, Thorns recoil)
  const pendingSkillRes = resolvePendingSkillHits(
    s, enemies, stats, heroHp, bulwarkRemaining, dt, now, lastShakeAt, vfxEvents, floatingDamages, logs,
  );
  enemies = pendingSkillRes.enemies;
  heroHp = pendingSkillRes.heroHp;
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
      stage: s.stage,
      activeAffixes: getActiveAffixes(s.equipped),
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
  const equipped = settle.equipped;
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
    set(
      buildWaveClearState({
        s, hero, heroHp, nextLevel, nextExp, leveledUp, equipped, inventory,
        nextGold, nextMaterials, skills, warCryRemaining, bulwarkRemaining,
        heroDebuffs, enemies, heroComboStep, lastEnemyHitComboDir,
        lastAttackAt, lastEnemyHitAt, lastEnemyAttackAt, lastEnemySkillAt,
        lastHeroHitAt, lastShakeAt, vfxEvents, floatingDamages, logs, bossClearBanner, now,
      }),
    );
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
    const lvStats = computeHeroStats(updatedHero, equipped, warCryRemaining > 0, s.skills.war_cry.level, heroDebuffs, warCryVariant);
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

export function stepCombatSimulation(
  set: CombatStoreSet,
  get: CombatStoreGet,
  rawDelta: number,
): void {
  const s = get();
  const clamped = Math.min(rawDelta, 0.08);
  if (s.combatPhase === 'fighting' && s.hitStopRemaining <= 0 && s.speed > 1 && clamped * s.speed > 0.055) {
    const steps = Math.ceil((clamped * s.speed) / 0.055);
    const sub = clamped / steps;
    for (let i = 0; i < steps; i += 1) {
      if (get().combatPhase !== 'fighting' || get().hitStopRemaining > 0) break;
      runOneStep(set, get, sub);
    }
    return;
  }
  runOneStep(set, get, clamped);
}
