import type {
  EquipSlot,
  EquipmentItem,
  HeroDebuffRuntime,
  HeroState,
  HeroStats,
  HeroUpgrades,
} from '../../shared/types';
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
};

export const UPGRADE_META: { key: keyof HeroUpgrades; label: string; desc: string }[] = [
  { key: 'atkLevel', label: '攻擊強化', desc: '提升基礎攻擊力' },
  { key: 'hpLevel', label: '生命強化', desc: '提升最大生命值' },
  { key: 'defLevel', label: '防禦強化', desc: '降低敵人反擊傷害' },
  { key: 'critLevel', label: '暴擊強化', desc: '提升暴擊率與暴擊傷害' },
  { key: 'aspdLevel', label: '攻速強化', desc: '加快揮劍攻擊頻率' },
];

const WAR_CRY_BASE_BONUS = 0.45;
const WAR_CRY_PER_LEVEL_BONUS = 0.045;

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
): HeroStats {
  const level = Math.max(1, hero.level);
  const { atkLevel, hpLevel, defLevel, critLevel, aspdLevel } = hero.upgrades;

  const levelScale = Math.pow(1.053, level - 1);
  // Gentle novice base HP/DEF cushion for S1-S19 that falls behind exponentially past S20,
  // making hpLevel/defLevel 85-97% of mid/late body tankiness.
  const baseAtk = (11 + (level - 1) * 1.4) * levelScale;
  const baseHp = 125 + (level - 1) * 44;
  const baseDef = 2.5 + (level - 1) * 1.8;

  const atkUpgradeBonus = Math.max(0, atkLevel - 1) * 7.2 * Math.pow(1.0535, atkLevel - 1);
  const hpUpgradeBonus = Math.max(0, hpLevel - 1) * 63 * Math.pow(1.053, hpLevel - 1);
  const defUpgradeBonus = Math.max(0, defLevel - 1) * 2.95 * Math.pow(1.053, defLevel - 1);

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

  const critRate = Math.min(0.75, 0.08 + Math.max(0, critLevel - 1) * 0.0125 + equipCrit);
  const critDmg = Math.min(2.5, 1.55 + Math.max(0, critLevel - 1) * 0.026);
  // Base ASPD 1.04 hits/sec inspired by RO fresh one-handed Swordsman; reaches 2.45 cap around Stages 110-130
  let aspd = Math.min(2.45, 1.04 + Math.max(0, aspdLevel - 1) * 0.03);

  if (warCryActive) {
    const warCryBonus =
      WAR_CRY_BASE_BONUS + Math.max(0, warCryLevel - 1) * WAR_CRY_PER_LEVEL_BONUS;
    atk = Math.round(atk * (1 + warCryBonus));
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

export function getUpgradeCost(upgradeLevel: number): number {
  const lv = Math.max(0, Math.floor(upgradeLevel));
  // Smooth 3-tier gold sink matching RO leveling slowdown so S60-S150 UpCap% stays ~75%-88%
  const t1 = Math.min(lv, 18);
  const t2 = Math.max(0, Math.min(lv, 35) - 18);
  const t3 = Math.max(0, Math.min(lv, 75) - 35);
  const t4 = Math.max(0, lv - 75);
  const expCost =
    18 * Math.pow(1.108, t1) * Math.pow(1.185, t2) * Math.pow(1.218, t3) * Math.pow(1.155, t4);
  return Math.round(expCost + lv * 10);
}

export function computeBulkUpgrade(
  currentLevel: number,
  gold: number,
  maxSteps = 10,
): { count: number; totalCost: number; fullTenCost: number } {
  const safeLevel = Math.max(0, Math.floor(currentLevel));
  const safeGold = Math.max(0, gold);
  const steps = Math.max(1, Math.floor(maxSteps));
  const span = Math.max(steps, 10);

  let count = 0;
  let totalCost = 0;
  let fullTenCost = 0;

  for (let i = 0; i < span; i += 1) {
    const stepCost = getUpgradeCost(safeLevel + i);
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
  // Tier 3 (Lv.46-80): steep advanced leveling
  if (lv <= 80) {
    return Math.round(lv45 * Math.pow(1.26, lv - 45));
  }
  const lv80 = lv45 * Math.pow(1.26, 35);
  // Tier 4 (Lv.81+): classic RO high-level grind
  return Math.round(lv80 * Math.pow(1.36, lv - 80));
}
