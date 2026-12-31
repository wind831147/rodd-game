import type { ActiveEnemy, EnemyTraitId, EquipAffixId } from '../../shared/types';
import {
  DESERT_PIERCE_ARMOR_MULT,
  FOREST_BLIGHT_REGEN_MULT,
  MEGA_SEAL_DMG_TAKEN_MULT,
  MEGA_SEAL_ENEMY_ATK_MULT,
  RUINS_NULL_THORNS_MULT,
  SANCTUM_BREAKER_BERSERK_MULT,
  VOLCANO_WARD_SKILL_DMG_MULT,
} from '../equipment/equipmentAffixes';
import { computeMitigatedDamage, getMitigationRatio } from '../health/healthMath';
import { getEarlyEliteTrait } from './earlyStages';
import { getStageTier } from '../world/worldData';

/** Boss traits start at S20 (S10 is the plain tutorial Boss) and cycle every 4 Bosses through S150 */
export const TRAIT_CYCLE: EnemyTraitId[] = ['armor', 'flurry', 'crush', 'regen'];
export const FIRST_TRAIT_BOSS_STAGE = 20;
/** From S160 on, 2 new traits (thorns, berserk) join into a 6-trait cycle without altering S20-S150 */
export const LATE_TRAIT_START_STAGE = 160;
export const LATE_TRAIT_CYCLE: EnemyTraitId[] = ['thorns', 'armor', 'berserk', 'flurry', 'crush', 'regen'];

export const BOSS_THORNS_HP_SHARE = 0.058;
export const ELITE_THORNS_HP_SHARE = 0.035;
export const BOSS_BERSERK_MAX_ATK = 0.5;
export const BOSS_BERSERK_MAX_SPEED = 0.32;
export const ELITE_BERSERK_MAX_ATK = 0.32;
export const ELITE_BERSERK_MAX_SPEED = 0.2;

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
export const CRUSH_NORMAL_DEF_SHARE = 0.55;
export const CRUSH_SKILL_DEF_SHARE = 0.38;
export const CRUSH_SKILL_RAW_MULT = 1.42;

const NORMAL_SKILL_CADENCE = 3;
const BOSS_SKILL_CADENCE = 2;

/** Simulation-calibrated Boss attack multipliers (recalibrated for 15%-25% equipment share) */
export const BOSS_ATK_MULT_BY_STAGE: Record<number, number> = {
  // V7.17: S10 used to end with 78% HP left, now about 50%
  10: 1.6,
  20: 1.3,
  30: 1.4,
  40: 1.18,
  50: 1.54,
  60: 1.76,
  70: 1.56,
  80: 1.16,
  90: 1.62,
  100: 1.44,
  110: 1.38,
  120: 1.02,
  130: 1.48,
  140: 1.3,
  150: 0.66,
  160: 0.84,
  170: 0.7,
  180: 0.76,
  190: 0.64,
  200: 0.94,
  210: 0.98,
  220: 0.88,
  230: 0.8,
  240: 1.06,
  250: 1.42,
  260: 0.9,
  270: 0.92,
  280: 0.98,
  290: 0.98,
  300: 1.94,
};

/** Tunes each Boss fight towards 18-30s (S50/100/150/200/250/300: 24-50s) */
export const BOSS_HP_MULT_BY_STAGE: Record<number, number> = {
  20: 0.66,
  30: 0.82,
  40: 0.88,
  50: 0.56,
  60: 0.6,
  70: 0.9,
  80: 0.82,
  90: 0.64,
  100: 0.56,
  110: 1.1,
  120: 1.0,
  130: 0.7,
  140: 0.54,
  150: 0.64,
  160: 0.7,
  170: 0.54,
  180: 0.68,
  190: 0.68,
  200: 0.9,
  210: 0.56,
  220: 0.72,
  230: 0.48,
  240: 0.72,
  250: 0.5,
  260: 0.8,
  270: 0.52,
  280: 0.72,
  290: 0.5,
  300: 0.56,
};

/** Endless Bosses (beyond CAMPAIGN_MAX_STAGE) reuse each trait's calibrated endgame value */
export const UNCALIBRATED_ENDLESS_BOSS_ATK_MULT: Record<EnemyTraitId, number> = {
  armor: 0.98,
  flurry: 1.42,
  crush: 0.9,
  regen: 0.92,
  thorns: 0.98,
  berserk: 1.94,
};
export const UNCALIBRATED_ENDLESS_BOSS_HP_MULT: Record<EnemyTraitId, number> = {
  armor: 0.5,
  flurry: 0.66,
  crush: 0.8,
  regen: 0.52,
  thorns: 0.72,
  berserk: 0.68,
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
  thorns: {
    id: 'thorns',
    name: '荊棘',
    icon: '⚡',
    bossEffect: '以技能命中會反震傷害，裂甲與壁壘可減輕',
    eliteEffect: '以技能命中會反震傷害，裂甲與壁壘可減輕',
  },
  berserk: {
    id: 'berserk',
    name: '狂暴',
    icon: '🔥',
    bossEffect: '半血以下攻速與攻擊隨殘血線性飆升',
    eliteEffect: '半血以下攻速與攻擊隨殘血線性飆升',
  },
};

export function getBossTrait(stage: number): EnemyTraitId | null {
  const safeStage = Math.max(1, Math.floor(stage));
  if (safeStage < FIRST_TRAIT_BOSS_STAGE || getStageTier(safeStage) === 'normal') return null;
  if (safeStage >= LATE_TRAIT_START_STAGE) {
    return LATE_TRAIT_CYCLE[((safeStage - LATE_TRAIT_START_STAGE) / 10) % LATE_TRAIT_CYCLE.length];
  }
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

export interface HitOnEnemyContext {
  activeAffixes?: ReadonlySet<EquipAffixId>;
  sealActive?: boolean;
}

/** Hero -> enemy: final damage of one hit after crit and AoE split, reduced by Rock Armor and Mega Seal */
export function computeHitOnEnemy(
  damage: number,
  target: Pick<ActiveEnemy, 'trait' | 'isElite' | 'maxHp' | 'sunderRemaining'>,
  ignoresArmor = false,
  ctx?: HitOnEnemyContext,
): number {
  let result = damage;
  if (target.trait === 'armor' && !ignoresArmor) {
    const pierceMult = ctx?.activeAffixes?.has('desert_pierce') ? DESERT_PIERCE_ARMOR_MULT : 1;
    const armor =
      target.maxHp *
      (target.isElite ? ELITE_ARMOR_HP_RATIO : BOSS_ARMOR_HP_RATIO) *
      getSunderedShare(target) *
      pierceMult;
    result = (damage * damage) / Math.max(1, damage + armor);
  }
  if (ctx?.sealActive) {
    result *= MEGA_SEAL_DMG_TAKEN_MULT;
  }
  return Math.max(1, Math.round(result));
}

/**
 * Enemy -> hero: shared by direct hits and delayed ranged hits. `raw` already includes the skill
 * multiplier. Mega Seal scales raw ATK; 不動壁壘 and 鎮火鐵壁 come last, only against skills
 */
export function computeEnemyHitDamage(params: {
  raw: number;
  isSkill: boolean;
  trait?: EnemyTraitId | null;
  heroDef: number;
  heroMaxHp: number;
  bulwarkReduction?: number;
  activeAffixes?: ReadonlySet<EquipAffixId>;
  sealActive?: boolean;
}): number {
  const {
    isSkill,
    trait,
    heroDef,
    heroMaxHp,
    bulwarkReduction = 0,
    activeAffixes,
    sealActive = false,
  } = params;
  const raw = sealActive ? params.raw * MEGA_SEAL_ENEMY_ATK_MULT : params.raw;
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
  if (isSkill) {
    const wardMult = activeAffixes?.has('volcano_ward') ? VOLCANO_WARD_SKILL_DMG_MULT : 1;
    damage = Math.round(damage * (1 - bulwarkReduction) * wardMult);
  }
  return Math.max(1, damage);
}

/** HP after `dt` seconds of combat time; only living enemies with Regeneration heal, never above max */
export function computeEnemyRegenHp(
  enemy: Pick<ActiveEnemy, 'hp' | 'maxHp' | 'trait' | 'isElite' | 'sunderRemaining'>,
  dt: number,
  activeAffixes?: ReadonlySet<EquipAffixId>,
): number {
  if (enemy.trait !== 'regen' || enemy.hp <= 0) return enemy.hp;
  const blightMult = activeAffixes?.has('forest_blight') ? FOREST_BLIGHT_REGEN_MULT : 1;
  const rate =
    (enemy.isElite ? ELITE_REGEN_PER_SEC : BOSS_REGEN_PER_SEC) *
    getSunderedShare(enemy) *
    blightMult;
  return Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * rate * dt);
}

/** Non-lethal skill recoil against Thorns enemies; reduced by hero DEF, 裂甲, 不動壁壘 and 破咒星印 */
export function computeThornsRecoil(params: {
  target: Pick<ActiveEnemy, 'trait' | 'isElite' | 'atk' | 'sunderRemaining'>;
  isSkill: boolean;
  heroDef: number;
  heroMaxHp: number;
  bulwarkReduction?: number;
  activeAffixes?: ReadonlySet<EquipAffixId>;
}): number {
  const { target, isSkill, heroDef, heroMaxHp, bulwarkReduction = 0, activeAffixes } = params;
  if (!isSkill || target.trait !== 'thorns') return 0;
  const share = target.isElite ? ELITE_THORNS_HP_SHARE : BOSS_THORNS_HP_SHARE;
  const nullMult = activeAffixes?.has('ruins_null') ? RUINS_NULL_THORNS_MULT : 1;
  const raw =
    getMitigationRatio(target.atk, heroDef) *
    heroMaxHp *
    share *
    getSunderedShare(target) *
    (1 - bulwarkReduction) *
    nullMult;
  return Math.max(1, Math.round(raw));
}

/** Berserk ramps linearly from 50% HP down to 0% HP */
export function getBerserkFactor(
  enemy: Pick<ActiveEnemy, 'hp' | 'maxHp' | 'trait' | 'isElite'>,
  activeAffixes?: ReadonlySet<EquipAffixId>,
): { atkMult: number; speedMult: number } {
  if (enemy.trait !== 'berserk' || enemy.hp <= 0 || enemy.maxHp <= 0) {
    return { atkMult: 1, speedMult: 1 };
  }
  const hpRatio = enemy.hp / enemy.maxHp;
  if (hpRatio >= 0.5) return { atkMult: 1, speedMult: 1 };
  const ramp = Math.min(1, Math.max(0, (0.5 - hpRatio) / 0.5));
  const breakerMult = activeAffixes?.has('sanctum_breaker') ? SANCTUM_BREAKER_BERSERK_MULT : 1;
  const maxAtk = (enemy.isElite ? ELITE_BERSERK_MAX_ATK : BOSS_BERSERK_MAX_ATK) * breakerMult;
  const maxSpeed = enemy.isElite ? ELITE_BERSERK_MAX_SPEED : BOSS_BERSERK_MAX_SPEED;
  return {
    atkMult: 1 + maxAtk * ramp,
    speedMult: 1 + maxSpeed * ramp,
  };
}

/**
 * Wind-up warning length. Capped by the attack interval so fast attackers (Flurry: 0.6-0.8s)
 * still show a gap between swings instead of glowing non-stop; other enemies keep 0.45s / 0.65s.
 */
export function getTelegraphWindow(attackInterval: number, nextIsSkill: boolean): number {
  return nextIsSkill ? Math.min(0.65, attackInterval * 0.7) : Math.min(0.45, attackInterval * 0.45);
}
