import { BIOMES, BIOME_ORDER, CAMPAIGN_MAX_STAGE } from '../world/worldData';
import { createEquipmentItem } from '../equipment/equipmentData';
import type { CraftRecipe, EquipmentItem } from '../../shared/types';

export const CRAFT_RECIPES: CraftRecipe[] = [
  // Forest
  {
    id: 'craft_forest_weapon',
    name: '古樹翡翠大劍',
    slot: 'weapon',
    biome: 'forest',
    rarity: 'rare',
    icon: './icons/forest_weapon.jpg',
    goldCost: 350,
    materialCost: 8,
    minStage: 10,
  },
  {
    id: 'craft_forest_armor',
    name: '太古青苔戰鎧',
    slot: 'armor',
    biome: 'forest',
    rarity: 'rare',
    icon: './icons/forest_armor.jpg',
    goldCost: 320,
    materialCost: 8,
    minStage: 10,
  },
  {
    id: 'craft_forest_accessory',
    name: '森林之靈護符',
    slot: 'accessory',
    biome: 'forest',
    rarity: 'epic',
    icon: './icons/forest_accessory.jpg',
    goldCost: 750,
    materialCost: 12,
    minStage: 25,
  },

  // Desert
  {
    id: 'craft_desert_weapon',
    name: '烈陽法老巨刃',
    slot: 'weapon',
    biome: 'desert',
    rarity: 'epic',
    icon: './icons/desert_weapon.jpg',
    goldCost: 12000,
    materialCost: 16,
    minStage: 55,
  },
  {
    id: 'craft_desert_armor',
    name: '黃金沙海重甲',
    slot: 'armor',
    biome: 'desert',
    rarity: 'epic',
    icon: './icons/desert_armor.jpg',
    goldCost: 11000,
    materialCost: 16,
    minStage: 55,
  },
  {
    id: 'craft_desert_accessory',
    name: '斯芬克斯太陽戒',
    slot: 'accessory',
    biome: 'desert',
    rarity: 'legendary',
    icon: './icons/desert_accessory.jpg',
    goldCost: 32000,
    materialCost: 24,
    minStage: 75,
  },

  // Icefield
  {
    id: 'craft_ice_weapon',
    name: '永凍冰龍斬魂劍',
    slot: 'weapon',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_weapon.jpg',
    goldCost: 480000,
    materialCost: 32,
    minStage: 105,
  },
  {
    id: 'craft_ice_armor',
    name: '極地冰晶聖鎧',
    slot: 'armor',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_armor.jpg',
    goldCost: 450000,
    materialCost: 32,
    minStage: 105,
  },
  {
    id: 'craft_ice_accessory',
    name: '極地之王冰心墜',
    slot: 'accessory',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_accessory.jpg',
    goldCost: 680000,
    materialCost: 40,
    minStage: 125,
  },

  // Volcano (151 - 200)
  {
    id: 'craft_volcano_weapon',
    name: '黑曜獄炎大劍',
    slot: 'weapon',
    biome: 'volcano',
    rarity: 'legendary',
    icon: './icons/volcano_weapon.jpg',
    goldCost: 6200000,
    materialCost: 44,
    minStage: 155,
  },
  {
    id: 'craft_volcano_armor',
    name: '熔岩黑曜戰鎧',
    slot: 'armor',
    biome: 'volcano',
    rarity: 'legendary',
    icon: './icons/volcano_armor.jpg',
    goldCost: 5800000,
    materialCost: 44,
    minStage: 155,
  },
  {
    id: 'craft_volcano_accessory',
    name: '炎魔霸主熔核戒',
    slot: 'accessory',
    biome: 'volcano',
    rarity: 'legendary',
    icon: './icons/volcano_accessory.jpg',
    goldCost: 14500000,
    materialCost: 52,
    minStage: 175,
  },

  // Ruins (201 - 250)
  {
    id: 'craft_ruins_weapon',
    name: '星隕符文斬魂劍',
    slot: 'weapon',
    biome: 'ruins',
    rarity: 'legendary',
    icon: './icons/ruins_weapon.jpg',
    goldCost: 78000000,
    materialCost: 56,
    minStage: 205,
  },
  {
    id: 'craft_ruins_armor',
    name: '太古幽光符文甲',
    slot: 'armor',
    biome: 'ruins',
    rarity: 'legendary',
    icon: './icons/ruins_armor.jpg',
    goldCost: 72000000,
    materialCost: 56,
    minStage: 205,
  },
  {
    id: 'craft_ruins_accessory',
    name: '星界裁決星盤墜',
    slot: 'accessory',
    biome: 'ruins',
    rarity: 'legendary',
    icon: './icons/ruins_accessory.jpg',
    goldCost: 185000000,
    materialCost: 64,
    minStage: 225,
  },

  // Sanctum (251 - 300)
  {
    id: 'craft_sanctum_weapon',
    name: '雲巔創世聖劍',
    slot: 'weapon',
    biome: 'sanctum',
    rarity: 'legendary',
    icon: './icons/sanctum_weapon.jpg',
    goldCost: 980000000,
    materialCost: 68,
    minStage: 255,
  },
  {
    id: 'craft_sanctum_armor',
    name: '星穹聖殿熾天使鎧',
    slot: 'armor',
    biome: 'sanctum',
    rarity: 'legendary',
    icon: './icons/sanctum_armor.jpg',
    goldCost: 920000000,
    materialCost: 68,
    minStage: 255,
  },
  {
    id: 'craft_sanctum_accessory',
    name: '創世神龍光輪徽章',
    slot: 'accessory',
    biome: 'sanctum',
    rarity: 'legendary',
    icon: './icons/sanctum_accessory.jpg',
    goldCost: 2400000000,
    materialCost: 78,
    minStage: 275,
  },
];

export function isRecipeUnlocked(recipe: CraftRecipe, maxStageReached: number): boolean {
  return Math.max(1, Math.floor(maxStageReached)) >= recipe.minStage;
}

export function getRecipeEffectiveStage(recipe: CraftRecipe, currentStage: number): number {
  const safeStage = Math.max(1, Math.floor(currentStage));
  const biomeCap = BIOMES[recipe.biome].endStage;
  if (recipe.biome === BIOME_ORDER[BIOME_ORDER.length - 1] && safeStage > biomeCap) {
    return Math.max(safeStage, recipe.minStage);
  }
  return Math.min(biomeCap, Math.max(safeStage, recipe.minStage));
}

export function getRecipeDynamicCost(
  recipe: CraftRecipe,
  currentStage: number,
): { goldCost: number; materialCost: number; effectiveStage: number } {
  const effectiveStage = getRecipeEffectiveStage(recipe, currentStage);
  const rarityMult =
    recipe.rarity === 'legendary' ? 2.35 : recipe.rarity === 'epic' ? 1.55 : 1.0;
  const goldCost = Math.max(
    180,
    Math.round(220 * Math.pow(1.052, Math.max(0, effectiveStage - 1)) * rarityMult),
  );
  const endlessExtraMat = Math.floor(Math.max(0, effectiveStage - CAMPAIGN_MAX_STAGE) / 10) * 2;
  const materialCost = recipe.materialCost + endlessExtraMat;
  return { goldCost, materialCost, effectiveStage };
}

export function getRecipePreviewPower(recipe: CraftRecipe, currentStage: number): number {
  const effectiveStage = getRecipeEffectiveStage(recipe, currentStage);
  const previewItem = createEquipmentItem(
    effectiveStage,
    recipe.biome,
    recipe.slot,
    recipe.rarity,
    recipe.name,
  );
  return previewItem.powerScore;
}

export function craftEquipment(recipe: CraftRecipe, currentStage: number): EquipmentItem {
  const effectiveStage = getRecipeEffectiveStage(recipe, currentStage);
  return createEquipmentItem(
    effectiveStage,
    recipe.biome,
    recipe.slot,
    recipe.rarity,
    recipe.name,
  );
}
