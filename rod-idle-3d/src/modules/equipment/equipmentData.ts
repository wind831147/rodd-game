import { getBiomeForStage } from '../world/worldData';
import type { BiomeId, EnemyTier, EquipSlot, EquipmentItem, Rarity } from '../../shared/types';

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
    dismantleMat: 1,
  },
  rare: {
    label: '精良',
    color: '#38bdf8',
    emissive: '#0284c7',
    mult: 1.45,
    dismantleGold: 70,
    dismantleMat: 2,
  },
  epic: {
    label: '史詩',
    color: '#c084fc',
    emissive: '#9333ea',
    mult: 2.15,
    dismantleGold: 180,
    dismantleMat: 4,
  },
  legendary: {
    label: '傳說',
    color: '#fbbf24',
    emissive: '#d97706',
    mult: 3.2,
    dismantleGold: 450,
    dismantleMat: 8,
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

const RARITY_PCT_BASE: Record<Rarity, number> = {
  common: 0.06,
  rare: 0.12,
  epic: 0.2,
  legendary: 0.32,
};

export function computeEquipmentPercentBonuses(
  stage: number,
  slot: EquipSlot,
  rarity: Rarity,
): { atkPct: number; hpPct: number; defPct: number } {
  const safeStage = Math.max(1, Math.floor(stage));
  const stageFactor = 0.25 + Math.log1p(safeStage / 18) * 0.55;
  const basePct = RARITY_PCT_BASE[rarity] * stageFactor;
  const roundPct = (v: number) => Math.max(0.01, Math.round(v * 100) / 100);

  if (slot === 'weapon') {
    return { atkPct: roundPct(basePct), hpPct: 0, defPct: 0 };
  }
  if (slot === 'armor') {
    return { atkPct: 0, hpPct: roundPct(basePct), defPct: roundPct(basePct) };
  }
  const halfPct = roundPct(basePct * 0.55);
  return { atkPct: halfPct, hpPct: halfPct, defPct: 0 };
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
  const refScale = Math.pow(1.041, Math.max(0, Math.floor(stage) - 1));
  const flatScore = atkBonus * 4 + hpBonus * 0.5 + defBonus * 5;
  const pctScore = (atkPct * 95 + hpPct * 60 + defPct * 75 + critBonus * 140) * refScale;
  return Math.max(1, Math.round(flatScore + pctScore));
}

export function createEquipmentItem(
  stage: number,
  biome: BiomeId,
  slot: EquipSlot,
  rarity: Rarity,
  customName?: string,
): EquipmentItem {
  const safeStage = Math.max(1, Math.floor(stage));
  const scale = Math.pow(1.041, safeStage - 1);
  const rarityMult = RARITY_META[rarity].mult;

  let atkBonus = 0;
  let hpBonus = 0;
  let defBonus = 0;
  let critBonus = 0;

  if (slot === 'weapon') {
    atkBonus = Math.max(5, Math.round(11 * scale * rarityMult));
    critBonus =
      rarity === 'legendary' ? 0.09 : rarity === 'epic' ? 0.05 : rarity === 'rare' ? 0.02 : 0;
  } else if (slot === 'armor') {
    hpBonus = Math.max(35, Math.round(105 * scale * rarityMult));
    defBonus = Math.max(3, Math.round(4.6 * scale * rarityMult));
  } else {
    atkBonus = Math.max(3, Math.round(5.5 * scale * rarityMult));
    hpBonus = Math.max(20, Math.round(55 * scale * rarityMult));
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

  const prefixes = EQUIP_PREFIXES[biome];
  const slotNames = SLOT_NAMES[slot];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const baseName = slotNames[Math.floor(Math.random() * slotNames.length)];
  const name = customName ?? `${prefix}${baseName}`;

  const uid = `eq_${Date.now().toString(36)}_${equipmentUidCounter++}`;

  return {
    uid,
    name,
    slot,
    rarity,
    biome,
    icon: getEquipmentIcon(biome, slot),
    stageFound: safeStage,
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

export function rollEquipmentDrop(stage: number, tier: EnemyTier): EquipmentItem | null {
  const roll = Math.random();
  let rarity: Rarity;

  if (tier === 'mega_boss') {
    // 100% drop, epic or legendary
    rarity = roll < 0.45 ? 'legendary' : 'epic';
  } else if (tier === 'major_boss') {
    // 85% drop with higher rare/epic chance
    if (roll > 0.85) return null;
    const r = Math.random();
    if (r < 0.08) rarity = 'legendary';
    else if (r < 0.4) rarity = 'epic';
    else if (r < 0.85) rarity = 'rare';
    else rarity = 'common';
  } else {
    // Normal enemy: 18% drop
    if (roll > 0.18) return null;
    const r = Math.random();
    if (r < 0.02) rarity = 'legendary';
    else if (r < 0.12) rarity = 'epic';
    else if (r < 0.42) rarity = 'rare';
    else rarity = 'common';
  }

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

export function normalizeItem(item: EquipmentItem | null): EquipmentItem | null {
  if (!item) return null;
  let next = item;
  if (!next.icon) {
    next = { ...next, icon: getEquipmentIcon(next.biome, next.slot) };
  } else if (next.icon.startsWith('/icons/')) {
    next = { ...next, icon: `.${next.icon}` };
  }
  if (
    typeof next.atkPct !== 'number' ||
    typeof next.hpPct !== 'number' ||
    typeof next.defPct !== 'number'
  ) {
    const pcts = computeEquipmentPercentBonuses(next.stageFound, next.slot, next.rarity);
    const atkPct = typeof next.atkPct === 'number' ? next.atkPct : pcts.atkPct;
    const hpPct = typeof next.hpPct === 'number' ? next.hpPct : pcts.hpPct;
    const defPct = typeof next.defPct === 'number' ? next.defPct : pcts.defPct;
    next = {
      ...next,
      atkPct,
      hpPct,
      defPct,
      powerScore: computeEquipmentPowerScore(
        next.stageFound,
        next.atkBonus,
        next.hpBonus,
        next.defBonus,
        atkPct,
        hpPct,
        defPct,
        next.critBonus,
      ),
    };
  }
  return next;
}
