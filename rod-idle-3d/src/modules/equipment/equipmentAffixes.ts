import type {
  BiomeId,
  EnemyTier,
  EquipAffixId,
  EquipSlot,
  EquipmentItem,
  Rarity,
} from '../../shared/types';
import { STAGES_PER_BIOME, getBiomeForStage } from '../world/worldData';

/** Mega Boss chapter seal penalties while active (no matching affix equipped) */
export const MEGA_SEAL_DMG_TAKEN_MULT = 0.25; // Hero deals 25% damage (-75%)
export const MEGA_SEAL_ENEMY_ATK_MULT = 1.5; // Mega Boss ATK +50%

/** Gentle non-stacking passive effects (1 unique active copy per affix ID) */
export const FOREST_BLIGHT_REGEN_MULT = 0.85; // Enemy regeneration -15%
export const DESERT_PIERCE_ARMOR_MULT = 0.85; // Ignore 15% of enemy Rock Armor
export const ICE_HEARTH_DEBUFF_DURATION_MULT = 0.8; // Hero debuff duration -20%
export const VOLCANO_WARD_SKILL_DMG_MULT = 0.92; // Enemy skill damage -8%
export const RUINS_NULL_THORNS_MULT = 0.75; // Thorns recoil damage -25%
export const SANCTUM_BREAKER_BERSERK_MULT = 0.75; // Berserk ATK bonus -25%

export interface EquipAffixMeta {
  id: EquipAffixId;
  biome: BiomeId;
  biomeName: string;
  icon: string;
  name: string;
  shortLabel: string;
  sealName: string;
  bossStage: number;
  bossName: string;
  passiveEffect: string;
  color: string;
}

export const BIOME_AFFIX_MAP: Record<BiomeId, EquipAffixId> = {
  forest: 'forest_blight',
  desert: 'desert_pierce',
  icefield: 'ice_hearth',
  volcano: 'volcano_ward',
  ruins: 'ruins_null',
  sanctum: 'sanctum_breaker',
};

export const AFFIX_META: Record<EquipAffixId, EquipAffixMeta> = {
  forest_blight: {
    id: 'forest_blight',
    biome: 'forest',
    biomeName: '翠綠森林',
    icon: '🌿',
    name: '枯萎印記',
    shortLabel: '🌿 枯萎印記',
    sealName: '古木結界',
    bossStage: 50,
    bossName: '世界樹巨像',
    passiveEffect: '敵人再生回血 -15%',
    color: '#4ade80',
  },
  desert_pierce: {
    id: 'desert_pierce',
    biome: 'desert',
    biomeName: '灼熱沙漠',
    icon: '☀️',
    name: '破砂貫穿',
    shortLabel: '☀️ 破砂貫穿',
    sealName: '砂金結界',
    bossStage: 100,
    bossName: '烈陽斯芬克斯',
    passiveEffect: '無視敵人岩甲 15%',
    color: '#fbbf24',
  },
  ice_hearth: {
    id: 'ice_hearth',
    biome: 'icefield',
    biomeName: '永凍冰原',
    icon: '❄️',
    name: '暖焰護心',
    shortLabel: '❄️ 暖焰護心',
    sealName: '極寒結界',
    bossStage: 150,
    bossName: '永凍冰龍',
    passiveEffect: '自身負面狀態持續 -20%',
    color: '#38bdf8',
  },
  volcano_ward: {
    id: 'volcano_ward',
    biome: 'volcano',
    biomeName: '熔岩黑曜火山',
    icon: '🔥',
    name: '鎮火鐵壁',
    shortLabel: '🔥 鎮火鐵壁',
    sealName: '獄火結界',
    bossStage: 200,
    bossName: '炎魔霸主',
    passiveEffect: '敵方技能傷害 -8%',
    color: '#fb923c',
  },
  ruins_null: {
    id: 'ruins_null',
    biome: 'ruins',
    biomeName: '幽光星隕古遺跡',
    icon: '✨',
    name: '破咒星印',
    shortLabel: '✨ 破咒星印',
    sealName: '星界結界',
    bossStage: 250,
    bossName: '星界裁決者',
    passiveEffect: '荊棘反震傷害 -25%',
    color: '#c084fc',
  },
  sanctum_breaker: {
    id: 'sanctum_breaker',
    biome: 'sanctum',
    biomeName: '雲巔星穹聖殿',
    icon: '👑',
    name: '弒神銘文',
    shortLabel: '👑 弒神銘文',
    sealName: '創世結界',
    bossStage: 300,
    bossName: '創世神龍',
    passiveEffect: '狂暴敵人增攻效果 -25%',
    color: '#fde047',
  },
};

export const ALL_AFFIX_IDS: EquipAffixId[] = [
  'forest_blight',
  'desert_pierce',
  'ice_hearth',
  'volcano_ward',
  'ruins_null',
  'sanctum_breaker',
];

/** Epic and Legendary items always carry their chapter's special affix; Common/Rare never do */
export function getAffixForItem(biome: BiomeId, rarity: Rarity): EquipAffixId | undefined {
  if (rarity !== 'epic' && rarity !== 'legendary') return undefined;
  return BIOME_AFFIX_MAP[biome];
}

/** Resolves an item's effective affix (safe even if an un-normalized legacy item is passed) */
export function getItemAffix(item: Pick<EquipmentItem, 'biome' | 'rarity' | 'specialAffix'>): EquipAffixId | undefined {
  return item.specialAffix ?? getAffixForItem(item.biome, item.rarity);
}

/** Unique set of active affixes currently worn across all 3 equipment slots (never stacks) */
export function getActiveAffixes(
  equipped: Record<EquipSlot, EquipmentItem | null>,
): Set<EquipAffixId> {
  const active = new Set<EquipAffixId>();
  for (const item of Object.values(equipped)) {
    if (!item) continue;
    const affix = getItemAffix(item);
    if (affix) active.add(affix);
  }
  return active;
}

/** Required seal-breaker affix for every 50-stage Mega Boss (including endless S350/S400...) */
export function getMegaBossRequiredAffix(stage: number): EquipAffixId | null {
  const safeStage = Number.isFinite(stage) ? Math.max(1, Math.floor(stage)) : 1;
  if (safeStage % STAGES_PER_BIOME !== 0) return null;
  return BIOME_AFFIX_MAP[getBiomeForStage(safeStage).id];
}

/** True when fighting a Mega Boss without its chapter seal-breaker affix equipped */
export function isMegaBossSealActive(
  stage: number,
  tier: EnemyTier,
  equippedOrAffixes: Record<EquipSlot, EquipmentItem | null> | ReadonlySet<EquipAffixId>,
): boolean {
  if (tier !== 'mega_boss') return false;
  const required = getMegaBossRequiredAffix(stage);
  if (!required) return false;
  const active =
    equippedOrAffixes instanceof Set
      ? equippedOrAffixes
      : getActiveAffixes(equippedOrAffixes as Record<EquipSlot, EquipmentItem | null>);
  return !active.has(required);
}

/** Returns the highest-power bag item carrying the target affix, or null if none */
export function findBestBagItemWithAffix(
  inventory: EquipmentItem[],
  affixId: EquipAffixId,
): EquipmentItem | null {
  let best: EquipmentItem | null = null;
  for (const item of inventory) {
    if (getItemAffix(item) !== affixId) continue;
    if (!best || item.powerScore > best.powerScore) {
      best = item;
    }
  }
  return best;
}

/**
 * Anti-accidental-dismantle guardrail:
 * For every affix ID NOT currently worn on the hero, protects the single strongest matching item
 * in the bag from one-tap dismantle and full-bag auto-salvage.
 */
export function getProtectedAffixUids(
  inventory: EquipmentItem[],
  equipped: Record<EquipSlot, EquipmentItem | null>,
): Set<string> {
  const active = getActiveAffixes(equipped);
  const protectedUids = new Set<string>();
  for (const affixId of ALL_AFFIX_IDS) {
    if (active.has(affixId)) continue;
    const best = findBestBagItemWithAffix(inventory, affixId);
    if (best) protectedUids.add(best.uid);
  }
  return protectedUids;
}

const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];

/** True if `slot` is currently the ONLY worn slot carrying `affixId` on the hero */
export function isSlotSoleAffixCarrier(
  equipped: Record<EquipSlot, EquipmentItem | null>,
  slot: EquipSlot,
  affixId?: EquipAffixId,
): boolean {
  if (!affixId) return false;
  const worn = equipped[slot];
  if (!worn || getItemAffix(worn) !== affixId) return false;
  for (const other of EQUIP_SLOTS) {
    if (other === slot) continue;
    const item = equipped[other];
    if (item && getItemAffix(item) === affixId) return false;
  }
  return true;
}

/**
 * Single source of truth for whether `item` is a legal auto-equip upgrade for its slot.
 * Never overwrites the hero's sole carrier of `protectAffix` with an item lacking `protectAffix`.
 */
export function canAutoEquipCandidate(
  item: EquipmentItem,
  equipped: Record<EquipSlot, EquipmentItem | null>,
  protectAffix?: EquipAffixId,
): boolean {
  const cur = equipped[item.slot];
  if (cur && item.powerScore <= cur.powerScore) return false;
  if (
    protectAffix &&
    isSlotSoleAffixCarrier(equipped, item.slot, protectAffix) &&
    getItemAffix(item) !== protectAffix
  ) {
    return false;
  }
  return true;
}

/**
 * Computes the exact result of one-tap auto-equip across all 3 slots while preserving `protectAffix`.
 * Shared by `autoEquipBest`, `defeatReport` suggestions and `AppShellHud` upgrade badges so UI hints
 * and actual equip behavior always match 1:1.
 */
export function planAutoEquipBest(
  inventory: EquipmentItem[],
  equipped: Record<EquipSlot, EquipmentItem | null>,
  protectAffix?: EquipAffixId,
): {
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  equippedCount: number;
} {
  const nextEquipped: Record<EquipSlot, EquipmentItem | null> = { ...equipped };
  let nextInventory = [...inventory];
  let equippedCount = 0;

  for (const slot of EQUIP_SLOTS) {
    let best: EquipmentItem | null = null;
    for (const item of nextInventory) {
      if (item.slot !== slot) continue;
      if (!canAutoEquipCandidate(item, nextEquipped, protectAffix)) continue;
      if (!best || item.powerScore > best.powerScore) {
        best = item;
      }
    }
    if (!best) continue;
    const cur = nextEquipped[slot];
    nextInventory = nextInventory.filter((i) => i.uid !== best!.uid);
    if (cur) nextInventory.push(cur);
    nextEquipped[slot] = best;
    equippedCount += 1;
  }

  return { equipped: nextEquipped, inventory: nextInventory, equippedCount };
}
