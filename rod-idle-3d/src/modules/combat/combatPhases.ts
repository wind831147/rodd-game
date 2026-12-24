import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroDebuffRuntime,
  HeroState,
  HeroStats,
  PendingEnemyHit,
  PendingSkillHit,
  SkillId,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeMitigatedDamage } from '../health/healthMath';
import { createEnemyWaveForStage, getStageWaveConfig } from '../enemies/enemyData';
import { SKILLS, SKILL_ORDER, isSkillUnlocked } from '../skills/skillsData';
import { playSfx } from '../audio';
import { DEBUFF_META, applyHeroDebuffs, formatDebuffLogMessage } from './combatDebuffs';
import { applyPackDamage, getHudMainEnemy, isWaveCleared } from './combatPack';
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

export function resolvePendingSkillHits(
  s: GameState,
  enemies: ActiveEnemy[],
  stats: HeroStats,
  clampedRaw: number,
  now: number,
  lastShakeAt: number,
  vfxEvents: CombatVfxEvent[],
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  enemies: ActiveEnemy[];
  remainingHits: PendingSkillHit[];
  lastEnemyHitAt: number;
  lastEnemyHitComboDir: 1 | -1;
  lastShakeAt: number;
  hitStopRemaining: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
} {
  if (s.pendingSkillHits.length === 0 || isWaveCleared(enemies)) {
    return {
      enemies,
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

  let curEnemies = enemies;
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
    if (isWaveCleared(curEnemies)) continue;

    const def = SKILLS[hit.skillId];
    const rt = s.skills[hit.skillId];
    const mult = def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier;
    const isHeavy = hit.skillId === 'heavy_cleave';
    const comboDir: 1 | -1 = isHeavy ? 1 : hit.hitIndex % 2 === 1 ? -1 : 1;

    const packRes = applyPackDamage({
      enemies: curEnemies,
      mode: isHeavy ? 'cleave_splash' : 'whirlwind_aoe',
      baseDamage: stats.atk * mult,
      critRate: Math.min(0.95, stats.critRate + 0.15),
      critDmg: stats.critDmg,
      isSkill: true,
      comboDir,
      now,
      vfxEvents: nextVfx,
      floatingDamages: nextFloats,
    });

    curEnemies = packRes.enemies;
    nextVfx = packRes.vfxEvents;
    nextFloats = packRes.floatingDamages;
    lastEnemyHitAt = now;
    lastEnemyHitComboDir = comboDir;

    if (isHeavy) {
      if (now - nextShakeAt >= 600) nextShakeAt = now;
      hitStopRemaining = Math.max(hitStopRemaining, 0.06);
      playSfx('skill_cleave', s.muted, s.biome);
      nextVfx = pushCappedVfxEvent(
        nextVfx,
        { id: nextId(), type: 'heavy_cleave', isCrit: true, comboDir, createdAt: now },
        now,
      );
      if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
        nextVfx = pushCappedVfxEvent(
          nextVfx,
          { id: nextId(), type: 'clash_spark', createdAt: now },
          now,
        );
      }
      nextLogs = pushLog(
        nextLogs,
        'skill',
        packRes.hitCount > 1
          ? `【${def.name}】重劈命中並濺射 ${packRes.hitCount} 名敵人，合計造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`
          : `【${def.name}】造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`,
      );
      continue;
    }

    playSfx('slash', s.muted, s.biome);
    if (hit.hitIndex === 2 || isWaveCleared(curEnemies)) {
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `【${def.name}】第 ${hit.hitIndex + 1} 段橫掃 ${packRes.hitCount} 名敵人，合計造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`,
      );
    }
  }

  return {
    enemies: curEnemies,
    remainingHits: isWaveCleared(curEnemies) ? [] : remainingHits,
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
  heroDebuffs: HeroDebuffRuntime[],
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
  heroDebuffs: HeroDebuffRuntime[];
  lastHeroHitAt: number;
  lastShakeAt: number;
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  fatalEnemyName: string | null;
} {
  if (s.pendingEnemyHits.length === 0) {
    return {
      remainingHits: [],
      heroHp,
      heroDebuffs,
      lastHeroHitAt,
      lastShakeAt,
      floatingDamages,
      logs,
      fatalEnemyName: null,
    };
  }

  let nextHp = heroHp;
  let nextDebuffs = heroDebuffs;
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
      {
        id: nextId(),
        amount: mitigated,
        isCrit: true,
        isSkill: true,
        isHeroDamage: true,
        label: hit.skillName,
        createdAt: now,
      },
    ];
    nextLogs = pushLog(
      nextLogs,
      'combat',
      `⚡ ${hit.enemyName} 施放【${hit.skillName}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`,
    );

    if (nextHp > 0 && hit.debuffs && hit.debuffs.length > 0) {
      const debRes = applyHeroDebuffs(nextDebuffs, hit.debuffs, hit.enemyName);
      nextDebuffs = debRes.next;
      if (debRes.applied.length > 0) {
        const labels = debRes.applied.map((d) => `${DEBUFF_META[d.id].icon} ${DEBUFF_META[d.id].name}！`);
        nextFloats = [
          ...nextFloats,
          {
            id: nextId(),
            amount: 0,
            isCrit: false,
            isSkill: false,
            isDebuffCallout: true,
            label: labels.join(' '),
            createdAt: now,
          },
        ];
        nextLogs = pushLog(
          nextLogs,
          'combat',
          formatDebuffLogMessage(
            hit.enemyName,
            debRes.applied.map((d) => d.id),
            debRes.applied.map((d) => d.duration),
          ),
        );
      }
    }

    if (nextHp <= 0 && !fatalEnemyName) fatalEnemyName = hit.enemyName;
  }

  return {
    remainingHits: nextHp <= 0 ? [] : remainingHits,
    heroHp: nextHp,
    heroDebuffs: nextDebuffs,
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

export function autoUnlockSkillsOnLevelUp(
  prevLevel: number,
  nextLevel: number,
  currentSlots: (SkillId | null)[],
  logs: BattleLogEntry[],
): { equippedSkillSlots: (SkillId | null)[]; logs: BattleLogEntry[] } {
  let nextLogs = logs;

  for (const id of SKILL_ORDER) {
    if (!isSkillUnlocked(id, prevLevel) && isSkillUnlocked(id, nextLevel)) {
      const def = SKILLS[id];
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `✨ 達到 Lv.${def.unlockLevel}！已可學習新技能【${def.name}】，請點擊下方「技能」學習並配置至技能欄。`,
      );
    }
  }

  return { equippedSkillSlots: [...currentSlots], logs: nextLogs };
}
