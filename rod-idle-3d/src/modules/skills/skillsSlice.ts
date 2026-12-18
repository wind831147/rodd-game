import type { FloatingDamage, GameSlice, SkillId, SkillRuntime } from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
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
  equippedSkillSlots: (SkillId | null)[];
  autoCastSkills: boolean;
  warCryRemaining: number;
  getAvailableSkillPoints: () => number;
  getTotalSpentSkillPoints: () => number;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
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

  equipSkillToSlot: (skillId, slotIdx) => {
    const s = get();
    if (slotIdx < 0 || slotIdx >= SKILL_SLOT_COUNT) return;
    if (!isSkillUnlocked(skillId, s.party[0].level)) return;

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

    const hero = s.party[0];
    if (!isSkillUnlocked(skillId, hero.level)) return;
    if (!s.equippedSkillSlots.includes(skillId)) return;

    const rt = s.skills[skillId];
    if (!rt || rt.cooldownRemaining > 0) return;

    const def = SKILLS[skillId];
    const now = performance.now();
    const stats = computeHeroStats(
      hero,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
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
      set({
        skills: nextSkills,
        warCryRemaining: duration,
        heroActionLockRemaining: 0.65,
        lastSkillAt: now,
        lastSkillId: 'war_cry',
        lastShakeAt: nextShakeAt,
        vfxEvents: [...s.vfxEvents, { id: nextId(), type: 'war_cry', createdAt: now }],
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
      const isCrit = Math.random() < Math.min(0.95, stats.critRate + 0.15);
      const firstHitDmg = Math.max(1, Math.round(stats.atk * mult * (isCrit ? stats.critDmg : 1)));
      const nextEnemy = { ...s.enemy, hp: Math.max(0, s.enemy.hp - firstHitDmg) };
      const pendingHits =
        nextEnemy.hp > 0
          ? [
              ...s.pendingSkillHits,
              { skillId: 'whirlwind' as SkillId, delayRemaining: 0.34, hitIndex: 1 },
              { skillId: 'whirlwind' as SkillId, delayRemaining: 0.68, hitIndex: 2 },
            ]
          : s.pendingSkillHits;

      set({
        skills: nextSkills,
        enemy: nextEnemy,
        pendingSkillHits: pendingHits,
        lastSkillAt: now,
        lastSkillId: skillId,
        lastEnemyHitAt: now,
        lastShakeAt: nextShakeAt,
        hitStopRemaining: 0.05,
        vfxEvents: [
          ...s.vfxEvents,
          { id: nextId(), type: skillId, isCrit, createdAt: now },
          { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
        ],
        floatingDamages: [
          ...s.floatingDamages,
          calloutFloat,
          { id: nextId(), amount: firstHitDmg, isCrit, isSkill: true, createdAt: now },
        ],
        logs: pushLog(
          s.logs,
          'skill',
          `${manual ? '[手動] ' : ''}施放【${def.name}】迴旋 3 段斬擊（首擊 ${firstHitDmg.toLocaleString()} 點傷害）！`,
        ),
      });
      return;
    }

    playSfx('skill_cleave', s.muted, s.biome);
    const isCrit = Math.random() < Math.min(0.95, stats.critRate + 0.15);
    const dmg = Math.max(1, Math.round(stats.atk * mult * (isCrit ? stats.critDmg : 1)));
    const nextEnemy = { ...s.enemy, hp: Math.max(0, s.enemy.hp - dmg) };

    set({
      skills: nextSkills,
      enemy: nextEnemy,
      lastSkillAt: now,
      lastSkillId: skillId,
      lastEnemyHitAt: now,
      lastShakeAt: nextShakeAt,
      hitStopRemaining: 0.06,
      vfxEvents: [
        ...s.vfxEvents,
        { id: nextId(), type: skillId, isCrit, createdAt: now },
        { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
      ],
      floatingDamages: [
        ...s.floatingDamages,
        calloutFloat,
        { id: nextId(), amount: dmg, isCrit, isSkill: true, createdAt: now },
      ],
      logs: pushLog(
        s.logs,
        'skill',
        `${manual ? '[手動] ' : ''}施放【${def.name}】對 ${nextEnemy.name} 造成 ${dmg.toLocaleString()} 點傷害！`,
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
    set({
      skills: { ...s.skills, [skillId]: { ...rt, level: rt.level + steps } },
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
