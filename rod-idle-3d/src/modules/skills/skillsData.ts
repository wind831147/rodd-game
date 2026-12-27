import type { SkillDef, SkillId, SkillRuntime, SkillVariantChoice } from '../../shared/types';
import {
  getBulwarkParams,
  getExecutionCleaveParams,
  getHeavyCleaveParams,
  getPommelTremorParams,
  getSunderParams,
  getWarCryParams,
  getWhirlwindParams,
} from './skillMasteries';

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
  'pommel_tremor',
  'execution_cleave',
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
  pommel_tremor: {
    id: 'pommel_tremor',
    name: '震地柄擊',
    icon: './icons/skills/pommel_tremor.jpg',
    description:
      '重劍劍柄重砸地面，對全場敵人造成範圍衝擊，擊退敵方攻速進度條（普通 35%／Boss 25%）並施加 5 秒 25% 緩速。',
    unlockLevel: 45,
    cooldown: 10,
    baseMultiplier: 1.8,
    perLevelMultiplier: 0.14,
  },
  execution_cleave: {
    id: 'execution_cleave',
    name: '蓄力處決斬',
    icon: './icons/skills/execution_cleave.jpg',
    description:
      '沉重單體處決重斬，優先鎖定存活 Boss；當目標剩餘生命 ≤ 50% 時額外觸發 1.65× 處決增傷。',
    unlockLevel: 60,
    cooldown: 8,
    baseMultiplier: 3.2,
    perLevelMultiplier: 0.24,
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
    pommel_tremor: value('pommel_tremor'),
    execution_cleave: value('execution_cleave'),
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
export function getBulwarkReduction(level: number, variant: SkillVariantChoice = 'a'): number {
  const base = Math.min(BULWARK_MAX_REDUCTION, getSkillMultiplier('iron_bulwark', level));
  return Math.max(0, base - getBulwarkParams(variant).reductionPenalty);
}

export function getSkillSummary(id: SkillId, level: number, variant: SkillVariantChoice = 'a'): string {
  const baseMult = getSkillMultiplier(id, level);
  switch (id) {
    case 'heavy_cleave': {
      const p = getHeavyCleaveParams(variant);
      const pct = Math.round(baseMult * p.dmgScale * 100);
      return variant === 'b' ? `目前倍率：單體 ${pct}% 攻擊力（無濺射）` : `目前倍率：${pct}% 攻擊力`;
    }
    case 'war_cry': {
      const p = getWarCryParams(variant);
      const pct = Math.round(baseMult * p.atkBonusScale * 100);
      return `${p.duration} 秒內攻擊力 +${pct}%、攻速 +25%`;
    }
    case 'iron_bulwark': {
      const red = Math.round(getBulwarkReduction(level, variant) * 100);
      const heal = Math.round(getBulwarkParams(variant).healPct * 100);
      return heal > 0
        ? `8 秒內技能傷害 -${red}%，施放回血 ${heal}%`
        : `8 秒內技能傷害 -${red}%（最多 -75%）`;
    }
    case 'whirlwind': {
      const p = getWhirlwindParams(variant);
      const pct = Math.round(baseMult * p.dmgScale * 100);
      return variant === 'b' ? `目前倍率：單體 3 段 × ${pct}% 攻擊力` : `目前倍率：3 段 × ${pct}% 攻擊力`;
    }
    case 'sunder_thrust': {
      const p = getSunderParams(variant);
      const pct = Math.round(baseMult * p.dmgScale * 100);
      return `目前倍率：${pct}% 攻擊力，無視護甲＋裂甲 ${p.duration} 秒`;
    }
    case 'pommel_tremor': {
      const p = getPommelTremorParams(variant);
      const pct = Math.round(baseMult * 100);
      return `目前倍率：全場 ${pct}%，退條 ${Math.round(p.normalPushback * 100)}%/${Math.round(p.bossPushback * 100)}%＋緩速 ${p.slowDuration}s`;
    }
    case 'execution_cleave': {
      const p = getExecutionCleaveParams(variant);
      const pct = Math.round(baseMult * 100);
      const healText = p.healPct > 0 ? `＋回血 ${Math.round(p.healPct * 100)}%` : '';
      return `目前倍率：${pct}%（≤${Math.round(p.hpThreshold * 100)}% 血量 ${p.executeMult}× 處決${healText}）`;
    }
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
