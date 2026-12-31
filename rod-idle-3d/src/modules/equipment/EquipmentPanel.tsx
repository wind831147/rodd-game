import { useEffect, useMemo, useState } from 'react';
import { formatCompactNum, formatNum } from '../../shared/format';
import type { EquipSlot, Rarity } from '../../shared/types';
import { blockHeldKey } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { AFFIX_META, getItemAffix, getProtectedAffixUids } from './equipmentAffixes';
import {
  RARITY_META,
  RARITY_ORDER,
  SLOT_EMPTY_ICONS,
  SLOT_LABELS,
  getEquipmentIcon,
  getDismantleBatch,
} from './equipmentData';
import { SalvageUndoBar } from './SalvageUndoBar';
import { EquipmentCompareBar } from './EquipmentCompareBar';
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
  const dismantleRarities = useGameStore((s) => s.dismantleRarities);
  const autoEquipStronger = useGameStore((s) => s.autoEquipStronger);
  const hasUndo = useGameStore((s) => s.salvageUndo !== null);
  const setDismantleRarities = useGameStore((s) => s.setDismantleRarities);
  const setAutoEquipStronger = useGameStore((s) => s.setAutoEquipStronger);
  const equipItem = useGameStore((s) => s.equipItem);
  const autoEquipBest = useGameStore((s) => s.autoEquipBest);
  const dismantleItem = useGameStore((s) => s.dismantleItem);
  const dismantleByRarities = useGameStore((s) => s.dismantleByRarities);

  const [category, setCategory] = useState<'all' | EquipSlot>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [inspectedEquippedSlot, setInspectedEquippedSlot] = useState<EquipSlot | null>(null);
  const [dismantleModalOpen, setDismantleModalOpen] = useState(false);
  const [draftRarities, setDraftRarities] = useState<Record<Rarity, boolean>>({
    ...dismantleRarities,
  });
  const [draftAutoEquip, setDraftAutoEquip] = useState<boolean>(autoEquipStronger);
  const [dismantleNotice, setDismantleNotice] = useState<string | null>(null);
  const [hideAutoTip, setHideAutoTip] = useState(false);

  useEffect(() => {
    if (!dismantleNotice) return;
    const t = window.setTimeout(() => setDismantleNotice(null), 2400);
    return () => window.clearTimeout(t);
  }, [dismantleNotice]);

  const filteredInventory = useMemo(
    () => (category === 'all' ? inventory : inventory.filter((item) => item.slot === category)),
    [inventory, category],
  );

  const selectedItem = useMemo(
    () => inventory.find((item) => item.uid === selectedUid) ?? null,
    [inventory, selectedUid],
  );

  const protectedAffixUids = useMemo(
    () => getProtectedAffixUids(inventory, equipped),
    [inventory, equipped],
  );

  const dismantlePreview = useMemo(() => {
    const byRarity: Record<Rarity, number> = {
      common: 0,
      rare: 0,
      epic: 0,
      legendary: 0,
    };
    for (const item of inventory) byRarity[item.rarity] += 1;
    // The same function the button uses, so stronger items are not counted
    const ticked = RARITY_ORDER.filter((r) => draftRarities[r]);
    const { count, goldGain, matGain } = getDismantleBatch(inventory, equipped, ticked);
    const keptStronger = ticked.reduce((sum, r) => sum + byRarity[r], 0) - count;

    return { byRarity, count, keptStronger, goldGain, matGain };
  }, [inventory, equipped, draftRarities]);

  const activeFilterLabels = useMemo(
    () =>
      RARITY_ORDER.filter((r) => dismantleRarities[r])
        .map((r) => RARITY_META[r].label)
        .join('/'),
    [dismantleRarities],
  );

  const handleOpenSettingsModal = () => {
    setDraftRarities({ ...dismantleRarities });
    setDraftAutoEquip(autoEquipStronger);
    setDismantleModalOpen(true);
  };

  const handleToggleDraftRarity = (rarity: Rarity) => {
    setDraftRarities((prev) => ({ ...prev, [rarity]: !prev[rarity] }));
  };

  const handleSelectUpToEpic = () => {
    setDraftRarities({ common: true, rare: true, epic: true, legendary: false });
  };

  const handleSaveSettings = () => {
    setDismantleRarities(draftRarities);
    if (draftAutoEquip !== autoEquipStronger) setAutoEquipStronger(draftAutoEquip);
    setDismantleModalOpen(false);
  };

  const handleInstantDismantle = () => {
    const activeRarities = RARITY_ORDER.filter((r) => dismantleRarities[r]);
    if (activeRarities.length === 0) {
      setDismantleNotice('尚未勾選分解品質，請點右側 ⚙ 設定');
      return;
    }
    const res = dismantleByRarities(activeRarities);
    if (res.count === 0) {
      setDismantleNotice(`背包無「${activeFilterLabels}」可分解`);
    } else {
      setDismantleNotice(null);
    }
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
  const inspectedEquippedItem = inspectedEquippedSlot ? equipped[inspectedEquippedSlot] : null;

  return (
    <>
      <div className="tab-sticky-top equip-top-toolbar">
        <span className="equip-bag-counter">背包 {inventory.length}/40</span>
        <div className="equip-toolbar-actions">
          <button
            type="button"
            className="hud-btn hud-btn-gold equip-left-action-btn"
            onClick={autoEquipBest}
          >
            ⚡ 一鍵裝備
          </button>
          <div className="equip-dismantle-split-btn">
            <button
              type="button"
              className="hud-btn hud-btn-danger equip-instant-dismantle-btn"
              onKeyDown={blockHeldKey}
              onClick={handleInstantDismantle}
              title={
                activeFilterLabels
                  ? `立即分解【${activeFilterLabels}】品質裝備（不詢問）`
                  : '請先點右側 ⚙ 設定品質'
              }
            >
              ♻️ 一鍵分解
            </button>
            <button
              type="button"
              className="hud-btn equip-dismantle-gear-btn"
              onClick={handleOpenSettingsModal}
              title="調整一鍵分解品質勾選"
              aria-label="調整一鍵分解品質勾選"
            >
              ⚙
            </button>
          </div>
        </div>
      </div>

      <div className={`equip-work-area ${selectedItem ? 'has-selection' : ''}`}>
        {!hideAutoTip && inventory.length >= 15 && !autoEquipStronger && !dismantleRarities.rare && (
          <div
            className="hero-build-preview-note"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}
          >
            <span>💡 提示：點右上「⚙」可開啟自動穿戴更強裝備與一鍵勾選普通～史詩分解！</span>
            <button type="button" className="hud-btn" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => setHideAutoTip(true)}>
              知道了
            </button>
          </div>
        )}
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
                        {(() => {
                          const affixId = getItemAffix(item);
                          if (!affixId) return null;
                          const am = AFFIX_META[affixId];
                          return (
                            <span
                              className="equip-slot-affix-tag"
                              style={{ color: am.color, borderColor: `${am.color}66` }}
                            >
                              {am.shortLabel}
                            </span>
                          );
                        })()}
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

          <div className={`equip-right-col ${hasUndo ? 'has-undo' : ''}`}>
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
                    const affixId = getItemAffix(item);
                    const affixMeta = affixId ? AFFIX_META[affixId] : null;
                    const isProtectedAffix = protectedAffixUids.has(item.uid);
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
                        title={`${item.name}（戰力 ${formatNum(item.powerScore)}）${affixMeta ? `｜${affixMeta.shortLabel}${isProtectedAffix ? '（唯一詞條防誤拆保護）' : ''}` : ''}`}
                      >
                        <img
                          className="equip-tile-img"
                          src={item.icon || getEquipmentIcon(item.biome, item.slot)}
                          alt={item.name}
                        />
                        {affixMeta && (
                          <span
                            className={`equip-tile-affix ${isProtectedAffix ? 'is-protected' : ''}`}
                            style={{ borderColor: `${affixMeta.color}bb` }}
                            aria-label={affixMeta.name}
                          >
                            {affixMeta.icon}
                          </span>
                        )}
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
            {dismantleNotice && !hasUndo ? (
              <span className="equip-dismantle-toast">{dismantleNotice}</span>
            ) : (
              <SalvageUndoBar />
            )}
          </div>
        </div>

        <EquipmentCompareBar
          equippedItem={selectedEquipped}
          selectedItem={selectedItem}
          isProtectedAffix={selectedItem ? protectedAffixUids.has(selectedItem.uid) : false}
          onEquipSelected={handleEquipSelected}
          onDismantleSelected={handleDismantleSelected}
        />
      </div>

      <EquippedDetailModal
        item={inspectedEquippedItem}
        onClose={() => setInspectedEquippedSlot(null)}
        onFilterSlot={(slot) => setCategory(slot)}
      />

      <BatchDismantleModal
        open={dismantleModalOpen}
        selectedRarities={draftRarities}
        autoEquipStronger={draftAutoEquip}
        preview={dismantlePreview}
        onToggleRarity={handleToggleDraftRarity}
        onSelectUpToEpic={handleSelectUpToEpic}
        onToggleAutoEquip={() => setDraftAutoEquip((v) => !v)}
        onCancel={() => setDismantleModalOpen(false)}
        onSave={handleSaveSettings}
      />
    </>
  );
}
