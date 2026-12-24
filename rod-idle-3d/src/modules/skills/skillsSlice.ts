import type { FloatingDamage, GameSlice, SkillId, SkillRuntime } from '../../shared/types';
import { getCombatNow } from '../../shared/devInspectClock';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { pushCappedVfxEvent, shouldTriggerClashSpark } from '../combat/combatVfxQueue';
import { isHeroSilenced } from '../combat/combatDebuffs';
import { applyPackDamage, getHudMainEnemy, isWaveCleared } from '../combat/combatPack';
import { playSfx } from '../audio';
import {
  INITIAL_SKILLS,
  SKILLS,
  SKILL_SLOT_COUNT,
  getSkillMaxLevel,
  isSkillUnlocked,
} from './skillsData';

export interface SkillsSlice {
  skills: Record<SkillId, SkillRuntime>;
  learnedSkills: SkillId[];
  equippedSkillSlots: (SkillId | null)[];
  autoCastSkills: boolean;
  warCryRemaining: number;
  getAvailableSkillPoints: () => number;
  getTotalSpentSkillPoints: () => number;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  learnSkill: (skillId: SkillId) => boolean;
  equipSkillToSlot: (skillId: SkillId, slotIdx: number) => void;
  unequipSkillSlot: (slotIdx: number) => void;
  swapSkillSlots: (fromIdx: number, toIdx: number) => void;
  upgradeSkill: (skillId: SkillId) => void;
  upgradeSkillBulk: (skillId: SkillId, maxSteps: number) => number;
  resetSkills: () => void;
  toggleAutoCast: () => void;
}

export const createSkillsSlice: GameSlice<SkillsSlice> = (set, get) => ({
  skills: {
    heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
    whirlwind: { ...INITIAL_SKILLS.whirlwind },
    war_cry: { ...INITIAL_SKILLS.war_cry },
  },
  learnedSkills: [],
  equippedSkillSlots: [null, null, null],
  autoCastSkills: true,
  warCryRemaining: 0,

  getTotalSpentSkillPoints: () => {
    const { skills } = get();
    return (
      Math.max(0, skills.heavy_cleave.level - 1) +
      Math.max(0, skills.whirlwind.level - 1) +
      Math.max(0, skills.war_cry.level - 1)
    );
  },

  getAvailableSkillPoints: () => {
    const s = get();
    const totalEarned = Math.max(0, Math.floor(s.party[0].level) - 1);
    const spent = get().getTotalSpentSkillPoints();
    return Math.max(0, totalEarned - spent);
  },

  toggleAutoCast: () => {
    playSfx('button', get().muted, get().biome);
    set((s) => ({ autoCastSkills: !s.autoCastSkills }));
  },

  learnSkill: (skillId) => {
    const s = get();
    if (!isSkillUnlocked(skillId, s.party[0].level)) return false;
    if (s.learnedSkills.includes(skillId)) return false;

    const def = SKILLS[skillId];
    playSfx('level_up', s.muted, s.biome);
    set({
      learnedSkills: [...s.learnedSkills, skillId],
      logs: pushLog(
        s.logs,
        'skill',
        `📖 已學會新技能【${def.name}】！請拖曳或點擊放入上方「主動技能配置欄」即可在戰鬥中施放。`,
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },

  equipSkillToSlot: (skillId, slotIdx) => {
    const s = get();
    if (slotIdx < 0 || slotIdx >= SKILL_SLOT_COUNT) return;
    if (!isSkillUnlocked(skillId, s.party[0].level)) return;
    if (!s.learnedSkills.includes(skillId)) return;

    const next = [...s.equippedSkillSlots];
    const existingIdx = next.indexOf(skillId);
    if (existingIdx === slotIdx) return;

    if (existingIdx !== -1) {
      const displaced = next[slotIdx];
      next[slotIdx] = skillId;
      next[existingIdx] = displaced;
    } else {
      next[slotIdx] = skillId;
    }
    playSfx('button', s.muted, s.biome);
    set({ equippedSkillSlots: next, lastSavedAt: Date.now() });
  },

  unequipSkillSlot: (slotIdx) => {
    const s = get();
    if (slotIdx < 0 || slotIdx >= SKILL_SLOT_COUNT) return;
    if (s.equippedSkillSlots[slotIdx] === null) return;
    const next = [...s.equippedSkillSlots];
    next[slotIdx] = null;
    playSfx('button', s.muted, s.biome);
    set({ equippedSkillSlots: next, lastSavedAt: Date.now() });
  },

  swapSkillSlots: (fromIdx, toIdx) => {
    const s = get();
    if (
      fromIdx < 0 ||
      fromIdx >= SKILL_SLOT_COUNT ||
      toIdx < 0 ||
      toIdx >= SKILL_SLOT_COUNT ||
      fromIdx === toIdx
    ) {
      return;
    }
    const next = [...s.equippedSkillSlots];
    const tmp = next[fromIdx];
    next[fromIdx] = next[toIdx];
    next[toIdx] = tmp;
    playSfx('button', s.muted, s.biome);
    set({ equippedSkillSlots: next, lastSavedAt: Date.now() });
  },

  castSkill: (skillId, manual = true) => {
    const s = get();
    if (s.combatPhase !== 'fighting' || s.showTitleScreen) return;
    if (s.heroActionLockRemaining > 0) return;
    if (isHeroSilenced(s.heroDebuffs)) return;

    const hero = s.party[0];
    if (!isSkillUnlocked(skillId, hero.level)) return;
    if (!s.equippedSkillSlots.includes(skillId)) return;

    const rt = s.skills[skillId];
    if (!rt || rt.cooldownRemaining > 0) return;

    const def = SKILLS[skillId];
    const now = getCombatNow();
    const stats = computeHeroStats(
      hero,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
      s.heroDebuffs,
    );
    const mult = def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier;
    const nextShakeAt = now - s.lastShakeAt >= 600 ? now : s.lastShakeAt;

    const nextSkills: Record<SkillId, SkillRuntime> = {
      ...s.skills,
      [skillId]: { ...rt, cooldownRemaining: def.cooldown },
    };

    const calloutFloat: FloatingDamage = {
      id: nextId(),
      amount: 0,
      isCrit: false,
      isSkill: true,
      isSkillCallout: true,
      label: `${def.name}！`,
      createdAt: now,
    };

    if (skillId === 'war_cry') {
      playSfx('skill_warcry', s.muted, s.biome);
      const duration = def.buffDuration ?? 8;
      const atkBonusPct = Math.round(mult * 100);
      const nextVfx = pushCappedVfxEvent(
        s.vfxEvents,
        { id: nextId(), type: 'war_cry', createdAt: now },
        now,
      );
      set({
        skills: nextSkills,
        warCryRemaining: duration,
        heroActionLockRemaining: 0.65,
        heroWindupRatio: 0,
        lastSkillAt: now,
        lastSkillId: 'war_cry',
        lastShakeAt: nextShakeAt,
        vfxEvents: nextVfx,
        floatingDamages: [...s.floatingDamages, calloutFloat],
        logs: pushLog(
          s.logs,
          'skill',
          `${manual ? '[手動] ' : ''}施放【${def.name}】！攻擊力 +${atkBonusPct}%、攻速 +25%（${duration}秒）`,
        ),
      });
      return;
    }

    if (skillId === 'whirlwind') {
      playSfx('skill_whirlwind', s.muted, s.biome);
      const comboDir: 1 | -1 = 1;
      const baseEnemies = s.enemies.length > 0 ? s.enemies : [s.enemy];
      const packRes = applyPackDamage({
        enemies: baseEnemies,
        mode: 'whirlwind_aoe',
        baseDamage: stats.atk * mult,
        critRate: Math.min(0.95, stats.critRate + 0.15),
        critDmg: stats.critDmg,
        isSkill: true,
        comboDir,
        now,
        vfxEvents: s.vfxEvents,
        floatingDamages: [...s.floatingDamages, calloutFloat],
      });

      let nextVfx = pushCappedVfxEvent(
        packRes.vfxEvents,
        { id: nextId(), type: 'whirlwind', isCrit: packRes.hitCount > 1, createdAt: now },
        now,
      );
      if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
        nextVfx = pushCappedVfxEvent(
          nextVfx,
          { id: nextId(), type: 'clash_spark', createdAt: now },
          now,
        );
      }

      const waveAlive = !isWaveCleared(packRes.enemies);
      const pendingHits = waveAlive
        ? [
            ...s.pendingSkillHits,
            { skillId: 'whirlwind' as SkillId, delayRemaining: 0.34, hitIndex: 1 },
            { skillId: 'whirlwind' as SkillId, delayRemaining: 0.68, hitIndex: 2 },
          ]
        : s.pendingSkillHits;
      const nextMainEnemy = getHudMainEnemy(packRes.enemies) ?? s.enemy;

      set({
        skills: nextSkills,
        enemies: packRes.enemies,
        enemy: nextMainEnemy,
        pendingSkillHits: pendingHits,
        heroWindupRatio: 0,
        lastSkillAt: now,
        lastSkillId: skillId,
        lastEnemyHitAt: now,
        lastEnemyHitComboDir: comboDir,
        lastShakeAt: nextShakeAt,
        hitStopRemaining: 0.05,
        vfxEvents: nextVfx,
        floatingDamages: packRes.floatingDamages,
        logs: pushLog(
          s.logs,
          'skill',
          `${manual ? '[手動] ' : ''}施放【${def.name}】橫掃 ${packRes.hitCount} 名敵人（首擊合計 ${packRes.totalDmg.toLocaleString()} 點傷害）！`,
        ),
      });
      return;
    }

    // Heavy Cleave: immediate leap takeoff + ground dash ring, synced slam resolution at 0.24s!
    playSfx('slash', s.muted, s.biome);
    const nextVfx = pushCappedVfxEvent(
      s.vfxEvents,
      { id: nextId(), type: 'dash_ring', originZ: 2.2, color: '#fb923c', createdAt: now },
      now,
    );

    set({
      skills: nextSkills,
      heroActionLockRemaining: 0.28,
      heroWindupRatio: 0,
      pendingSkillHits: [
        ...s.pendingSkillHits,
        { skillId: 'heavy_cleave', delayRemaining: 0.24, hitIndex: 0 },
      ],
      lastSkillAt: now,
      lastSkillId: skillId,
      vfxEvents: nextVfx,
      floatingDamages: [...s.floatingDamages, calloutFloat],
      logs: pushLog(
        s.logs,
        'skill',
        `${manual ? '[手動] ' : ''}躍起施放【${def.name}】！`,
      ),
    });
  },

  upgradeSkill: (skillId) => {
    get().upgradeSkillBulk(skillId, 1);
  },

  upgradeSkillBulk: (skillId, maxSteps) => {
    const s = get();
    const heroLevel = s.party[0].level;
    if (!isSkillUnlocked(skillId, heroLevel)) return 0;
    const available = get().getAvailableSkillPoints();
    if (available < 1) return 0;
    const rt = s.skills[skillId];
    if (!rt) return 0;
    const cap = getSkillMaxLevel(heroLevel);
    const steps = Math.min(Math.max(1, Math.floor(maxSteps)), available, Math.max(0, cap - rt.level));
    if (steps <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    const nextLearned = s.learnedSkills.includes(skillId)
      ? s.learnedSkills
      : [...s.learnedSkills, skillId];
    set({
      skills: { ...s.skills, [skillId]: { ...rt, level: rt.level + steps } },
      learnedSkills: nextLearned,
      lastSavedAt: Date.now(),
    });
    return steps;
  },

  resetSkills: () => {
    const s = get();
    const spent = get().getTotalSpentSkillPoints();
    if (spent <= 0) return;

    playSfx('button', s.muted, s.biome);
    const totalEarned = Math.max(0, Math.floor(s.party[0].level) - 1);
    set({
      skills: {
        heavy_cleave: { ...s.skills.heavy_cleave, level: 1 },
        whirlwind: { ...s.skills.whirlwind, level: 1 },
        war_cry: { ...s.skills.war_cry, level: 1 },
      },
      logs: pushLog(
        s.logs,
        'skill',
        `🔄 免費重置技能完成！已返還全部技能點（目前可用：${totalEarned} 點）。`,
      ),
      lastSavedAt: Date.now(),
    });
  },
});
