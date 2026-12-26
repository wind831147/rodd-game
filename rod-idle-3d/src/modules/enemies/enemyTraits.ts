import type { ActiveEnemy, EnemyTraitId } from '../../shared/types';
import { computeMitigatedDamage, getMitigationRatio } from '../health/healthMath';
import { getEarlyEliteTrait } from './earlyStages';
import { getStageTier } from '../world/worldData';

/** Boss traits start at S20 (S10 is the plain tutorial Boss) and cycle every 4 Bosses, past S150 too */
export const TRAIT_CYCLE: EnemyTraitId[] = ['armor', 'flurry', 'crush', 'regen'];
export const FIRST_TRAIT_BOSS_STAGE = 20;

export const FIRST_ELITE_STAGE = 15;
export const ELITE_HP_MULT = 1.8;
export const ELITE_ATK_MULT = 1.25;
export const ELITE_BONUS_MATERIALS = 3;

export const BOSS_ARMOR_HP_RATIO = 0.03;
export const ELITE_ARMOR_HP_RATIO = 0.02;
export const BOSS_REGEN_PER_SEC = 0.017;
export const ELITE_REGEN_PER_SEC = 0.015;

export const FLURRY_INTERVAL_MULT = 1 / 3;
export const FLURRY_ATK_MULT = 0.5;
export const FLURRY_RAW_SHARE = 0.2;
export const FLURRY_HERO_HP_SHARE = 0.07;
export const FLURRY_SKILL_HP_MULT = 2;
export const BOSS_FLURRY_CADENCE = 5;
export const ELITE_FLURRY_CADENCE = 6;

export const CRUSH_INTERVAL_MULT = 1.5;
export const CRUSH_ATK_MULT = 1.5;
export const CRUSH_NORMAL_DEF_SHARE = 0.5;
export const CRUSH_SKILL_DEF_SHARE = 0.2;
export const CRUSH_SKILL_RAW_MULT = 1.35;

const NORMAL_SKILL_CADENCE = 3;
const BOSS_SKILL_CADENCE = 2;

/** Simulation-calibrated Boss attack multipliers. V7.19: set again after war cry got weaker */
export const BOSS_ATK_MULT_BY_STAGE: Record<number, number> = {
  // V7.17: S10 used to end with 78% HP left, now about 50%
  10: 1.6,
  20: 1.48,
  30: 1.6,
  40: 1.36,
  50: 1.757,
  60: 2.027,
  70: 2.0,
  80: 1.47,
  90: 2.02,
  100: 1.776,
  110: 1.82,
  120: 1.42,
  130: 1.95,
  140: 1.789,
  150: 0.85,
};

/** Tunes each Boss fight towards 18-30s (S50/100/150: 28-45s); escorts are not affected */
export const BOSS_HP_MULT_BY_STAGE: Record<number, number> = {
  20: 0.77,
  30: 0.958,
  40: 0.982,
  50: 0.645,
  60: 0.704,
  70: 1.057,
  80: 0.847,
  90: 0.697,
  100: 0.599,
  110: 1.208,
  120: 1.132,
  130: 0.804,
  140: 0.61,
  150: 0.842,
};

/** UNCALIBRATED: endless Bosses (S160+) reuse each trait's last calibrated value; nobody has simulated them */
export const UNCALIBRATED_ENDLESS_BOSS_ATK_MULT: Record<EnemyTraitId, number> = {
  armor: 1.789,
  flurry: 0.85,
  crush: 1.42,
  regen: 1.95,
};
export const UNCALIBRATED_ENDLESS_BOSS_HP_MULT: Record<EnemyTraitId, number> = {
  armor: 0.61,
  flurry: 0.842,
  crush: 1.132,
  regen: 0.804,
};

/** 裂甲 takes away this share of Rock Armor and of Regeneration, on Bosses and elites alike */
export const SUNDER_REDUCTION = 0.6;

/**
 * V7.19: the weaker war cry made normal stages longer and more dangerous. From S20 to S40 their
 * enemies (elites too, escorts not) step down to 88% HP, which puts both back where they were.
 */
export function getNormalMobHpMult(stage: number): number {
  return 1 - 0.12 * Math.max(0, Math.min(1, (stage - 20) / 20));
}

export interface TraitMeta {
  id: EnemyTraitId;
  name: string;
  icon: string;
  bossEffect: string;
  eliteEffect: string;
}

export const TRAIT_META: Record<EnemyTraitId, TraitMeta> = {
  armor: {
    id: 'armor',
    name: '岩甲',
    icon: '🪨',
    bossEffect: '每擊傷害越低，被抵銷得越多',
    eliteEffect: '每擊傷害越低，被抵銷得越多',
  },
  flurry: {
    id: 'flurry',
    name: '裂傷',
    icon: '🩸',
    bossEffect: '出手極快，依你的最大生命造成傷害',
    eliteEffect: '出手極快，依你的最大生命造成傷害',
  },
  crush: {
    id: 'crush',
    name: '重擊',
    icon: '🔨',
    bossEffect: '出手慢但極痛，無視大半防禦',
    eliteEffect: '出手慢但極痛，無視大半防禦',
  },
  regen: {
    id: 'regen',
    name: '再生',
    icon: '💚',
    bossEffect: '每秒回復 1.7% 最大生命',
    eliteEffect: '每秒回復 1.5% 最大生命',
  },
};

export function getBossTrait(stage: number): EnemyTraitId | null {
  const safeStage = Math.max(1, Math.floor(stage));
  if (safeStage < FIRST_TRAIT_BOSS_STAGE || getStageTier(safeStage) === 'normal') return null;
  return TRAIT_CYCLE[((safeStage - FIRST_TRAIT_BOSS_STAGE) / 10) % TRAIT_CYCLE.length];
}

export function getBossAtkMultiplier(stage: number): number {
  const trait = getBossTrait(stage);
  const calibrated = BOSS_ATK_MULT_BY_STAGE[Math.floor(stage)];
  return calibrated ?? (trait ? UNCALIBRATED_ENDLESS_BOSS_ATK_MULT[trait] : 1);
}

export function getBossHpMultiplier(stage: number): number {
  const trait = getBossTrait(stage);
  if (!trait) return 1;
  return BOSS_HP_MULT_BY_STAGE[Math.floor(stage)] ?? UNCALIBRATED_ENDLESS_BOSS_HP_MULT[trait];
}

export function isEliteStage(stage: number): boolean {
  const safeStage = Math.floor(stage);
  if (getEarlyEliteTrait(safeStage)) return true;
  return safeStage >= FIRST_ELITE_STAGE && safeStage % 10 === 5;
}

/** From S15 on, elites preview the trait of the Boss waiting 5 stages later */
export function getEliteTrait(stage: number): EnemyTraitId | null {
  const early = getEarlyEliteTrait(Math.floor(stage));
  if (early) return early;
  return isEliteStage(stage) ? getBossTrait(Math.floor(stage) + 5) : null;
}

/** The Boss on this stage, or the next one ahead of it */
export function getUpcomingBossStage(stage: number): number {
  return Math.ceil(Math.max(1, Math.floor(stage)) / 10) * 10;
}

export function getTraitAtkMult(trait: EnemyTraitId | null): number {
  if (trait === 'flurry') return FLURRY_ATK_MULT;
  if (trait === 'crush') return CRUSH_ATK_MULT;
  return 1;
}

export function getTraitIntervalMult(trait: EnemyTraitId | null): number {
  if (trait === 'flurry') return FLURRY_INTERVAL_MULT;
  if (trait === 'crush') return CRUSH_INTERVAL_MULT;
  return 1;
}

/** Every n-th attack is a skill. The ONLY source for skill turn, "next is skill" and debuff cast index */
export function getEnemySkillCadence(enemy: Pick<ActiveEnemy, 'tier' | 'trait' | 'isElite'>): number {
  if (enemy.trait === 'flurry') return enemy.isElite ? ELITE_FLURRY_CADENCE : BOSS_FLURRY_CADENCE;
  return enemy.tier === 'normal' ? NORMAL_SKILL_CADENCE : BOSS_SKILL_CADENCE;
}

/** What 裂甲 leaves of Rock Armor and Regeneration */
function getSunderedShare(enemy: Pick<ActiveEnemy, 'sunderRemaining'>): number {
  return (enemy.sunderRemaining ?? 0) > 0 ? 1 - SUNDER_REDUCTION : 1;
}

/** Hero -> enemy: final damage of one hit after crit and AoE split, reduced by Rock Armor */
export function computeHitOnEnemy(
  damage: number,
  target: Pick<ActiveEnemy, 'trait' | 'isElite' | 'maxHp' | 'sunderRemaining'>,
  ignoresArmor = false,
): number {
  if (target.trait !== 'armor' || ignoresArmor) return Math.max(1, Math.round(damage));
  const armor =
    target.maxHp *
    (target.isElite ? ELITE_ARMOR_HP_RATIO : BOSS_ARMOR_HP_RATIO) *
    getSunderedShare(target);
  return Math.max(1, Math.round((damage * damage) / Math.max(1, damage + armor)));
}

/**
 * Enemy -> hero: shared by direct hits and delayed ranged hits. `raw` already includes the skill
 * multiplier. 不動壁壘 comes last, after armor and trait, and only against skills
 */
export function computeEnemyHitDamage(params: {
  raw: number;
  isSkill: boolean;
  trait?: EnemyTraitId | null;
  heroDef: number;
  heroMaxHp: number;
  bulwarkReduction?: number;
}): number {
  const { raw, isSkill, trait, heroDef, heroMaxHp, bulwarkReduction = 0 } = params;
  let damage: number;
  if (trait === 'flurry') {
    const hpShare = heroMaxHp * FLURRY_HERO_HP_SHARE * (isSkill ? FLURRY_SKILL_HP_MULT : 1);
    damage = Math.round(getMitigationRatio(raw, heroDef) * (raw * FLURRY_RAW_SHARE + hpShare));
  } else if (trait === 'crush') {
    damage = isSkill
      ? computeMitigatedDamage(raw * CRUSH_SKILL_RAW_MULT, heroDef * CRUSH_SKILL_DEF_SHARE)
      : computeMitigatedDamage(raw, heroDef * CRUSH_NORMAL_DEF_SHARE);
  } else {
    damage = computeMitigatedDamage(raw, heroDef);
  }
  return Math.max(1, isSkill ? Math.round(damage * (1 - bulwarkReduction)) : damage);
}

/** HP after `dt` seconds of combat time; only living enemies with Regeneration heal, never above max */
export function computeEnemyRegenHp(
  enemy: Pick<ActiveEnemy, 'hp' | 'maxHp' | 'trait' | 'isElite' | 'sunderRemaining'>,
  dt: number,
): number {
  if (enemy.trait !== 'regen' || enemy.hp <= 0) return enemy.hp;
  const rate = (enemy.isElite ? ELITE_REGEN_PER_SEC : BOSS_REGEN_PER_SEC) * getSunderedShare(enemy);
  return Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * rate * dt);
}

/**
 * Wind-up warning length. Capped by the attack interval so fast attackers (Flurry: 0.6-0.8s)
 * still show a gap between swings instead of glowing non-stop; other enemies keep 0.45s / 0.65s.
 */
export function getTelegraphWindow(attackInterval: number, nextIsSkill: boolean): number {
  return nextIsSkill ? Math.min(0.65, attackInterval * 0.7) : Math.min(0.45, attackInterval * 0.45);
}
