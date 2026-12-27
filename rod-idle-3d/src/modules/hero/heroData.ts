import type {
  EquipSlot,
  EquipmentItem,
  HeroDebuffRuntime,
  HeroState,
  HeroStats,
  HeroUpgrades,
  SkillVariantChoice,
} from '../../shared/types';
import { getWarCryParams } from '../skills/skillMasteries';
import { getSkillMultiplier } from '../skills/skillsData';
import { getDebuffStatModifiers } from '../combat/combatDebuffs';

export const INITIAL_HERO: HeroState = {
  id: 'hero_rod',
  name: '羅德',
  role: 'greatsword_warrior',
  level: 1,
  exp: 0,
  hp: 125,
  upgrades: {
    atkLevel: 1,
    hpLevel: 1,
    defLevel: 1,
    critLevel: 1,
    aspdLevel: 1,
  },
  builds: {
    mob: { atkLevel: 1, hpLevel: 1, defLevel: 1, free: 0 },
    boss: { atkLevel: 1, hpLevel: 1, defLevel: 1, free: 0 },
    bossEnabled: false,
    bossSplit: false,
    freeResetUsed: false,
  },
};

export const UPGRADE_META: { key: keyof HeroUpgrades; label: string }[] = [
  { key: 'atkLevel', label: '攻擊強化' },
  { key: 'hpLevel', label: '生命強化' },
  { key: 'defLevel', label: '防禦強化' },
  { key: 'critLevel', label: '暴擊強化' },
  { key: 'aspdLevel', label: '攻速強化' },
];

// V7.15: levels give more ATK and less HP/DEF; one gold point of ATK gives less, of HP/DEF more.
// So skipping HP/DEF points hurts, and a pure attack build is no longer the shortcut
const BASE_ATK_PER_LEVEL = 2.95;
const BASE_HP_PER_LEVEL = 45;
const ATK_UPGRADE_COEF = 4.4;
const HP_UPGRADE_COEF = 50;
const BASE_DEF_PER_LEVEL = 1.4;
const DEF_UPGRADE_COEF = 3.3;

export function getUpgradeHardCap(key: keyof HeroUpgrades): number {
  if (key === 'critLevel') return 49;
  if (key === 'aspdLevel') return 48;
  return Number.POSITIVE_INFINITY;
}

export function getUpgradeMaxLevel(key: keyof HeroUpgrades, heroLevel = 1): number {
  const levelCap = Math.max(1, Math.floor(heroLevel));
  return Math.min(getUpgradeHardCap(key), levelCap);
}

export function computeHeroStats(
  hero: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
  warCryActive: boolean,
  warCryLevel = 1,
  heroDebuffs: HeroDebuffRuntime[] = [],
  warCryVariant: SkillVariantChoice = 'a',
): HeroStats {
  const level = Math.max(1, hero.level);
  const { atkLevel, hpLevel, defLevel, critLevel, aspdLevel } = hero.upgrades;

  const lateBodyMult = (lv: number) => (lv > 76 ? Math.pow(1.0265, lv - 76) : 1);
  const lateHpUpMult = (lv: number) =>
    lv > 76 ? Math.pow(1.019, lv - 76) * (1 + 2.85 * Math.min(1, (lv - 76) / 36)) : 1;
  const lateDefUpMult = (lv: number) =>
    lv > 76 ? Math.pow(1.029, lv - 76) * (1 + 3.0 * Math.min(1, (lv - 76) / 6)) : 1;
  const levelScale = Math.pow(1.053, level - 1) * lateBodyMult(level);
  // Linear base HP/DEF cushion that falls behind the exponential hpLevel/defLevel growth later on
  const baseAtk = (11 + (level - 1) * BASE_ATK_PER_LEVEL) * levelScale;
  const baseHp = (125 + (level - 1) * BASE_HP_PER_LEVEL) * lateBodyMult(level);
  const baseDef = (2.5 + (level - 1) * BASE_DEF_PER_LEVEL) * lateBodyMult(level);

  const atkUpgradeBonus = Math.max(0, atkLevel - 1) * ATK_UPGRADE_COEF * Math.pow(1.0535, atkLevel - 1) * lateBodyMult(atkLevel);
  const hpUpgradeBonus = Math.max(0, hpLevel - 1) * HP_UPGRADE_COEF * Math.pow(1.053, hpLevel - 1) * lateHpUpMult(hpLevel);
  const defUpgradeBonus = Math.max(0, defLevel - 1) * DEF_UPGRADE_COEF * Math.pow(1.053, defLevel - 1) * lateDefUpMult(defLevel);

  let equipAtk = 0;
  let equipHp = 0;
  let equipDef = 0;
  let equipAtkPct = 0;
  let equipHpPct = 0;
  let equipDefPct = 0;
  let equipCrit = 0;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  for (const slot of slots) {
    const item = equipped[slot];
    if (item) {
      equipAtk += item.atkBonus;
      equipHp += item.hpBonus;
      equipDef += item.defBonus;
      equipAtkPct += item.atkPct ?? 0;
      equipHpPct += item.hpPct ?? 0;
      equipDefPct += item.defPct ?? 0;
      equipCrit += item.critBonus;
    }
  }

  let atk = Math.round((baseAtk + atkUpgradeBonus + equipAtk) * (1 + equipAtkPct));
  const maxHp = Math.round((baseHp + hpUpgradeBonus + equipHp) * (1 + equipHpPct));
  let def = Math.round((baseDef + defUpgradeBonus + equipDef) * (1 + equipDefPct));

  const rawCritRate = 0.08 + Math.max(0, critLevel - 1) * 0.0125 + equipCrit;
  const critRate = Math.min(0.75, rawCritRate);
  const overflowCrit = Math.max(0, rawCritRate - 0.75);
  // Excess crit rate past 75% converts into crit damage (+2% critDmg per +1% overflow critRate)
  const baseCritDmg = Math.min(2.5, 1.55 + Math.max(0, critLevel - 1) * 0.026);
  const critDmg = Math.round((baseCritDmg + overflowCrit * 2) * 1000) / 1000;
  // Base ASPD 1.04 hits/sec inspired by RO fresh one-handed Swordsman; reaches 2.45 cap around Stages 110-130
  let aspd = Math.min(2.45, 1.04 + Math.max(0, aspdLevel - 1) * 0.03);

  if (warCryActive) {
    const wcBonus = getSkillMultiplier('war_cry', warCryLevel) * getWarCryParams(warCryVariant).atkBonusScale;
    atk = Math.round(atk * (1 + wcBonus));
    aspd = Math.min(3.1, aspd * 1.25);
  }

  const debuffMods = getDebuffStatModifiers(heroDebuffs);
  if (debuffMods.atkMult !== 1) {
    atk = Math.max(1, Math.round(atk * debuffMods.atkMult));
  }
  if (debuffMods.aspdMult !== 1) {
    aspd = Math.max(0.45, Number((aspd * debuffMods.aspdMult).toFixed(3)));
  }
  if (debuffMods.defMult !== 1) {
    def = Math.max(0, Math.round(def * debuffMods.defMult));
  }

  const regen = Math.max(1, Math.round(maxHp * 0.007));

  return {
    maxHp,
    atk,
    def,
    critRate,
    critDmg,
    aspd,
    regen,
  };
}

export function getCritOverflowRate(
  hero: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
): number {
  let equipCrit = 0;
  for (const slot of ['weapon', 'armor', 'accessory'] as EquipSlot[]) {
    equipCrit += equipped[slot]?.critBonus ?? 0;
  }
  const rawCritRate = 0.08 + Math.max(0, hero.upgrades.critLevel - 1) * 0.0125 + equipCrit;
  return Math.max(0, rawCritRate - 0.75);
}

/**
 * How many of the next `maxSteps` levels of `key` still change anything with this gear.
 */
export function countEffectiveLevels(
  hero: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
  key: keyof HeroUpgrades,
  maxSteps: number,
): number {
  const level = hero.upgrades[key];
  const statsAt = (lv: number) =>
    computeHeroStats({ ...hero, upgrades: { ...hero.upgrades, [key]: lv } }, equipped, false);
  let now = statsAt(level);
  for (let step = 0; step < maxSteps; step += 1) {
    const next = statsAt(level + step + 1);
    if (Object.entries(next).every(([name, value]) => now[name as keyof HeroStats] === value)) return step;
    now = next;
  }
  return Math.max(0, maxSteps);
}

export function getUpgradeCost(upgradeLevel: number): number {
  const lv = Math.max(0, Math.floor(upgradeLevel));
  // Smooth multi-tier gold sink matching RO leveling slowdown so S60-S300 UpCap% stays ~75%-88%
  const t1 = Math.min(lv, 18);
  const t2 = Math.max(0, Math.min(lv, 35) - 18);
  const t3 = Math.max(0, Math.min(lv, 75) - 35);
  const t4 = Math.max(0, Math.min(lv, 145) - 75);
  const t5 = Math.max(0, lv - 145);
  const expCost =
    18 *
    Math.pow(1.108, t1) *
    Math.pow(1.185, t2) *
    Math.pow(1.218, t3) *
    Math.pow(1.132, t4) *
    Math.pow(1.155, t5);
  return Math.round(expCost + lv * 10);
}

/** Aligns ASPD & CRIT gold cost curves closer to ATK/HP/DEF so ASPD is no longer 10-200x cheaper */
export function getSecondaryUpgradeCost(key: 'critLevel' | 'aspdLevel', upgradeLevel: number): number {
  const lv = Math.max(0, Math.floor(upgradeLevel));
  const scaledLv = Math.round(lv * (key === 'aspdLevel' ? 1.24 : 1.15));
  return getUpgradeCost(scaledLv);
}

/** `currentLevel` is the price index: the attribute level for crit/ASPD, the build total for ATK/HP/DEF */
export function computeBulkUpgrade(
  currentLevel: number,
  gold: number,
  maxSteps = 10,
  priceAt: (level: number) => number = getUpgradeCost,
): { count: number; totalCost: number; fullTenCost: number } {
  const safeLevel = Math.max(0, Math.floor(currentLevel));
  const safeGold = Math.max(0, gold);
  const steps = Math.max(1, Math.floor(maxSteps));
  const span = Math.max(steps, 10);

  let count = 0;
  let totalCost = 0;
  let fullTenCost = 0;

  for (let i = 0; i < span; i += 1) {
    const stepCost = priceAt(safeLevel + i);
    if (i < 10) {
      fullTenCost += stepCost;
    }
    if (i < steps && count === i && totalCost + stepCost <= safeGold) {
      totalCost += stepCost;
      count += 1;
    }
  }

  return { count, totalCost, fullTenCost };
}

export function getExpToNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  // Tier 1 (Lv.1-15): quick & fun novice leveling
  if (lv <= 15) {
    return Math.round(45 * Math.pow(1.15, lv - 1));
  }
  const lv15 = 45 * Math.pow(1.15, 14);
  // Tier 2 (Lv.16-45): steady job-change climb
  if (lv <= 45) {
    return Math.round(lv15 * Math.pow(1.205, lv - 15));
  }
  const lv45 = lv15 * Math.pow(1.205, 30);
  // Tier 3a (Lv.46-62): steep advanced leveling
  if (lv <= 62) {
    return Math.round(lv45 * Math.pow(1.26, lv - 45));
  }
  const lv62 = lv45 * Math.pow(1.26, 17);
  // Tier 3b (Lv.63-80): softened endgame slope so mob grinding stays rewarding
  if (lv <= 80) {
    return Math.round(lv62 * Math.pow(1.215, lv - 62));
  }
  const lv80 = lv62 * Math.pow(1.215, 18);
  // Tier 4a (Lv.81-145): V8.0 Ch.4-6 campaign curve (S300 finishes ~Lv.136-142)
  if (lv <= 145) {
    return Math.round(lv80 * Math.pow(1.208, lv - 80));
  }
  const lv145 = lv80 * Math.pow(1.208, 65);
  // Tier 4b (Lv.146+): classic RO high-level endless grind
  return Math.round(lv145 * Math.pow(1.34, lv - 145));
}
