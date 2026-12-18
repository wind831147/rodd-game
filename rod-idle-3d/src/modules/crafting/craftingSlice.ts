import { playSfx } from '../audio';
import { RARITY_META } from '../equipment/equipmentData';
import { pushLog } from '../../shared/format';
import type { EquipmentItem, GameSlice } from '../../shared/types';
import { CRAFT_RECIPES, craftEquipment, getRecipeDynamicCost } from './craftingData';

export interface CraftingSlice {
  craftRecipe: (recipeId: string) => EquipmentItem | null;
}

export const createCraftingSlice: GameSlice<CraftingSlice> = (set, get) => ({
  craftRecipe: (recipeId) => {
    const s = get();
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return null;
    const { goldCost, materialCost } = getRecipeDynamicCost(recipe, s.maxStageReached);
    if (s.gold < goldCost || s.materials < materialCost) return null;
    playSfx('level_up', s.muted, s.biome);
    const crafted = craftEquipment(recipe, s.maxStageReached);
    set({
      gold: s.gold - goldCost,
      materials: s.materials - materialCost,
      inventory: [crafted, ...s.inventory].slice(0, 40),
      logs: pushLog(
        s.logs,
        'loot',
        `鍛造成功！獲得【${RARITY_META[crafted.rarity].label}】${crafted.name}`,
      ),
      lastSavedAt: Date.now(),
    });
    return crafted;
  },
});
