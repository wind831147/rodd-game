import { playSfx } from '../audio';
import { describeAutoSalvage, resolveIncomingLoot } from '../equipment/bag';
import { BIOME_AFFIX_MAP } from '../equipment/equipmentAffixes';
import { RARITY_META } from '../equipment/equipmentData';
import { pushLog } from '../../shared/format';
import type { EquipmentItem, GameSlice } from '../../shared/types';
import { CRAFT_RECIPES, craftEquipment, getRecipeDynamicCost, isRecipeUnlocked } from './craftingData';

export interface CraftingSlice {
  craftRecipe: (recipeId: string) => EquipmentItem | null;
}

export const createCraftingSlice: GameSlice<CraftingSlice> = (set, get) => ({
  craftRecipe: (recipeId) => {
    const s = get();
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe || !isRecipeUnlocked(recipe, s.maxStageReached)) return null;
    const { goldCost, materialCost } = getRecipeDynamicCost(recipe, s.maxStageReached);
    if (s.gold < goldCost || s.materials < materialCost) return null;
    playSfx('level_up', s.muted, s.biome);
    const crafted = craftEquipment(recipe, s.maxStageReached);
    // The item just paid for stays, even when it is the weakest
    const bag = resolveIncomingLoot({
      equipped: s.equipped,
      inventory: s.inventory,
      incoming: [crafted],
      autoEquip: s.autoEquipStronger,
      dismantleRarities: s.dismantleRarities,
      protectUid: crafted.uid,
      protectAffix: BIOME_AFFIX_MAP[s.biome],
    });
    let logs = pushLog(
      s.logs,
      'loot',
      `鍛造成功！獲得【${RARITY_META[crafted.rarity].label}】${crafted.name}${bag.autoEquipped.length > 0 ? '（已自動穿戴）' : ''}`,
    );
    if (bag.salvaged.length > 0) {
      logs = pushLog(logs, 'loot', describeAutoSalvage(bag.salvaged, bag.gold, bag.mat));
    }
    set({
      gold: s.gold - goldCost + bag.gold,
      materials: s.materials - materialCost + bag.mat,
      equipped: bag.equipped,
      inventory: bag.inventory,
      logs,
      lastSavedAt: Date.now(),
    });
    return crafted;
  },
});
