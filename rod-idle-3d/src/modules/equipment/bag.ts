import type { EquipAffixId, EquipSlot, EquipmentItem, Rarity, SalvageUndo } from '../../shared/types';
import {
  canAutoEquipCandidate,
  findBestBagItemWithAffix,
  getActiveAffixes,
  getItemAffix,
  getProtectedAffixUids,
} from './equipmentAffixes';
import { RARITY_META, getSalvageReward, normalizeItem } from './equipmentData';

export const BAG_CAPACITY = 40;
export const SALVAGE_UNDO_MS = 8000;

type Equipped = Record<EquipSlot, EquipmentItem | null>;

export function sumSalvageRewards(items: EquipmentItem[]): { gold: number; mat: number } {
  return items.reduce(
    (sum, item) => {
      const reward = getSalvageReward(item);
      return { gold: sum.gold + reward.gold, mat: sum.mat + reward.mat };
    },
    { gold: 0, mat: 0 },
  );
}

/** Same comparison as the ▲ mark in the bag */
export function isStrongerThanWorn(item: EquipmentItem, equipped: Equipped): boolean {
  return item.powerScore > (equipped[item.slot]?.powerScore ?? 0);
}

/**
 * Index of the item a full bag gives up: the lowest shown power among unprotected items
 * (items that are neither upgrades nor the sole unequipped copy of a special affix).
 * Only a bag full of protected items loses one, again the lowest. The oldest goes first on a tie.
 */
function findWeakest(bag: EquipmentItem[], equipped: Equipped, protectUid?: string): number {
  const protectedAffixUids = getProtectedAffixUids(bag, equipped);
  let weakest = -1;
  let weakestIsProtected = true;
  for (let i = bag.length - 1; i >= 0; i -= 1) {
    const item = bag[i];
    if (item.uid === protectUid) continue;
    const isProtected = isStrongerThanWorn(item, equipped) || protectedAffixUids.has(item.uid);
    if (
      weakest === -1 ||
      (weakestIsProtected && !isProtected) ||
      (weakestIsProtected === isProtected && item.powerScore < bag[weakest].powerScore)
    ) {
      weakest = i;
      weakestIsProtected = isProtected;
    }
  }
  return weakest;
}

/** Puts new items in front. What does not fit is salvaged for its normal value, never dropped silently */
export function addToBag(
  bag: EquipmentItem[],
  added: EquipmentItem[],
  equipped: Equipped,
  protectUid?: string,
): { inventory: EquipmentItem[]; salvaged: EquipmentItem[]; gold: number; mat: number } {
  const inventory = [...added, ...bag];
  const salvaged: EquipmentItem[] = [];
  while (inventory.length > BAG_CAPACITY) {
    const index = findWeakest(inventory, equipped, protectUid);
    salvaged.push(...inventory.splice(index, 1));
  }
  return { inventory, salvaged, ...sumSalvageRewards(salvaged) };
}

export function describeAutoSalvage(salvaged: EquipmentItem[], gold: number, mat: number): string {
  const what =
    salvaged.length === 1
      ? `【${RARITY_META[salvaged[0].rarity].label}】${salvaged[0].name}（戰力 ${salvaged[0].powerScore.toLocaleString()}）`
      : `最弱的 ${salvaged.length} 件`;
  const matPart = mat > 0 ? `、+${mat} 素材` : '';
  return `🎒 背包已滿，自動分解${what}：+${gold.toLocaleString()} 金幣${matPart}`;
}

/** Handles incoming loot with optional auto-equip of stronger pieces and full-bag salvage protection */
export function resolveIncomingLoot(params: {
  equipped: Equipped;
  inventory: EquipmentItem[];
  incoming: EquipmentItem[];
  autoEquip: boolean;
  dismantleRarities?: Record<Rarity, boolean>;
  protectUid?: string;
  /** Current chapter's seal-breaker affix: auto-equip never overwrites a worn item carrying this with a non-matching item */
  protectAffix?: EquipAffixId;
}): {
  equipped: Equipped;
  inventory: EquipmentItem[];
  autoEquipped: EquipmentItem[];
  salvaged: EquipmentItem[];
  gold: number;
  mat: number;
} {
  const equipped: Equipped = { ...params.equipped };
  const toBag: EquipmentItem[] = [];
  const autoEquipped: EquipmentItem[] = [];
  let gold = 0;
  let mat = 0;
  const salvaged: EquipmentItem[] = [];

  for (const raw of params.incoming) {
    const item = normalizeItem(raw) ?? raw;
    const displaced = equipped[item.slot];

    if (params.autoEquip && canAutoEquipCandidate(item, equipped, params.protectAffix)) {
      equipped[item.slot] = item;
      autoEquipped.push(item);
      if (displaced) {
        const displacedAffix = getItemAffix(displaced);
        const bestExisting =
          displacedAffix && !getActiveAffixes(equipped).has(displacedAffix)
            ? findBestBagItemWithAffix([...params.inventory, ...toBag], displacedAffix)
            : null;
        const keepForAffix =
          Boolean(displacedAffix) &&
          !getActiveAffixes(equipped).has(displacedAffix!) &&
          (!bestExisting || displaced.powerScore > bestExisting.powerScore);
        if (!keepForAffix && params.dismantleRarities?.[displaced.rarity]) {
          const r = getSalvageReward(displaced);
          gold += r.gold;
          mat += r.mat;
          salvaged.push(displaced);
        } else {
          toBag.push(displaced);
        }
      }
    } else {
      toBag.push(item);
    }
  }

  const protect =
    params.protectUid && !autoEquipped.some((i) => i.uid === params.protectUid)
      ? params.protectUid
      : undefined;
  const bag = toBag.length > 0 ? addToBag(params.inventory, toBag, equipped, protect) : {
    inventory: params.inventory,
    salvaged: [],
    gold: 0,
    mat: 0,
  };
  return {
    equipped,
    inventory: bag.inventory,
    autoEquipped,
    salvaged: [...salvaged, ...bag.salvaged],
    gold: gold + bag.gold,
    mat: mat + bag.mat,
  };
}

export type UndoBlock = 'expired' | 'gold' | 'materials' | 'bag';

interface UndoState {
  gold: number;
  materials: number;
  inventory: EquipmentItem[];
  salvageUndo: SalvageUndo | null;
}

/** An undo gives back everything or nothing, so any shortage blocks it */
export function getUndoBlock(s: UndoState, now: number): UndoBlock | null {
  const undo = s.salvageUndo;
  if (!undo || now - undo.at >= SALVAGE_UNDO_MS) return 'expired';
  if (s.gold < undo.gold) return 'gold';
  if (s.materials < undo.mat) return 'materials';
  if (s.inventory.length + undo.taken.length > BAG_CAPACITY) return 'bag';
  return null;
}

/** Items return to their old places; new drops keep their order around them */
export function putBack(bag: EquipmentItem[], taken: SalvageUndo['taken']): EquipmentItem[] {
  const inventory = [...bag];
  for (const { item, index } of taken) inventory.splice(Math.min(index, inventory.length), 0, item);
  return inventory;
}
