import type { FloatingDamage, GameSlice, SkillId, SkillRuntime } from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { playSfx } from '../audio';
import { INITIAL_SKILLS, SKILLS } from './skillsData';

export interface SkillsSlice {
  skills: Record<SkillId, SkillRuntime>;
  autoCastSkills: boolean;
  warCryRemaining: number;
  getAvailableSkillPoints: () => number;
  getTotalSpentSkillPoints: () => number;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  upgradeSkill: (skillId: SkillId) => void;
  resetSkills: () => void;
  toggleAutoCast: () => void;
}

export const createSkillsSlice: GameSlice<SkillsSlice> = (set, get) => ({
  skills: {
    heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
    whirlwind: { ...INITIAL_SKILLS.whirlwind },
    war_cry: { ...INITIAL_SKILLS.war_cry },
  },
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

  castSkill: (skillId, manual = true) => {
    const s = get();
    if (s.combatPhase !== 'fighting') return;
    const rt = s.skills[skillId];
    if (!rt || rt.cooldownRemaining > 0) return;

    const def = SKILLS[skillId];
    const now = performance.now();
    const hero = s.party[0];
    const stats = computeHeroStats(
      hero,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
    );
    const mult = def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier;

    const nextSkills: Record<SkillId, SkillRuntime> = {
      ...s.skills,
      [skillId]: { ...rt, cooldownRemaining: def.cooldown },
    };

    if (skillId === 'war_cry') {
      playSfx('skill_warcry', s.muted, s.biome);
      const duration = def.buffDuration ?? 8;
      const atkBonusPct = Math.round(mult * 100);
      set({
        skills: nextSkills,
        warCryRemaining: duration,
        lastSkillAt: now,
        lastSkillId: 'war_cry',
        vfxEvents: [...s.vfxEvents, { id: nextId(), type: 'war_cry', createdAt: now }],
        floatingDamages: [
          ...s.floatingDamages,
          {
            id: nextId(),
            amount: 0,
            isCrit: false,
            isSkill: true,
            isHeroDamage: true,
            label: `戰吼！ATK+${atkBonusPct}%`,
            createdAt: now,
          },
        ],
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
      let remainingHp = s.enemy.hp;
      let totalDmg = 0;
      let anyCrit = false;
      const newFloats: FloatingDamage[] = [];

      for (let h = 0; h < 3; h += 1) {
        const isCrit = Math.random() < Math.min(0.95, stats.critRate + 0.15);
        const hitDmg = Math.max(1, Math.round(stats.atk * mult * (isCrit ? stats.critDmg : 1)));
        remainingHp = Math.max(0, remainingHp - hitDmg);
        totalDmg += hitDmg;
        if (isCrit) anyCrit = true;
        newFloats.push({
          id: nextId(),
          amount: hitDmg,
          isCrit,
          isSkill: true,
          label: h === 0 ? def.name : undefined,
          createdAt: now,
        });
      }

      const nextEnemy = { ...s.enemy, hp: remainingHp };
      set({
        skills: nextSkills,
        enemy: nextEnemy,
        lastSkillAt: now,
        lastSkillId: skillId,
        lastEnemyHitAt: now,
        lastShakeAt: now,
        hitStopRemaining: 0.06,
        vfxEvents: [
          ...s.vfxEvents,
          { id: nextId(), type: skillId, isCrit: anyCrit, createdAt: now },
          { id: nextId(), type: 'enemy_hit', isCrit: anyCrit, createdAt: now },
        ],
        floatingDamages: [...s.floatingDamages, ...newFloats],
        logs: pushLog(
          s.logs,
          'skill',
          `${manual ? '[手動] ' : ''}施放【${def.name}】3 段連斬對 ${nextEnemy.name} 造成共 ${totalDmg.toLocaleString()} 點傷害！`,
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
      lastShakeAt: now,
      hitStopRemaining: 0.06,
      vfxEvents: [
        ...s.vfxEvents,
        { id: nextId(), type: skillId, isCrit, createdAt: now },
        { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
      ],
      floatingDamages: [
        ...s.floatingDamages,
        { id: nextId(), amount: dmg, isCrit, isSkill: true, label: def.name, createdAt: now },
      ],
      logs: pushLog(
        s.logs,
        'skill',
        `${manual ? '[手動] ' : ''}施放【${def.name}】對 ${nextEnemy.name} 造成 ${dmg.toLocaleString()} 點傷害！`,
      ),
    });
  },

  upgradeSkill: (skillId) => {
    const s = get();
    if (get().getAvailableSkillPoints() < 1) return;
    const rt = s.skills[skillId];
    if (!rt) return;

    playSfx('upgrade', s.muted, s.biome);
    set({
      skills: { ...s.skills, [skillId]: { ...rt, level: rt.level + 1 } },
      lastSavedAt: Date.now(),
    });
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
