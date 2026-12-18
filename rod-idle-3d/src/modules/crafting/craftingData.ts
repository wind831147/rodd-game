import { BIOMES } from '../world/worldData';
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
    materialCost: 6,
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
    materialCost: 6,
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
    materialCost: 10,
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
    materialCost: 14,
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
    materialCost: 14,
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
    materialCost: 22,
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
    materialCost: 28,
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
    materialCost: 28,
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
    materialCost: 35,
    minStage: 125,
  },
];

export function getRecipeEffectiveStage(recipe: CraftRecipe, currentStage: number): number {
  const biomeCap = BIOMES[recipe.biome].endStage;
  return Math.min(biomeCap, Math.max(currentStage, recipe.minStage));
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
