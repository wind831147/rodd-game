import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroState,
  HeroStats,
  PendingEnemyHit,
  PendingSkillHit,
  SkillId,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeMitigatedDamage } from '../health/healthMath';
import { createEnemyForStage } from '../enemies/enemyData';
import { SKILLS, SKILL_ORDER, isSkillUnlocked } from '../skills/skillsData';
import { playSfx } from '../audio';
import { pruneVfxEvents, pushCappedVfxEvent, shouldTriggerClashSpark } from './combatVfxQueue';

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
  const floatingDamages = s.floatingDamages.filter((d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000));
  const bossClearBanner =
    s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
      ? s.bossClearBanner
      : null;

  if (nextTimer <= 0) {
    const arrivedEnemy = s.pendingEnemy ?? createEnemyForStage(s.stage, s.killsInStage);
    playSfx(arrivedEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, arrivedEnemy.biome);
    set({
      combatPhase: 'fighting',
      phaseTimer: 0,
      enemy: arrivedEnemy,
      pendingEnemy: null,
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
  const floatingDamages = s.floatingDamages.filter((d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000));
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
    vfxEvents = pushCappedVfxEvent(vfxEvents, { id: nextId(), type: 'portal_flash', createdAt: now }, now);
    if (s.pendingStage !== null) stage = s.pendingStage;
    if (s.pendingEnemy !== null) enemy = s.pendingEnemy;
    if (s.pendingBiomeId) biome = s.pendingBiomeId;
    if (s.pendingBiomeName) zoneName = s.pendingBiomeName;
    if (s.pendingWeather) weather = s.weatherOverride ?? s.pendingWeather;
  }

  if (nextTimer <= 0) {
    const arrivedEnemy = s.pendingEnemy ?? enemy;
    const arrivedBiome = s.pendingBiomeId ?? biome;
    playSfx(arrivedEnemy.tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, arrivedBiome);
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

export function resolvePendingSkillHits(
  s: GameState,
  enemy: ActiveEnemy,
  stats: HeroStats,
  clampedRaw: number,
  now: number,
  lastShakeAt: number,
  vfxEvents: CombatVfxEvent[],
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  remainingHits: PendingSkillHit[];
  lastEnemyHitAt: number;
  lastEnemyHitComboDir: 1 | -1;
  lastShakeAt: number;
  hitStopRemaining: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
} {
  if (s.pendingSkillHits.length === 0 || enemy.hp <= 0) {
    return {
      remainingHits: [],
      lastEnemyHitAt: s.lastEnemyHitAt,
      lastEnemyHitComboDir: s.lastEnemyHitComboDir,
      lastShakeAt,
      hitStopRemaining: 0,
      vfxEvents,
      floatingDamages,
      logs,
    };
  }

  let nextVfx = vfxEvents;
  let nextFloats = floatingDamages;
  let nextLogs = logs;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  let lastEnemyHitComboDir = s.lastEnemyHitComboDir;
  let nextShakeAt = lastShakeAt;
  let hitStopRemaining = 0;
  const remainingHits: PendingSkillHit[] = [];

  for (const hit of s.pendingSkillHits) {
    const nextDelay = hit.delayRemaining - clampedRaw;
    if (nextDelay > 0) {
      remainingHits.push({ ...hit, delayRemaining: nextDelay });
      continue;
    }
    if (enemy.hp <= 0) continue;

    const def = SKILLS[hit.skillId];
    const rt = s.skills[hit.skillId];
    const mult = def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier;
    const isCrit = Math.random() < Math.min(0.95, stats.critRate + 0.15);
    const dmg = Math.max(1, Math.round(stats.atk * mult * (isCrit ? stats.critDmg : 1)));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    lastEnemyHitAt = now;

    if (hit.skillId === 'heavy_cleave') {
      const comboDir: 1 | -1 = 1;
      lastEnemyHitComboDir = comboDir;
      if (now - nextShakeAt >= 600) nextShakeAt = now;
      hitStopRemaining = Math.max(hitStopRemaining, 0.06);
      playSfx('skill_cleave', s.muted, s.biome);
      nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'heavy_cleave', isCrit, comboDir, createdAt: now }, now);
      nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'enemy_hit', isCrit, comboDir, createdAt: now }, now);
      if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
        nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'clash_spark', createdAt: now }, now);
      }
      nextFloats = [...nextFloats, { id: nextId(), amount: dmg, isCrit, isSkill: true, createdAt: now }];
      nextLogs = pushLog(nextLogs, 'skill', `【${def.name}】對 ${enemy.name} 造成 ${dmg.toLocaleString()} 點${isCrit ? '暴擊' : ''}傷害！`);
      continue;
    }

    const comboDir: 1 | -1 = hit.hitIndex % 2 === 1 ? -1 : 1;
    lastEnemyHitComboDir = comboDir;
    playSfx(isCrit ? 'crit' : 'slash', s.muted, s.biome);
    nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'enemy_hit', isCrit, comboDir, createdAt: now }, now);
    nextFloats = [...nextFloats, { id: nextId(), amount: dmg, isCrit, isSkill: true, createdAt: now }];
    if (hit.hitIndex === 2 || enemy.hp <= 0) {
      nextLogs = pushLog(nextLogs, 'skill', `【${def.name}】第 ${hit.hitIndex + 1} 段斬擊命中 ${enemy.name}，造成 ${dmg.toLocaleString()} 點傷害！`);
    }
  }

  return {
    remainingHits: enemy.hp <= 0 ? [] : remainingHits,
    lastEnemyHitAt,
    lastEnemyHitComboDir,
    lastShakeAt: nextShakeAt,
    hitStopRemaining,
    vfxEvents: nextVfx,
    floatingDamages: nextFloats,
    logs: nextLogs,
  };
}

export function resolvePendingEnemyHits(
  s: GameState,
  heroHp: number,
  stats: HeroStats,
  clampedRaw: number,
  now: number,
  lastHeroHitAt: number,
  lastShakeAt: number,
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  remainingHits: PendingEnemyHit[];
  heroHp: number;
  lastHeroHitAt: number;
  lastShakeAt: number;
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  fatalEnemyName: string | null;
} {
  if (s.pendingEnemyHits.length === 0) {
    return { remainingHits: [], heroHp, lastHeroHitAt, lastShakeAt, floatingDamages, logs, fatalEnemyName: null };
  }

  let nextHp = heroHp;
  let nextHeroHitAt = lastHeroHitAt;
  let nextShakeAt = lastShakeAt;
  let nextFloats = floatingDamages;
  let nextLogs = logs;
  let fatalEnemyName: string | null = null;
  const remainingHits: PendingEnemyHit[] = [];

  for (const hit of s.pendingEnemyHits) {
    const nextDelay = hit.delayRemaining - clampedRaw;
    if (nextDelay > 0) {
      remainingHits.push({ ...hit, delayRemaining: nextDelay });
      continue;
    }
    if (nextHp <= 0) continue;

    const mitigated = computeMitigatedDamage(hit.rawDamage, stats.def);
    nextHp = Math.max(0, nextHp - mitigated);
    nextHeroHitAt = now;
    if (now - nextShakeAt >= 600) nextShakeAt = now;
    playSfx('slash', s.muted, s.biome);
    nextFloats = [
      ...nextFloats,
      { id: nextId(), amount: mitigated, isCrit: true, isSkill: true, isHeroDamage: true, label: hit.skillName, createdAt: now },
    ];
    nextLogs = pushLog(nextLogs, 'combat', `⚡ ${hit.enemyName} 施放【${hit.skillName}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`);
    if (nextHp <= 0 && !fatalEnemyName) fatalEnemyName = hit.enemyName;
  }

  return {
    remainingHits: nextHp <= 0 ? [] : remainingHits,
    heroHp: nextHp,
    lastHeroHitAt: nextHeroHitAt,
    lastShakeAt: nextShakeAt,
    floatingDamages: nextFloats,
    logs: nextLogs,
    fatalEnemyName,
  };
}

export function applyHeroDefeat(
  s: GameState,
  set: CombatStoreSet,
  hero: HeroState,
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
  set({
    party: [{ ...hero, hp: 0 }],
    combatPhase: 'defeated',
    defeatReason: 'hero_died',
    defeatEnemyName: killerName,
    bossTimer: 0,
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

export function autoUnlockSkillsOnLevelUp(
  prevLevel: number,
  nextLevel: number,
  currentSlots: (SkillId | null)[],
  logs: BattleLogEntry[],
): { equippedSkillSlots: (SkillId | null)[]; logs: BattleLogEntry[] } {
  const nextSlots = [...currentSlots];
  let nextLogs = logs;

  for (const id of SKILL_ORDER) {
    if (!isSkillUnlocked(id, prevLevel) && isSkillUnlocked(id, nextLevel)) {
      const def = SKILLS[id];
      const emptyIdx = nextSlots.indexOf(null);
      if (emptyIdx !== -1 && !nextSlots.includes(id)) {
        nextSlots[emptyIdx] = id;
        nextLogs = pushLog(nextLogs, 'skill', `✨ 習得新技能【${def.name}】！已自動配置至第 ${emptyIdx + 1} 格技能欄。`);
      } else {
        nextLogs = pushLog(nextLogs, 'skill', `✨ 解鎖新技能【${def.name}】！可前往「技能」分頁配置使用。`);
      }
    }
  }

  return { equippedSkillSlots: nextSlots, logs: nextLogs };
}
