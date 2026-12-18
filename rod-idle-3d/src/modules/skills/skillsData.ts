import type { SkillDef, SkillId, SkillRuntime } from '../../shared/types';

export const SKILL_ORDER: SkillId[] = ['heavy_cleave', 'whirlwind', 'war_cry'];

export const SKILLS: Record<SkillId, SkillDef> = {
  heavy_cleave: {
    id: 'heavy_cleave',
    name: '重劈斬',
    description: '高舉大劍奮力劈下，造成 220% 攻擊力的金色巨型刀光傷害。',
    cooldown: 6,
    baseMultiplier: 2.2,
    perLevelMultiplier: 0.16,
  },
  whirlwind: {
    id: 'whirlwind',
    name: '旋風斬',
    description: '高速旋轉揮舞大劍，對敵人造成 3 段 110% 攻擊力的連擊傷害。',
    cooldown: 9,
    baseMultiplier: 1.1,
    perLevelMultiplier: 0.08,
  },
  war_cry: {
    id: 'war_cry',
    name: '戰吼',
    description: '發出震撼戰場的怒吼，8 秒內攻擊力 +45%（隨等級提升）、攻速 +25%。',
    cooldown: 16,
    baseMultiplier: 0.45,
    perLevelMultiplier: 0.025,
    buffDuration: 8,
  },
};

export const INITIAL_SKILLS: Record<SkillId, SkillRuntime> = {
  heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
  whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
  war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
};

export function getSkillUpgradeCost(skillLevel: number): number {
  const lv = Math.max(1, Math.floor(skillLevel));
  return Math.round(120 * Math.pow(1.45, lv - 1));
}
