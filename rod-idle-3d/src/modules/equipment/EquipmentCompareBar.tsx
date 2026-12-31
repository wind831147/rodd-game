import { formatCompactNum, formatNum } from '../../shared/format';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import type { EquipmentItem } from '../../shared/types';
import { AFFIX_META, getItemAffix } from './equipmentAffixes';
import { RARITY_META, SLOT_EMPTY_ICONS, SLOT_LABELS, getEquipmentIcon } from './equipmentData';

interface EquipmentCompareBarProps {
  equippedItem: EquipmentItem | null;
  selectedItem: EquipmentItem | null;
  isProtectedAffix?: boolean;
  onEquipSelected: () => void;
  onDismantleSelected: () => void;
}

interface StatRowDef {
  label: string;
  curVal: number;
  selVal: number;
  isPercent?: boolean;
}

function formatStatVal(val: number, isPercent?: boolean): string {
  if (isPercent) return `${Math.round(val * 100)}%`;
  return formatNum(val);
}

function formatDiffText(diff: number, isPercent?: boolean): string {
  if (Math.abs(diff) < (isPercent ? 0.0001 : 0.5)) return '±0';
  const sign = diff > 0 ? '+' : '-';
  const abs = Math.abs(diff);
  const valStr = isPercent ? `${Math.round(abs * 100)}%` : formatCompactNum(abs);
  return `${sign}${valStr} ${diff > 0 ? '▲' : '▼'}`;
}

export function EquipmentCompareBar({
  equippedItem,
  selectedItem,
  isProtectedAffix = false,
  onEquipSelected,
  onDismantleSelected,
}: EquipmentCompareBarProps) {
  const { armedKey, press } = useTimedConfirm();
  if (!selectedItem) {
    return (
      <div className="equip-compare-bar">
        <div className="equip-compare-placeholder">
          👆 點選左側已裝備圖示查看詳情，或點選右側背包格展開雙欄屬性比較
        </div>
      </div>
    );
  }

  const powerGain = selectedItem.powerScore - (equippedItem?.powerScore ?? 0);
  // One press salvages plain items, the undo covers a slip. These are worth a two-step confirm
  const isPrecious = powerGain > 0 || selectedItem.rarity === 'legendary' || isProtectedAffix;
  const selMeta = RARITY_META[selectedItem.rarity];
  const eqMeta = equippedItem ? RARITY_META[equippedItem.rarity] : null;
  const eqAffixId = equippedItem ? getItemAffix(equippedItem) : undefined;
  const selAffixId = getItemAffix(selectedItem);
  const eqAffix = eqAffixId ? AFFIX_META[eqAffixId] : null;
  const selAffix = selAffixId ? AFFIX_META[selAffixId] : null;

  const statRows: StatRowDef[] = [
    {
      label: '總戰力',
      curVal: equippedItem?.powerScore ?? 0,
      selVal: selectedItem.powerScore,
    },
    {
      label: '攻擊 ATK',
      curVal: equippedItem?.atkBonus ?? 0,
      selVal: selectedItem.atkBonus,
    },
    {
      label: '攻擊加成 ATK%',
      curVal: equippedItem?.atkPct ?? 0,
      selVal: selectedItem.atkPct ?? 0,
      isPercent: true,
    },
    {
      label: '生命 HP',
      curVal: equippedItem?.hpBonus ?? 0,
      selVal: selectedItem.hpBonus,
    },
    {
      label: '生命加成 HP%',
      curVal: equippedItem?.hpPct ?? 0,
      selVal: selectedItem.hpPct ?? 0,
      isPercent: true,
    },
    {
      label: '防禦 DEF',
      curVal: equippedItem?.defBonus ?? 0,
      selVal: selectedItem.defBonus,
    },
    {
      label: '防禦加成 DEF%',
      curVal: equippedItem?.defPct ?? 0,
      selVal: selectedItem.defPct ?? 0,
      isPercent: true,
    },
    {
      label: '暴擊 CRIT',
      curVal: equippedItem?.critBonus ?? 0,
      selVal: selectedItem.critBonus,
      isPercent: true,
    },
  ].filter((r) => r.label === '總戰力' || r.curVal > 0 || r.selVal > 0);

  return (
    <div className="equip-compare-bar has-selection equip-dual-compare">
      {/* Left column: Currently Equipped */}
      <div className="equip-compare-col equip-compare-left">
        <div className="equip-compare-col-tag">已裝備（{SLOT_LABELS[selectedItem.slot]}）</div>
        {equippedItem && eqMeta ? (
          <>
            <div className="equip-compare-col-head">
              <div
                className="equip-icon-frame equip-icon-xs"
                style={{
                  borderColor: eqMeta.color,
                  boxShadow: `0 0 8px ${eqMeta.color}55`,
                }}
              >
                <img
                  className="equip-icon-img"
                  src={equippedItem.icon || getEquipmentIcon(equippedItem.biome, equippedItem.slot)}
                  alt={equippedItem.name}
                />
              </div>
              <div className="equip-compare-col-title">
                <span className="equip-compare-name" style={{ color: eqMeta.color }}>
                  {equippedItem.name}
                </span>
                <span className="equip-compare-sub">
                  {eqMeta.label} · #{equippedItem.stageFound}
                </span>
              </div>
            </div>
            <div className="equip-compare-stat-list">
              {statRows.map((row) => (
                <div key={row.label} className="equip-compare-stat-line">
                  <span className="equip-stat-k">{row.label}</span>
                  <span className="equip-stat-v">{formatStatVal(row.curVal, row.isPercent)}</span>
                </div>
              ))}
            </div>
            {eqAffix && (
              <div className="equip-affix-pill" style={{ borderColor: `${eqAffix.color}88` }}>
                <div className="equip-affix-pill-title" style={{ color: eqAffix.color }}>
                  {eqAffix.shortLabel}
                </div>
                <div className="equip-affix-pill-desc">
                  破除 #{eqAffix.bossStage} {eqAffix.sealName}・{eqAffix.passiveEffect}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="equip-compare-empty-slot">
            <span className="equip-compare-empty-icon">{SLOT_EMPTY_ICONS[selectedItem.slot]}</span>
            <span>目前此部位未穿戴裝備</span>
          </div>
        )}
      </div>

      {/* Right column: Selected Bag Item + Red(better)/Green(worse) diffs + Actions */}
      <div className="equip-compare-col equip-compare-right">
        <div className="equip-compare-col-tag selected-tag">選中裝備（背包）</div>
        <div className="equip-compare-col-head">
          <div
            className="equip-icon-frame equip-icon-xs"
            style={{
              borderColor: selMeta.color,
              boxShadow: `0 0 8px ${selMeta.color}66`,
            }}
          >
            <img
              className="equip-icon-img"
              src={selectedItem.icon || getEquipmentIcon(selectedItem.biome, selectedItem.slot)}
              alt={selectedItem.name}
            />
          </div>
          <div className="equip-compare-col-title">
            <span className="equip-compare-name" style={{ color: selMeta.color }}>
              {selectedItem.name}
            </span>
            <span className="equip-compare-sub">
              {selMeta.label} · #{selectedItem.stageFound}
            </span>
          </div>
        </div>

        <div className="equip-compare-stat-list">
          {statRows.map((row) => {
            const diff = row.selVal - row.curVal;
            const threshold = row.isPercent ? 0.0001 : 0.5;
            // Strictly Red for better (>0), Green for worse (<0) per V6 spec
            const diffClass =
              diff > threshold ? 'diff-better' : diff < -threshold ? 'diff-worse' : 'diff-flat';
            return (
              <div key={row.label} className="equip-compare-stat-line">
                <span className="equip-stat-k">{row.label}</span>
                <span className="equip-stat-v-wrap">
                  <span className="equip-stat-v">{formatStatVal(row.selVal, row.isPercent)}</span>
                  <span className={`equip-stat-diff ${diffClass}`}>
                    {formatDiffText(diff, row.isPercent)}
                  </span>
                </span>
              </div>
            );
          })}
        </div>

        {selAffix && (
          <div className="equip-affix-pill" style={{ borderColor: `${selAffix.color}88` }}>
            <div className="equip-affix-pill-title" style={{ color: selAffix.color }}>
              {selAffix.shortLabel}
              {isProtectedAffix && <span>🛡️</span>}
            </div>
            <div className="equip-affix-pill-desc">
              破除 #{selAffix.bossStage} {selAffix.sealName}・{selAffix.passiveEffect}
            </div>
          </div>
        )}

        <div className="equip-compare-right-actions">
          <button type="button" className="hud-btn hud-btn-gold" onClick={onEquipSelected}>
            裝備
          </button>
          <button
            type="button"
            className="hud-btn hud-btn-danger"
            onKeyDown={blockHeldKey}
            onClick={() =>
              isPrecious ? press(selectedItem.uid, onDismantleSelected) : onDismantleSelected()
            }
          >
            {isPrecious && armedKey === selectedItem.uid
              ? isProtectedAffix
                ? '確認？含詞條'
                : powerGain > 0
                  ? `確認？強 ${formatCompactNum(powerGain)}`
                  : '確認？傳說'
              : '分解'}
          </button>
        </div>
      </div>
    </div>
  );
}
