import type { SkillId, SkillVariantChoice, SkillVariants } from '../../shared/types';

export const MASTERY_UNLOCK_LEVEL = 50;

export interface SkillMasteryBranch {
  id: SkillVariantChoice;
  name: string;
  summary: string;
}

export const SKILL_MASTERIES: Record<SkillId, Record<SkillVariantChoice, SkillMasteryBranch>> = {
  heavy_cleave: {
    a: { id: 'a', name: '寬域順劈', summary: '主目標 100%＋周圍 45% 順劈濺射' },
    b: { id: 'b', name: '重刃破勢', summary: '收束單體：主目標傷害 +22%，無濺射' },
  },
  whirlwind: {
    a: { id: 'a', name: '狂風掃蕩', summary: '3 段全體掃蕩（多目標溫和分攤）' },
    b: { id: 'b', name: '收束連斬', summary: '單體 3 段連斬，每段傷害 +18%' },
  },
  war_cry: {
    a: { id: 'a', name: '狂戰咆哮', summary: '8 秒滿額增攻＋攻速 +25%' },
    b: { id: 'b', name: '持久戰意', summary: '持續延長至 11 秒，增攻倍率 0.85×' },
  },
  iron_bulwark: {
    a: { id: 'a', name: '鋼鐵壁壘', summary: '55%→75% 技能減傷＋淨化負面' },
    b: { id: 'b', name: '堅守回春', summary: '技能減傷 -10%，施放立即回血 12%' },
  },
  sunder_thrust: {
    a: { id: 'a', name: '深層裂甲', summary: '無視護甲＋6 秒裂甲（減甲／回血 60%）' },
    b: { id: 'b', name: '穿心突刺', summary: '裂甲縮短為 4 秒，本招傷害 +25%' },
  },
  pommel_tremor: {
    a: { id: 'a', name: '震盪退條', summary: '退條 35%/Boss 25%＋5 秒緩速 25%' },
    b: { id: 'b', name: '重壓遲滯', summary: '退條 20%/Boss 15%＋7 秒緩速 32%' },
  },
  execution_cleave: {
    a: { id: 'a', name: '殘血處決', summary: '目標 ≤50% 血量觸發 1.65× 處決' },
    b: { id: 'b', name: '血怒收割', summary: '目標 ≤55% 血量 1.45× 處決＋回血 8%' },
  },
};

export function createDefaultVariants(): SkillVariants {
  return {
    heavy_cleave: 'a',
    whirlwind: 'a',
    war_cry: 'a',
    iron_bulwark: 'a',
    sunder_thrust: 'a',
    pommel_tremor: 'a',
    execution_cleave: 'a',
  };
}

export function isMasteryUnlocked(heroLevel: number): boolean {
  return heroLevel >= MASTERY_UNLOCK_LEVEL;
}

export function getActiveVariant(
  variants: Partial<SkillVariants> | undefined,
  skillId: SkillId,
  heroLevel: number,
): SkillVariantChoice {
  if (!isMasteryUnlocked(heroLevel)) return 'a';
  return variants?.[skillId] === 'b' ? 'b' : 'a';
}

export function getHeavyCleaveParams(variant: SkillVariantChoice): {
  mode: 'cleave_splash' | 'single';
  dmgScale: number;
} {
  return variant === 'b' ? { mode: 'single', dmgScale: 1.22 } : { mode: 'cleave_splash', dmgScale: 1 };
}

export function getWhirlwindParams(variant: SkillVariantChoice): {
  mode: 'whirlwind_aoe' | 'single';
  dmgScale: number;
} {
  return variant === 'b' ? { mode: 'single', dmgScale: 1.18 } : { mode: 'whirlwind_aoe', dmgScale: 1 };
}

export function getWarCryParams(variant: SkillVariantChoice): {
  duration: number;
  atkBonusScale: number;
} {
  return variant === 'b' ? { duration: 11, atkBonusScale: 0.85 } : { duration: 8, atkBonusScale: 1 };
}

export function getBulwarkParams(variant: SkillVariantChoice): {
  reductionPenalty: number;
  healPct: number;
} {
  return variant === 'b' ? { reductionPenalty: 0.1, healPct: 0.12 } : { reductionPenalty: 0, healPct: 0 };
}

export function getSunderParams(variant: SkillVariantChoice): {
  duration: number;
  dmgScale: number;
} {
  return variant === 'b' ? { duration: 4, dmgScale: 1.25 } : { duration: 6, dmgScale: 1 };
}

export function getPommelTremorParams(variant: SkillVariantChoice): {
  normalPushback: number;
  bossPushback: number;
  slowDuration: number;
  slowRatio: number;
} {
  return variant === 'b'
    ? { normalPushback: 0.2, bossPushback: 0.15, slowDuration: 7, slowRatio: 0.32 }
    : { normalPushback: 0.35, bossPushback: 0.25, slowDuration: 5, slowRatio: 0.25 };
}

export function getExecutionCleaveParams(variant: SkillVariantChoice): {
  hpThreshold: number;
  executeMult: number;
  healPct: number;
} {
  return variant === 'b'
    ? { hpThreshold: 0.55, executeMult: 1.45, healPct: 0.08 }
    : { hpThreshold: 0.5, executeMult: 1.65, healPct: 0 };
}
