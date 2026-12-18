import { useMemo, useState } from 'react';
import { formatCompactNum, formatItemStats, formatNum } from '../../shared/format';
import type { EquipSlot, Rarity } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import {
  DEFAULT_DISMANTLE_RARITIES,
  RARITY_META,
  RARITY_ORDER,
  SLOT_EMPTY_ICONS,
  SLOT_LABELS,
  getEquipmentIcon,
  getItemDismantleReward,
} from './equipmentData';
import { BatchDismantleModal, EquippedDetailModal } from './EquipmentModals';
import './equipment.css';

const EQUIP_CAT_TABS: { id: 'all' | EquipSlot; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'weapon', label: '大劍' },
  { id: 'armor', label: '護甲' },
  { id: 'accessory', label: '飾品' },
];

const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];

export function EquipmentPanel() {
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const equipItem = useGameStore((s) => s.equipItem);
  const autoEquipBest = useGameStore((s) => s.autoEquipBest);
  const dismantleItem = useGameStore((s) => s.dismantleItem);
  const dismantleByRarities = useGameStore((s) => s.dismantleByRarities);

  const [category, setCategory] = useState<'all' | EquipSlot>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [inspectedEquippedSlot, setInspectedEquippedSlot] = useState<EquipSlot | null>(null);
  const [dismantleModalOpen, setDismantleModalOpen] = useState(false);
  const [selectedRarities, setSelectedRarities] = useState<Record<Rarity, boolean>>({
    ...DEFAULT_DISMANTLE_RARITIES,
  });

  const filteredInventory = useMemo(
    () => (category === 'all' ? inventory : inventory.filter((item) => item.slot === category)),
    [inventory, category],
  );

  const selectedItem = useMemo(
    () => inventory.find((item) => item.uid === selectedUid) ?? null,
    [inventory, selectedUid],
  );

  const dismantlePreview = useMemo(() => {
    const byRarity: Record<Rarity, number> = {
      common: 0,
      rare: 0,
      epic: 0,
      legendary: 0,
    };
    let count = 0;
    let goldGain = 0;
    let matGain = 0;

    for (const item of inventory) {
      byRarity[item.rarity] += 1;
      if (selectedRarities[item.rarity]) {
        const reward = getItemDismantleReward(item);
        count += 1;
        goldGain += reward.gold;
        matGain += reward.mat;
      }
    }

    return { byRarity, count, goldGain, matGain };
  }, [inventory, selectedRarities]);

  const handleOpenDismantleModal = () => {
    setSelectedRarities({ ...DEFAULT_DISMANTLE_RARITIES });
    setDismantleModalOpen(true);
  };

  const handleToggleRarity = (rarity: Rarity) => {
    setSelectedRarities((prev) => ({ ...prev, [rarity]: !prev[rarity] }));
  };

  const handleConfirmDismantle = () => {
    const activeRarities = RARITY_ORDER.filter((r) => selectedRarities[r]);
    if (activeRarities.length === 0 || dismantlePreview.count === 0) return;
    dismantleByRarities(activeRarities);
    if (selectedItem && selectedRarities[selectedItem.rarity]) {
      setSelectedUid(null);
    }
    setDismantleModalOpen(false);
  };

  const handleEquipSelected = () => {
    if (!selectedItem) return;
    equipItem(selectedItem.uid);
    setSelectedUid(null);
  };

  const handleDismantleSelected = () => {
    if (!selectedItem) return;
    dismantleItem(selectedItem.uid);
    setSelectedUid(null);
  };

  const selectedEquipped = selectedItem ? equipped[selectedItem.slot] : null;
  const selectedPowerDiff = selectedItem
    ? selectedItem.powerScore - (selectedEquipped?.powerScore ?? 0)
    : 0;
  const inspectedEquippedItem = inspectedEquippedSlot ? equipped[inspectedEquippedSlot] : null;

  return (
    <>
      <div className="tab-sticky-top equip-top-toolbar">
        <span className="equip-bag-counter">背包 {inventory.length}/40</span>
        <div className="equip-toolbar-actions">
          <button type="button" className="hud-btn hud-btn-gold" onClick={autoEquipBest}>
            ⚡ 一鍵裝備
          </button>
          <button
            type="button"
            className="hud-btn hud-btn-danger"
            onClick={handleOpenDismantleModal}
          >
            ♻️ 一鍵分解
          </button>
        </div>
      </div>

      <div className="equip-split-layout">
        <div className="equip-left-col" aria-label="已穿戴裝備">
          {EQUIP_SLOTS.map((slot) => {
            const item = equipped[slot];
            const color = item ? RARITY_META[item.rarity].color : 'rgba(148,163,184,0.28)';
            const isComparing = selectedItem?.slot === slot;
            return (
              <button
                key={slot}
                type="button"
                className={`equip-equipped-card ${isComparing ? 'is-comparing' : ''}`}
                style={{
                  borderColor: isComparing ? '#fde047' : color,
                  boxShadow: isComparing
                    ? '0 0 14px rgba(253, 224, 71, 0.35)'
                    : item
                      ? `0 0 10px ${color}24`
                      : undefined,
                }}
                onClick={() => {
                  if (item) {
                    setInspectedEquippedSlot(slot);
                  } else {
                    setCategory((prev) => (prev === slot ? 'all' : slot));
                  }
                }}
                title={item ? `點擊查看【${item.name}】詳細資訊` : `篩選${SLOT_LABELS[slot]}`}
              >
                <div className="equip-equipped-head">
                  <span className="equip-slot-label">{SLOT_LABELS[slot]}</span>
                  {item && (
                    <span className="equip-rarity-chip" style={{ color }}>
                      {RARITY_META[item.rarity].label}
                    </span>
                  )}
                </div>
                {item ? (
                  <div className="equip-equipped-body">
                    <div
                      className="equip-icon-frame equip-icon-sm"
                      style={{
                        borderColor: color,
                        boxShadow: `0 0 10px ${color}66, inset 0 0 5px ${color}33`,
                      }}
                    >
                      <img
                        className="equip-icon-img"
                        src={item.icon || getEquipmentIcon(item.biome, item.slot)}
                        alt={item.name}
                      />
                    </div>
                    <div className="equip-equipped-info">
                      <div className="equip-item-name" style={{ color }}>
                        {item.name}
                      </div>
                      <div className="equip-item-power">戰力 {formatCompactNum(item.powerScore)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="equip-equipped-body">
                    <div className="equip-icon-empty equip-icon-sm" aria-hidden="true">
                      {SLOT_EMPTY_ICONS[slot]}
                    </div>
                    <div className="equip-empty-text">未裝備</div>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="equip-right-col">
          <div className="equip-cat-tabs" role="tablist" aria-label="裝備部位篩選">
            {EQUIP_CAT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                className={`equip-cat-tab ${category === tab.id ? 'active' : ''}`}
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="equip-inv-grid-scroll">
            {filteredInventory.length === 0 ? (
              <div className="equip-inv-empty">
                {inventory.length === 0
                  ? '尚無閒置裝備，擊敗魔物或鍛造可獲得新裝備。'
                  : `目前沒有閒置的${category === 'all' ? '' : SLOT_LABELS[category]}裝備。`}
              </div>
            ) : (
              <div className="equip-inv-grid">
                {filteredInventory.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const curPower = equipped[item.slot]?.powerScore ?? 0;
                  const isUpgrade = item.powerScore > curPower;
                  const isSelected = selectedItem?.uid === item.uid;
                  return (
                    <button
                      key={item.uid}
                      type="button"
                      className={`equip-tile ${isSelected ? 'selected' : ''}`}
                      style={{
                        borderColor: isSelected ? '#ffffff' : meta.color,
                        boxShadow: isSelected
                          ? `0 0 0 2px #facc15, 0 0 14px ${meta.color}99`
                          : `0 0 10px ${meta.color}4d, inset 0 0 6px ${meta.color}33`,
                      }}
                      onClick={() =>
                        setSelectedUid((prev) => (prev === item.uid ? null : item.uid))
                      }
                      title={`${item.name}（戰力 ${formatNum(item.powerScore)}）`}
                    >
                      <img
                        className="equip-tile-img"
                        src={item.icon || getEquipmentIcon(item.biome, item.slot)}
                        alt={item.name}
                      />
                      {isUpgrade && (
                        <span className="equip-tile-up" aria-label="戰力高於目前裝備">
                          ▲
                        </span>
                      )}
                      <span className="equip-tile-power">{formatCompactNum(item.powerScore)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={`equip-compare-bar ${selectedItem ? 'has-selection' : ''}`}>
        {selectedItem ? (
          <>
            <div className="equip-compare-main">
              <div
                className="equip-icon-frame equip-icon-xs"
                style={{
                  borderColor: RARITY_META[selectedItem.rarity].color,
                  boxShadow: `0 0 8px ${RARITY_META[selectedItem.rarity].color}66`,
                }}
              >
                <img
                  className="equip-icon-img"
                  src={selectedItem.icon || getEquipmentIcon(selectedItem.biome, selectedItem.slot)}
                  alt={selectedItem.name}
                />
              </div>
              <div className="equip-compare-info">
                <div className="equip-compare-title-row">
                  <span
                    className="equip-compare-name"
                    style={{ color: RARITY_META[selectedItem.rarity].color }}
                  >
                    [{SLOT_LABELS[selectedItem.slot]}] {selectedItem.name}
                  </span>
                  <span
                    className={`equip-diff-badge ${
                      selectedPowerDiff > 0 ? 'up' : selectedPowerDiff < 0 ? 'down' : 'flat'
                    }`}
                  >
                    {selectedPowerDiff > 0
                      ? `+${formatCompactNum(selectedPowerDiff)} ▲`
                      : selectedPowerDiff < 0
                        ? `-${formatCompactNum(Math.abs(selectedPowerDiff))} ▼`
                        : '±0'}
                  </span>
                </div>
                <div className="equip-compare-stats">
                  {formatItemStats(selectedItem)} · 戰力 {formatNum(selectedItem.powerScore)}
                </div>
              </div>
            </div>

            <div className="equip-compare-actions">
              <button type="button" className="hud-btn hud-btn-gold" onClick={handleEquipSelected}>
                裝備
              </button>
              <button
                type="button"
                className="hud-btn hud-btn-danger"
                onClick={handleDismantleSelected}
              >
                分解
              </button>
            </div>
          </>
        ) : (
          <div className="equip-compare-placeholder">
            👆 點選左側已裝備圖示查看詳情，或點選右側背包格比較與裝備
          </div>
        )}
      </div>

      <EquippedDetailModal
        item={inspectedEquippedItem}
        onClose={() => setInspectedEquippedSlot(null)}
        onFilterSlot={(slot) => setCategory(slot)}
      />

      <BatchDismantleModal
        open={dismantleModalOpen}
        selectedRarities={selectedRarities}
        preview={dismantlePreview}
        onToggleRarity={handleToggleRarity}
        onCancel={() => setDismantleModalOpen(false)}
        onConfirm={handleConfirmDismantle}
      />
    </>
  );
}
