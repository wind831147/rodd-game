import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroStats,
  PendingSkillHit,
  SkillId,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { createEnemyForStage } from '../enemies/enemyData';
import { SKILLS, SKILL_ORDER, isSkillUnlocked } from '../skills/skillsData';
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


export function resolvePendingSkillHits(
  s: GameState,
  enemy: ActiveEnemy,
  stats: HeroStats,
  dt: number,
  now: number,
  vfxEvents: CombatVfxEvent[],
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  remainingHits: PendingSkillHit[];
  lastEnemyHitAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
} {
  if (s.pendingSkillHits.length === 0 || enemy.hp <= 0) {
    return {
      remainingHits: [],
      lastEnemyHitAt: s.lastEnemyHitAt,
      vfxEvents,
      floatingDamages,
      logs,
    };
  }

  let nextVfx = vfxEvents;
  let nextFloats = floatingDamages;
  let nextLogs = logs;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  const remainingHits: PendingSkillHit[] = [];

  for (const hit of s.pendingSkillHits) {
    const nextDelay = hit.delayRemaining - dt;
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

    playSfx(isCrit ? 'crit' : 'slash', s.muted, s.biome);
    nextVfx = [...nextVfx, { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now }];
    nextFloats = [
      ...nextFloats,
      { id: nextId(), amount: dmg, isCrit, isSkill: true, createdAt: now },
    ];
    if (hit.hitIndex === 2 || enemy.hp <= 0) {
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `【${def.name}】第 ${hit.hitIndex + 1} 段斬擊命中 ${enemy.name}，造成 ${dmg.toLocaleString()} 點傷害！`,
      );
    }
  }

  return {
    remainingHits: enemy.hp <= 0 ? [] : remainingHits,
    lastEnemyHitAt,
    vfxEvents: nextVfx,
    floatingDamages: nextFloats,
    logs: nextLogs,
  };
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
        nextLogs = pushLog(
          nextLogs,
          'skill',
          `✨ 習得新技能【${def.name}】！已自動配置至第 ${emptyIdx + 1} 格技能欄。`,
        );
      } else {
        nextLogs = pushLog(
          nextLogs,
          'skill',
          `✨ 解鎖新技能【${def.name}】！可前往「技能」分頁配置使用。`,
        );
      }
    }
  }

  return { equippedSkillSlots: nextSlots, logs: nextLogs };
}
