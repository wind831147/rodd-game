import type { SkillDef, SkillId, SkillRuntime } from '../../shared/types';

export const SKILL_SLOT_COUNT = 3;
/** V7.24: raised basic attack base multiplier (+18%) to keep skill damage share in 40%-55% */
export const BASIC_ATTACK_MULT = 1.18;
export const BULWARK_MAX_LEVEL = 10;

export const SKILL_ORDER: SkillId[] = [
  'heavy_cleave',
  'whirlwind',
  'war_cry',
  'iron_bulwark',
  'sunder_thrust',
];

export const SKILLS: Record<SkillId, SkillDef> = {
  heavy_cleave: {
    id: 'heavy_cleave',
    name: '重劈斬',
    icon: './icons/skills/heavy_cleave.jpg',
    description: '高舉大劍奮力劈下，對主目標造成巨額傷害並對周圍敵人造成 45% 順劈濺射。',
    unlockLevel: 2,
    cooldown: 6,
    baseMultiplier: 2.05,
    perLevelMultiplier: 0.155,
  },
  whirlwind: {
    id: 'whirlwind',
    name: '旋風斬',
    icon: './icons/skills/whirlwind.jpg',
    description: '迴旋揮舞大劍，對全場所有敵人造成 3 段連擊刀氣（多目標溫和分攤：2隻75%/3隻60%）。',
    unlockLevel: 11,
    cooldown: 9,
    baseMultiplier: 1.04,
    perLevelMultiplier: 0.082,
  },
  // V7.19: was 45% +4.5% per level, which made it part of the best three against every trait
  war_cry: {
    id: 'war_cry',
    name: '戰吼',
    icon: './icons/skills/war_cry.jpg',
    description: '高舉大劍仰天咆哮，8 秒內提升攻擊力，並提升攻速 25%。',
    unlockLevel: 21,
    cooldown: 16,
    baseMultiplier: 0.3,
    perLevelMultiplier: 0.015,
    buffDuration: 8,
  },
  // 8s: a Crush Boss uses a skill every 6.6-6.9s; V7.24 caps at Lv.10 (55% -> 75%) to save skill points
  iron_bulwark: {
    id: 'iron_bulwark',
    name: '不動壁壘',
    icon: './icons/skills/iron_bulwark.jpg',
    description:
      '清除負面狀態，8 秒內減輕敵人的技能傷害（普攻不減，Lv.1 即 -55%、滿級 Lv.10 達 -75%）。沉默時也能放；自動施放會等 Boss 要出技能才舉盾。',
    unlockLevel: 26,
    cooldown: 11,
    baseMultiplier: 0.55,
    perLevelMultiplier: 0.0225,
    buffDuration: 8,
  },
  sunder_thrust: {
    id: 'sunder_thrust',
    name: '裂甲突刺',
    icon: './icons/skills/sunder_thrust.jpg',
    description:
      '無視護甲刺穿單一敵人，並讓牠裂甲 6 秒：護甲與再生回血減少 60%，對其他特性沒有額外效果。',
    unlockLevel: 31,
    cooldown: 7,
    baseMultiplier: 2.6,
    perLevelMultiplier: 0.2,
  },
};

const BULWARK_MAX_REDUCTION = 0.75;
export const SUNDER_DURATION = 6;

export function mapSkills<T>(value: (id: SkillId) => T): Record<SkillId, T> {
  return {
    heavy_cleave: value('heavy_cleave'),
    whirlwind: value('whirlwind'),
    war_cry: value('war_cry'),
    iron_bulwark: value('iron_bulwark'),
    sunder_thrust: value('sunder_thrust'),
  };
}

export function createFreshSkills(): Record<SkillId, SkillRuntime> {
  return mapSkills((id) => ({ id, level: 1, cooldownRemaining: 0 }));
}

/** Skill value at this level, before any limit */
export function getSkillMultiplier(id: SkillId, level: number): number {
  return SKILLS[id].baseMultiplier + (Math.max(1, level) - 1) * SKILLS[id].perLevelMultiplier;
}

/** Share of enemy SKILL damage the shield takes away; normal attacks always hit in full */
export function getBulwarkReduction(level: number): number {
  return Math.min(BULWARK_MAX_REDUCTION, getSkillMultiplier('iron_bulwark', level));
}

export function getSkillSummary(id: SkillId, level: number): string {
  const pct = Math.round(getSkillMultiplier(id, level) * 100);
  switch (id) {
    case 'war_cry':
      return `8 秒內攻擊力 +${pct}%、攻速 +25%`;
    case 'iron_bulwark':
      return `8 秒內技能傷害 -${Math.round(getBulwarkReduction(level) * 100)}%（最多 -75%）`;
    case 'whirlwind':
      return `目前倍率：3 段 × ${pct}% 攻擊力`;
    case 'sunder_thrust':
      return `目前倍率：${pct}% 攻擊力，無視護甲`;
    default:
      return `目前倍率：${pct}% 攻擊力`;
  }
}

export function isSkillUnlocked(skillId: SkillId, heroLevel: number): boolean {
  return heroLevel >= SKILLS[skillId].unlockLevel;
}

export function getUnlockedSkills(heroLevel: number): SkillId[] {
  return SKILL_ORDER.filter((id) => isSkillUnlocked(id, heroLevel));
}

export function getSkillMaxLevel(heroLevel: number): number {
  return 1 + Math.floor(Math.max(1, Math.floor(heroLevel)) / 2);
}

/** Per-skill level cap: iron_bulwark caps at Lv.10 so counter skills never starve main DPS skills */
export function getSkillCapForId(id: SkillId, heroLevel: number): number {
  const generalCap = getSkillMaxLevel(heroLevel);
  return id === 'iron_bulwark' ? Math.min(BULWARK_MAX_LEVEL, generalCap) : generalCap;
}
