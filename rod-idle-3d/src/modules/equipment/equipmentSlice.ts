import { playSfx } from '../audio';
import { computeHeroStats } from '../hero/heroData';
import { getAppliedSkillVariant } from '../skills/skillSets';
import { pushLog } from '../../shared/format';
import type {
  EquipAffixId,
  EquipSlot,
  EquipmentItem,
  GameSlice,
  GameState,
  Rarity,
  SalvageUndo,
} from '../../shared/types';
import {
  getUndoBlock,
  isStrongerThanWorn,
  putBack,
  sumSalvageRewards,
} from './bag';
import {
  AFFIX_META,
  BIOME_AFFIX_MAP,
  findBestBagItemWithAffix,
  getProtectedAffixUids,
  planAutoEquipBest,
} from './equipmentAffixes';
import {
  DEFAULT_DISMANTLE_RARITIES,
  INITIAL_EQUIPPED,
  RARITY_META,
  getDismantleBatch,
  normalizeItem,
} from './equipmentData';

let salvageId = 0;

/** Every salvage button ends here, so each one pays the same, is logged and can be taken back */
function commitSalvage(
  set: (partial: Partial<GameState>) => void,
  s: GameState,
  shouldTake: (item: EquipmentItem) => boolean,
  verb: string,
): { count: number; goldGain: number; matGain: number } {
  const taken: SalvageUndo['taken'] = [];
  s.inventory.forEach((item, index) => {
    if (shouldTake(item)) taken.push({ item, index });
  });
  if (taken.length === 0) return { count: 0, goldGain: 0, matGain: 0 };

  playSfx('dismantle', s.muted, s.biome);
  const { gold, mat } = sumSalvageRewards(taken.map((t) => t.item));
  salvageId += 1;
  set({
    inventory: s.inventory.filter((item) => !shouldTake(item)),
    gold: s.gold + gold,
    materials: s.materials + mat,
    salvageUndo: { id: salvageId, at: performance.now(), taken, gold, mat },
    logs: pushLog(
      s.logs,
      'loot',
      `♻️ ${verb}共 ${taken.length} 件：+${gold.toLocaleString()} 金幣${mat > 0 ? `、+${mat} 素材` : ''}`,
    ),
    lastSavedAt: Date.now(),
  });
  return { count: taken.length, goldGain: gold, matGain: mat };
}

export interface EquipmentSlice {
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  dismantleRarities: Record<Rarity, boolean>;
  autoEquipStronger: boolean;
  equipItem: (uid: string) => void;
  equipAffixItem: (affixId: EquipAffixId) => boolean;
  autoEquipBest: () => void;
  dismantleItem: (uid: string) => void;
  dismantleAllLower: () => void;
  dismantleByRarities: (rarities: Rarity[]) => { count: number; goldGain: number; matGain: number };
  setDismantleRarities: (next: Record<Rarity, boolean>) => void;
  setAutoEquipStronger: (enabled: boolean) => void;
  salvageUndo: SalvageUndo | null;
  /** Takes the last salvage back. False when that is no longer possible in full */
  undoSalvage: () => boolean;
  clearSalvageUndo: (id: number) => void;
}

export const createEquipmentSlice: GameSlice<EquipmentSlice> = (set, get) => ({
  equipped: { ...INITIAL_EQUIPPED },
  inventory: [],
  dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES },
  autoEquipStronger: false,
  salvageUndo: null,

  setDismantleRarities: (next) => {
    playSfx('button', get().muted, get().biome);
    set({
      dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES, ...next },
      lastSavedAt: Date.now(),
    });
  },

  setAutoEquipStronger: (enabled) => {
    playSfx('button', get().muted, get().biome);
    set({ autoEquipStronger: Boolean(enabled), lastSavedAt: Date.now() });
    if (enabled) get().autoEquipBest();
  },

  equipItem: (uid) => {
    const s = get();
    const item = s.inventory.find((i) => i.uid === uid);
    if (!item) return;
    playSfx('button', s.muted, s.biome);
    const prev = s.equipped[item.slot];
    const nextInv = s.inventory.filter((i) => i.uid !== uid);
    if (prev) nextInv.unshift(prev);
    set({
      equipped: { ...s.equipped, [item.slot]: normalizeItem(item) },
      inventory: nextInv,
      lastSavedAt: Date.now(),
    });
  },

  equipAffixItem: (affixId) => {
    const s = get();
    const target = findBestBagItemWithAffix(s.inventory, affixId);
    if (!target) return false;
    playSfx('button', s.muted, s.biome);
    const normalized = normalizeItem(target) ?? target;
    const prev = s.equipped[normalized.slot];
    const nextEquipped = { ...s.equipped, [normalized.slot]: normalized };
    const nextInv = s.inventory.filter((i) => i.uid !== normalized.uid);
    if (prev) nextInv.unshift(prev);

    const hero = s.party[0];
    const warCryVariant = getAppliedSkillVariant(s, 'war_cry');
    let nextParty = s.party;
    if (hero && hero.hp > 0) {
      const oldStats = computeHeroStats(
        hero,
        s.equipped,
        s.warCryRemaining > 0,
        s.skills.war_cry.level,
        s.heroDebuffs,
        warCryVariant,
      );
      const newStats = computeHeroStats(
        hero,
        nextEquipped,
        s.warCryRemaining > 0,
        s.skills.war_cry.level,
        s.heroDebuffs,
        warCryVariant,
      );
      const hpRatio = Math.max(0, Math.min(1, hero.hp / Math.max(1, oldStats.maxHp)));
      const nextHp = Math.max(1, Math.min(newStats.maxHp, Math.round(newStats.maxHp * hpRatio)));
      nextParty = [{ ...hero, hp: nextHp }, ...s.party.slice(1)];
    }

    const meta = AFFIX_META[affixId];
    set({
      equipped: nextEquipped,
      inventory: nextInv,
      party: nextParty,
      logs: pushLog(
        s.logs,
        'system',
        `⚡ 已穿戴破盾裝備【${meta.shortLabel}】${normalized.name}（可破除 ${meta.sealName}）`,
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },

  autoEquipBest: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    const planned = planAutoEquipBest(s.inventory, s.equipped, BIOME_AFFIX_MAP[s.biome]);
    const equipped: Record<EquipSlot, EquipmentItem | null> = {
      weapon: normalizeItem(planned.equipped.weapon),
      armor: normalizeItem(planned.equipped.armor),
      accessory: normalizeItem(planned.equipped.accessory),
    };
    set({ equipped, inventory: planned.inventory, lastSavedAt: Date.now() });
  },

  dismantleItem: (uid) => {
    commitSalvage(set, get(), (item) => item.uid === uid, '分解');
  },

  dismantleAllLower: () => {
    const s = get();
    const protectedAffixUids = getProtectedAffixUids(s.inventory, s.equipped);
    commitSalvage(
      set,
      s,
      (item) =>
        s.equipped[item.slot] !== null &&
        !isStrongerThanWorn(item, s.equipped) &&
        !protectedAffixUids.has(item.uid),
      '批次分解',
    );
  },

  dismantleByRarities: (rarities) => {
    const s = get();
    const { kept } = getDismantleBatch(s.inventory, s.equipped, rarities ?? []);
    const keptItems = new Set(kept);
    const labels = rarities.map((r) => RARITY_META[r].label).join('／');
    return commitSalvage(
      set,
      s,
      (item) => !keptItems.has(item),
      `品質篩選分解（${labels}）`,
    );
  },

  undoSalvage: () => {
    const s = get();
    const undo = s.salvageUndo;
    if (!undo || getUndoBlock(s, performance.now()) !== null) return false;
    playSfx('button', s.muted, s.biome);
    set({
      inventory: putBack(s.inventory, undo.taken),
      gold: s.gold - undo.gold,
      materials: s.materials - undo.mat,
      salvageUndo: null,
      logs: pushLog(
        s.logs,
        'loot',
        `↩️ 已復原 ${undo.taken.length} 件裝備：-${undo.gold.toLocaleString()} 金幣${undo.mat > 0 ? `、-${undo.mat} 素材` : ''}`,
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },

  clearSalvageUndo: (id) => {
    if (get().salvageUndo?.id === id) set({ salvageUndo: null });
  },
});
