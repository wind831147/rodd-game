import { playSfx } from '../audio';
import { pushLog } from '../../shared/format';
import type { EquipSlot, EquipmentItem, GameSlice, Rarity } from '../../shared/types';
import {
  DEFAULT_DISMANTLE_RARITIES,
  INITIAL_EQUIPPED,
  RARITY_META,
  normalizeItem,
} from './equipmentData';

export interface EquipmentSlice {
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  dismantleRarities: Record<Rarity, boolean>;
  equipItem: (uid: string) => void;
  autoEquipBest: () => void;
  dismantleItem: (uid: string) => void;
  dismantleAllLower: () => void;
  dismantleByRarities: (rarities: Rarity[]) => { count: number; goldGain: number; matGain: number };
  setDismantleRarities: (next: Record<Rarity, boolean>) => void;
}

export const createEquipmentSlice: GameSlice<EquipmentSlice> = (set, get) => ({
  equipped: { ...INITIAL_EQUIPPED },
  inventory: [],
  dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES },

  setDismantleRarities: (next) => {
    playSfx('button', get().muted, get().biome);
    set({
      dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES, ...next },
      lastSavedAt: Date.now(),
    });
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

  autoEquipBest: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    const equipped = { ...s.equipped };
    let inventory = [...s.inventory];

    const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
    for (const slot of slots) {
      const candidates = inventory.filter((i) => i.slot === slot);
      if (candidates.length === 0) continue;
      candidates.sort((a, b) => b.powerScore - a.powerScore);
      const best = candidates[0];
      const cur = equipped[slot];
      if (!cur || best.powerScore > cur.powerScore) {
        inventory = inventory.filter((i) => i.uid !== best.uid);
        if (cur) inventory.push(cur);
        equipped[slot] = normalizeItem(best);
      }
    }
    set({ equipped, inventory, lastSavedAt: Date.now() });
  },

  dismantleItem: (uid) => {
    const s = get();
    const item = s.inventory.find((i) => i.uid === uid);
    if (!item) return;
    playSfx('dismantle', s.muted, s.biome);
    const meta = RARITY_META[item.rarity];
    set({
      inventory: s.inventory.filter((i) => i.uid !== uid),
      gold: s.gold + meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5)),
      materials: s.materials + meta.dismantleMat,
      lastSavedAt: Date.now(),
    });
  },

  dismantleAllLower: () => {
    const s = get();
    let goldAdd = 0;
    let matAdd = 0;
    const kept: EquipmentItem[] = [];
    for (const item of s.inventory) {
      const cur = s.equipped[item.slot];
      if (cur && item.powerScore <= cur.powerScore) {
        const meta = RARITY_META[item.rarity];
        goldAdd += meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5));
        matAdd += meta.dismantleMat;
      } else {
        kept.push(item);
      }
    }
    if (goldAdd > 0 || matAdd > 0) {
      playSfx('dismantle', s.muted, s.biome);
    }
    set({
      inventory: kept,
      gold: s.gold + goldAdd,
      materials: s.materials + matAdd,
      logs:
        goldAdd > 0 || matAdd > 0
          ? pushLog(s.logs, 'loot', `批次分解完成：+${goldAdd} 金幣、+${matAdd} 素材`)
          : s.logs,
      lastSavedAt: Date.now(),
    });
  },

  dismantleByRarities: (rarities) => {
    const s = get();
    if (!rarities || rarities.length === 0) {
      return { count: 0, goldGain: 0, matGain: 0 };
    }
    const raritySet = new Set<Rarity>(rarities);
    let count = 0;
    let goldGain = 0;
    let matGain = 0;
    const kept: EquipmentItem[] = [];

    for (const item of s.inventory) {
      const cur = s.equipped[item.slot];
      const isBetterThanEquipped = !cur || item.powerScore > cur.powerScore;
      if (raritySet.has(item.rarity) && !isBetterThanEquipped) {
        const meta = RARITY_META[item.rarity];
        count += 1;
        goldGain += meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5));
        matGain += meta.dismantleMat;
      } else {
        kept.push(item);
      }
    }

    if (count === 0) {
      return { count: 0, goldGain: 0, matGain: 0 };
    }

    playSfx('dismantle', s.muted, s.biome);
    const labels = rarities.map((r) => RARITY_META[r].label).join('／');
    set({
      inventory: kept,
      gold: s.gold + goldGain,
      materials: s.materials + matGain,
      logs: pushLog(
        s.logs,
        'loot',
        `♻️ 品質篩選分解（${labels}）共 ${count} 件：+${goldGain.toLocaleString()} 金幣、+${matGain} 素材`,
      ),
      lastSavedAt: Date.now(),
    });
    return { count, goldGain, matGain };
  },
});
