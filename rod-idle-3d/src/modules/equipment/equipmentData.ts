import { getBiomeForStage } from '../world/worldData';
import type { BiomeId, EnemyTier, EquipSlot, EquipmentItem, Rarity } from '../../shared/types';
import { getAffixForItem, getProtectedAffixUids } from './equipmentAffixes';

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    color: string;
    emissive: string;
    mult: number;
    dismantleGold: number;
    dismantleMat: number;
  }
> = {
  common: {
    label: '普通',
    color: '#cbd5e1',
    emissive: '#475569',
    mult: 1.0,
    dismantleGold: 25,
    dismantleMat: 0,
  },
  rare: {
    label: '精良',
    color: '#38bdf8',
    emissive: '#0284c7',
    mult: 1.2,
    dismantleGold: 70,
    dismantleMat: 0,
  },
  epic: {
    label: '史詩',
    color: '#c084fc',
    emissive: '#9333ea',
    mult: 1.5,
    dismantleGold: 180,
    dismantleMat: 0,
  },
  legendary: {
    label: '傳說',
    color: '#fbbf24',
    emissive: '#d97706',
    mult: 1.9,
    dismantleGold: 450,
    dismantleMat: 0,
  },
};

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

export const DEFAULT_DISMANTLE_RARITIES: Record<Rarity, boolean> = {
  common: true,
  rare: false,
  epic: false,
  legendary: false,
};

export const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '大劍',
  armor: '護甲',
  accessory: '飾品',
};

export const SLOT_EMPTY_ICONS: Record<EquipSlot, string> = {
  weapon: '⚔️',
  armor: '🛡️',
  accessory: '💍',
};

export const INITIAL_EQUIPPED: Record<EquipSlot, EquipmentItem | null> = {
  weapon: null,
  armor: null,
  accessory: null,
};

const EQUIP_PREFIXES: Record<BiomeId, string[]> = {
  forest: ['翠綠', '古樹', '蒼狼', '密林'],
  desert: ['烈陽', '沙海', '法老', '黃金'],
  icefield: ['永凍', '極地', '寒霜', '冰晶'],
  volcano: ['熔岩', '黑曜', '獄炎', '焚世'],
  ruins: ['星隕', '幽光', '符文', '太古'],
  sanctum: ['星穹', '雲巔', '聖殿', '創世'],
};

const SLOT_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['大劍', '巨刃', '重劍', '斬魂劍'],
  armor: ['重甲', '板甲', '戰鎧', '守護甲'],
  accessory: ['護符', '戰戒', '徽章', '吊墜'],
};

let equipmentUidCounter = 1;

export function getEquipmentIcon(biome: BiomeId, slot: EquipSlot): string {
  return `./icons/${biome}_${slot}.jpg`;
}

const EQUIP_STAGE_SCALE_BASE = 1.033;

const RARITY_PCT_BASE: Record<Rarity, number> = {
  common: 0.03,
  rare: 0.06,
  epic: 0.1,
  legendary: 0.15,
};

export function computeEquipmentPercentBonuses(
  stage: number,
  slot: EquipSlot,
  rarity: Rarity,
): { atkPct: number; hpPct: number; defPct: number } {
  const safeStage = Math.max(1, Math.floor(stage));
  const stageFactor = Math.min(1.15, 0.25 + Math.log1p(safeStage / 24) * 0.42);
  const basePct = RARITY_PCT_BASE[rarity] * stageFactor;
  const roundPct = (v: number) => Math.max(0.01, Math.round(v * 100) / 100);

  if (slot === 'weapon') {
    return { atkPct: roundPct(basePct * 0.78), hpPct: 0, defPct: 0 };
  }
  if (slot === 'armor') {
    const defPct = roundPct(basePct * 0.48);
    return { atkPct: 0, hpPct: defPct, defPct };
  }
  return {
    atkPct: roundPct(basePct * 0.4),
    hpPct: roundPct(basePct * 0.26),
    defPct: 0,
  };
}

export function computeEquipmentPowerScore(
  stage: number,
  atkBonus: number,
  hpBonus: number,
  defBonus: number,
  atkPct: number,
  hpPct: number,
  defPct: number,
  critBonus: number,
): number {
  const refScale = Math.pow(EQUIP_STAGE_SCALE_BASE, Math.max(0, Math.floor(stage) - 1));
  const flatScore = atkBonus * 4 + hpBonus * 0.5 + defBonus * 5;
  const pctScore = (atkPct * 95 + hpPct * 60 + defPct * 75 + critBonus * 140) * refScale;
  return Math.max(1, Math.round(flatScore + pctScore));
}

export interface ComputedEquipmentStats {
  atkBonus: number;
  hpBonus: number;
  defBonus: number;
  atkPct: number;
  hpPct: number;
  defPct: number;
  critBonus: number;
  powerScore: number;
}

export function computeEquipmentStats(
  stage: number,
  slot: EquipSlot,
  rarity: Rarity,
): ComputedEquipmentStats {
  const safeStage = Math.max(1, Math.floor(stage));
  const scale = Math.pow(EQUIP_STAGE_SCALE_BASE, safeStage - 1);
  const rarityMult = RARITY_META[rarity].mult;

  let atkBonus = 0;
  let hpBonus = 0;
  let defBonus = 0;
  let critBonus = 0;

  if (slot === 'weapon') {
    atkBonus = Math.max(5, Math.round(8.4 * scale * rarityMult));
    critBonus =
      rarity === 'legendary' ? 0.09 : rarity === 'epic' ? 0.05 : rarity === 'rare' ? 0.02 : 0;
  } else if (slot === 'armor') {
    hpBonus = Math.max(28, Math.round(58 * scale * rarityMult));
    defBonus = Math.max(3, Math.round(3.8 * scale * rarityMult));
  } else {
    atkBonus = Math.max(3, Math.round(4.2 * scale * rarityMult));
    hpBonus = Math.max(16, Math.round(29 * scale * rarityMult));
    critBonus =
      rarity === 'legendary' ? 0.12 : rarity === 'epic' ? 0.08 : rarity === 'rare' ? 0.05 : 0.02;
  }

  const { atkPct, hpPct, defPct } = computeEquipmentPercentBonuses(safeStage, slot, rarity);
  const powerScore = computeEquipmentPowerScore(
    safeStage,
    atkBonus,
    hpBonus,
    defBonus,
    atkPct,
    hpPct,
    defPct,
    critBonus,
  );

  return {
    atkBonus,
    hpBonus,
    defBonus,
    atkPct,
    hpPct,
    defPct,
    critBonus,
    powerScore,
  };
}

export function createEquipmentItem(
  stage: number,
  biome: BiomeId,
  slot: EquipSlot,
  rarity: Rarity,
  customName?: string,
): EquipmentItem {
  const safeStage = Math.max(1, Math.floor(stage));
  const stats = computeEquipmentStats(safeStage, slot, rarity);

  const prefixes = EQUIP_PREFIXES[biome];
  const slotNames = SLOT_NAMES[slot];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const baseName = slotNames[Math.floor(Math.random() * slotNames.length)];
  const name = customName ?? `${prefix}${baseName}`;

  const uid = `eq_${Date.now().toString(36)}_${equipmentUidCounter++}`;
  const specialAffix = getAffixForItem(biome, rarity);

  return {
    uid,
    name,
    slot,
    rarity,
    biome,
    icon: getEquipmentIcon(biome, slot),
    stageFound: safeStage,
    ...stats,
    ...(specialAffix ? { specialAffix } : {}),
  };
}

export const ELITE_DROP_RATE_MULT = 1.5;

/**
 * Single source of truth for stage-tiered equipment drop probabilities (online combat & offline idle).
 * Each value is the absolute drop probability per kill for that rarity; sum <= 1.0.
 */
export function getStageDropRates(
  stage: number,
  tier: EnemyTier,
  isElite = false,
): Record<Rarity, number> {
  const safeStage = Number.isFinite(stage) ? Math.max(1, Math.floor(stage)) : 1;

  if (tier === 'mega_boss') {
    if (safeStage <= 50) return { common: 0, rare: 0, epic: 0.9, legendary: 0.1 };
    if (safeStage <= 100) return { common: 0, rare: 0, epic: 0.75, legendary: 0.25 };
    return { common: 0, rare: 0, epic: 0.55, legendary: 0.45 };
  }

  if (tier === 'major_boss') {
    if (safeStage <= 30) return { common: 0.25, rare: 0.6, epic: 0, legendary: 0 };
    if (safeStage <= 60) return { common: 0.05, rare: 0.55, epic: 0.25, legendary: 0 };
    if (safeStage <= 100) return { common: 0, rare: 0.35, epic: 0.45, legendary: 0.05 };
    if (safeStage <= 150) return { common: 0, rare: 0.18, epic: 0.55, legendary: 0.12 };
    return { common: 0, rare: 0.05, epic: 0.55, legendary: 0.25 };
  }

  let base: Record<Rarity, number>;
  if (safeStage <= 30) {
    base = { common: 0.1, rare: 0.02, epic: 0, legendary: 0 };
  } else if (safeStage <= 60) {
    base = { common: 0.08, rare: 0.04, epic: 0.005, legendary: 0 };
  } else if (safeStage <= 100) {
    base = { common: 0.05, rare: 0.05, epic: 0.015, legendary: 0.0015 };
  } else if (safeStage <= 150) {
    base = { common: 0.03, rare: 0.05, epic: 0.025, legendary: 0.004 };
  } else {
    base = { common: 0.01, rare: 0.04, epic: 0.035, legendary: 0.008 };
  }

  if (!isElite) return base;
  return {
    common: base.common * ELITE_DROP_RATE_MULT,
    rare: base.rare * ELITE_DROP_RATE_MULT,
    epic: base.epic * ELITE_DROP_RATE_MULT,
    legendary: base.legendary * ELITE_DROP_RATE_MULT,
  };
}

export function rollDropRarityForStage(
  stage: number,
  tier: EnemyTier,
  isElite = false,
): Rarity | null {
  const rates = getStageDropRates(stage, tier, isElite);
  const r = Math.random();
  let acc = 0;
  let lastNonZero: Rarity | null = null;
  for (const rarity of RARITY_ORDER) {
    const p = rates[rarity];
    if (p <= 0) continue;
    lastNonZero = rarity;
    acc += p;
    if (r < acc) return rarity;
  }
  // Guard floating-point edge for guaranteed 100% drops (mega_boss)
  if (acc >= 0.999999 && lastNonZero) return lastNonZero;
  return null;
}

/** Shared by offline idle farming so it follows the exact same normal-mob stage drop table */
export function rollNormalDropRarityForStage(stage: number): Rarity | null {
  return rollDropRarityForStage(stage, 'normal', false);
}

export function rollEquipmentDrop(
  stage: number,
  tier: EnemyTier,
  isElite = false,
): EquipmentItem | null {
  const rarity = rollDropRarityForStage(stage, tier, isElite);
  if (!rarity) return null;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const biome = getBiomeForStage(stage).id;

  return createEquipmentItem(stage, biome, slot, rarity);
}

export function getItemDismantleReward(item: EquipmentItem): { gold: number; mat: number } {
  const meta = RARITY_META[item.rarity];
  const stageScale = Math.pow(1.046, Math.max(0, item.stageFound - 1));
  return {
    gold: Math.max(meta.dismantleGold, Math.round(meta.dismantleGold * stageScale)),
    mat: meta.dismantleMat,
  };
}

/** The one price of a salvaged item: buttons, previews and the full-bag rule all pay this */
export function getSalvageReward(item: EquipmentItem): { gold: number; mat: number } {
  const meta = RARITY_META[item.rarity];
  return {
    gold: meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5)),
    mat: meta.dismantleMat,
  };
}

/** What one-tap salvage takes: the ticked rarities, never stronger items or protected unique affix pieces */
export function getDismantleBatch(
  inventory: EquipmentItem[],
  equipped: Record<EquipSlot, EquipmentItem | null>,
  rarities: Rarity[],
): { kept: EquipmentItem[]; count: number; goldGain: number; matGain: number } {
  const protectedAffixUids = getProtectedAffixUids(inventory, equipped);
  const kept: EquipmentItem[] = [];
  let goldGain = 0;
  let matGain = 0;
  for (const item of inventory) {
    const cur = equipped[item.slot];
    if (
      !rarities.includes(item.rarity) ||
      !cur ||
      item.powerScore > cur.powerScore ||
      protectedAffixUids.has(item.uid)
    ) {
      kept.push(item);
      continue;
    }
    const reward = getSalvageReward(item);
    goldGain += reward.gold;
    matGain += reward.mat;
  }
  return { kept, count: inventory.length - kept.length, goldGain, matGain };
}

export function normalizeItem(item: EquipmentItem | null): EquipmentItem | null {
  if (!item) return null;
  const safeStage = Math.max(1, Math.floor(item.stageFound || 1));
  let icon = item.icon;
  if (!icon) {
    icon = getEquipmentIcon(item.biome, item.slot);
  } else if (icon.startsWith('/icons/')) {
    icon = `.${icon}`;
  }
  const recomputed = computeEquipmentStats(safeStage, item.slot, item.rarity);
  const specialAffix = getAffixForItem(item.biome, item.rarity);
  const { specialAffix: _prevAffix, ...rest } = item;
  return {
    ...rest,
    stageFound: safeStage,
    icon,
    ...recomputed,
    ...(specialAffix ? { specialAffix } : {}),
  };
}
