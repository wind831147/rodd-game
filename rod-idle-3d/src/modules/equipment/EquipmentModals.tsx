import { createPortal } from 'react-dom';
import { BIOMES } from '../world';
import { formatNum } from '../../shared/format';
import type { EquipSlot, EquipmentItem, Rarity } from '../../shared/types';
import { RARITY_META, RARITY_ORDER, SLOT_LABELS, getEquipmentIcon } from './equipmentData';
import './equipmentModals.css';

interface EquippedDetailModalProps {
  item: EquipmentItem | null;
  onClose: () => void;
  onFilterSlot: (slot: EquipSlot) => void;
}

export function EquippedDetailModal({ item, onClose, onFilterSlot }: EquippedDetailModalProps) {
  if (!item || typeof document === 'undefined') return null;

  const meta = RARITY_META[item.rarity];

  return createPortal(
    <div className="modal-backdrop equip-detail-backdrop" onClick={onClose}>
      <div
        className="modal-card glass-panel-gold equip-detail-card"
        style={{
          borderColor: meta.color,
          boxShadow: `0 18px 46px rgba(0,0,0,0.72), 0 0 28px ${meta.color}44`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="equip-detail-head">
          <div
            className="equip-icon-frame equip-detail-icon"
            style={{
              borderColor: meta.color,
              boxShadow: `0 0 18px ${meta.color}77, inset 0 0 8px ${meta.color}33`,
            }}
          >
            <img
              className="equip-icon-img"
              src={item.icon || getEquipmentIcon(item.biome, item.slot)}
              alt={item.name}
            />
          </div>
          <div className="equip-detail-title-wrap">
            <div className="equip-detail-badges">
              <span className="equip-detail-tag equipped-tag">已裝備</span>
              <span
                className="equip-detail-tag"
                style={{
                  color: meta.color,
                  borderColor: `${meta.color}66`,
                }}
              >
                {meta.label}
              </span>
              <span className="equip-detail-tag">{SLOT_LABELS[item.slot]}</span>
            </div>
            <div className="equip-detail-name" style={{ color: meta.color }}>
              {item.name}
            </div>
            <div className="equip-detail-meta">
              {BIOMES[item.biome].name}・取得關卡 #{item.stageFound}
            </div>
          </div>
        </div>

        <div className="equip-detail-power-box">
          <span>裝備總戰力</span>
          <strong>⚔️ {formatNum(item.powerScore)}</strong>
        </div>

        <div className="equip-detail-stats-grid">
          {item.atkBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>攻擊力 ATK</span>
              <strong>+{formatNum(item.atkBonus)}</strong>
            </div>
          )}
          {item.hpBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>最大生命 HP</span>
              <strong>+{formatNum(item.hpBonus)}</strong>
            </div>
          )}
          {item.defBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>防禦力 DEF</span>
              <strong>+{formatNum(item.defBonus)}</strong>
            </div>
          )}
          {item.critBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>暴擊率 CRIT</span>
              <strong>+{Math.round(item.critBonus * 100)}%</strong>
            </div>
          )}
        </div>

        <div className="equip-detail-actions">
          <button
            type="button"
            className="hud-btn hud-btn-gold"
            onClick={() => {
              onFilterSlot(item.slot);
              onClose();
            }}
          >
            🔍 篩選同部位背包
          </button>
          <button type="button" className="hud-btn" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export interface DismantlePreview {
  byRarity: Record<Rarity, number>;
  count: number;
  goldGain: number;
  matGain: number;
}

interface BatchDismantleModalProps {
  open: boolean;
  selectedRarities: Record<Rarity, boolean>;
  preview: DismantlePreview;
  onToggleRarity: (rarity: Rarity) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function BatchDismantleModal({
  open,
  selectedRarities,
  preview,
  onToggleRarity,
  onCancel,
  onConfirm,
}: BatchDismantleModalProps) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="modal-backdrop dismantle-modal-backdrop" onClick={onCancel}>
      <div
        className="modal-card glass-panel-gold dismantle-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-title">♻️ 品質篩選一鍵分解</div>
        <p className="dismantle-modal-desc">
          勾選要批次分解的背包品質（身上已穿戴裝備絕不會被分解）：
        </p>

        <div className="dismantle-rarity-list">
          {RARITY_ORDER.map((rarity) => {
            const meta = RARITY_META[rarity];
            const checked = selectedRarities[rarity];
            const count = preview.byRarity[rarity];
            return (
              <label
                key={rarity}
                className={`dismantle-rarity-row ${checked ? 'checked' : ''}`}
                style={{
                  borderColor: checked ? meta.color : 'rgba(148, 163, 184, 0.22)',
                }}
              >
                <span className="dismantle-rarity-left">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleRarity(rarity)}
                  />
                  <span
                    className="dismantle-rarity-dot"
                    style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                  />
                  <span className="dismantle-rarity-name" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </span>
                <span className="dismantle-rarity-count">{count} 件</span>
              </label>
            );
          })}
        </div>

        <div className="dismantle-preview-box">
          預計分解 <strong>{preview.count}</strong> 件裝備 → 💰{' '}
          <strong>{formatNum(preview.goldGain)}</strong> 金幣 / 💎{' '}
          <strong>{formatNum(preview.matGain)}</strong> 素材
        </div>

        <div className="dismantle-modal-actions">
          <button type="button" className="hud-btn" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="hud-btn hud-btn-danger"
            disabled={preview.count === 0}
            onClick={onConfirm}
          >
            確認分解
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
