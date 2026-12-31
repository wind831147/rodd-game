export {
  AFFIX_META,
  ALL_AFFIX_IDS,
  BIOME_AFFIX_MAP,
  DESERT_PIERCE_ARMOR_MULT,
  FOREST_BLIGHT_REGEN_MULT,
  ICE_HEARTH_DEBUFF_DURATION_MULT,
  MEGA_SEAL_DMG_TAKEN_MULT,
  MEGA_SEAL_ENEMY_ATK_MULT,
  RUINS_NULL_THORNS_MULT,
  SANCTUM_BREAKER_BERSERK_MULT,
  VOLCANO_WARD_SKILL_DMG_MULT,
  canAutoEquipCandidate,
  findBestBagItemWithAffix,
  getActiveAffixes,
  getAffixForItem,
  getItemAffix,
  getMegaBossRequiredAffix,
  getProtectedAffixUids,
  isMegaBossSealActive,
  isSlotSoleAffixCarrier,
  planAutoEquipBest,
  type EquipAffixMeta,
} from './equipmentAffixes';
export {
  DEFAULT_DISMANTLE_RARITIES,
  INITIAL_EQUIPPED,
  RARITY_META,
  RARITY_ORDER,
  SLOT_EMPTY_ICONS,
  SLOT_LABELS,
  createEquipmentItem,
  getEquipmentIcon,
  getItemDismantleReward,
  normalizeItem,
  rollEquipmentDrop,
} from './equipmentData';
export { createEquipmentSlice, type EquipmentSlice } from './equipmentSlice';
export { EquipmentPanel } from './EquipmentPanel';
export {
  BatchDismantleModal,
  EquippedDetailModal,
  type DismantlePreview,
} from './EquipmentModals';
