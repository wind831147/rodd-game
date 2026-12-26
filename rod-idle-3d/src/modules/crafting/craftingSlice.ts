import { playSfx } from '../audio';
import { addToBag, describeAutoSalvage } from '../equipment/bag';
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
    // The item just paid for stays, even when it is the weakest
    const bag = addToBag(s.inventory, [crafted], s.equipped, crafted.uid);
    let logs = pushLog(
      s.logs,
      'loot',
      `鍛造成功！獲得【${RARITY_META[crafted.rarity].label}】${crafted.name}`,
    );
    if (bag.salvaged.length > 0) {
      logs = pushLog(logs, 'loot', describeAutoSalvage(bag.salvaged, bag.gold, bag.mat));
    }
    set({
      gold: s.gold - goldCost + bag.gold,
      materials: s.materials - materialCost + bag.mat,
      inventory: bag.inventory,
      logs,
      lastSavedAt: Date.now(),
    });
    return crafted;
  },
});
