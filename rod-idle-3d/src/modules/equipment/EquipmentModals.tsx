import { createPortal } from 'react-dom';
import { BIOMES } from '../world';
import { formatNum } from '../../shared/format';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import type { EquipSlot, EquipmentItem, Rarity } from '../../shared/types';
import { AFFIX_META, getItemAffix } from './equipmentAffixes';
import { RARITY_META, RARITY_ORDER, SLOT_LABELS, getEquipmentIcon } from './equipmentData';
import './equipmentModals.css';

interface EquippedDetailModalProps {
  item: EquipmentItem | null;
  onClose: () => void;
  onFilterSlot: (slot: EquipSlot) => void;
}

export function EquippedDetailModal({ item, onClose, onFilterSlot }: EquippedDetailModalProps) {
  useEscLayer(item !== null, onClose);
  if (!item || typeof document === 'undefined') return null;

  const meta = RARITY_META[item.rarity];
  const affixId = getItemAffix(item);
  const affixMeta = affixId ? AFFIX_META[affixId] : null;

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
          {(item.atkPct ?? 0) > 0 && (
            <div className="equip-detail-stat-row">
              <span>攻擊加成 ATK%</span>
              <strong>+{Math.round(item.atkPct * 100)}%</strong>
            </div>
          )}
          {item.hpBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>最大生命 HP</span>
              <strong>+{formatNum(item.hpBonus)}</strong>
            </div>
          )}
          {(item.hpPct ?? 0) > 0 && (
            <div className="equip-detail-stat-row">
              <span>生命加成 HP%</span>
              <strong>+{Math.round(item.hpPct * 100)}%</strong>
            </div>
          )}
          {item.defBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>防禦力 DEF</span>
              <strong>+{formatNum(item.defBonus)}</strong>
            </div>
          )}
          {(item.defPct ?? 0) > 0 && (
            <div className="equip-detail-stat-row">
              <span>防禦加成 DEF%</span>
              <strong>+{Math.round(item.defPct * 100)}%</strong>
            </div>
          )}
          {item.critBonus > 0 && (
            <div className="equip-detail-stat-row">
              <span>暴擊率 CRIT</span>
              <strong>+{Math.round(item.critBonus * 100)}%</strong>
            </div>
          )}
        </div>

        {affixMeta && (
          <div className="equip-detail-affix-box" style={{ borderColor: `${affixMeta.color}99` }}>
            <div className="equip-detail-affix-head" style={{ color: affixMeta.color }}>
              {affixMeta.icon} 特殊詞條：{affixMeta.name}
            </div>
            <div className="equip-detail-affix-line">
              🔓 破除第 #{affixMeta.bossStage} 關【{affixMeta.sealName}】（{affixMeta.bossName}）
            </div>
            <div className="equip-detail-affix-line">
              ✦ 平時效果：{affixMeta.passiveEffect}（同詞條唯一生效，不疊加）
            </div>
          </div>
        )}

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
  /** Ticked, but stronger than the worn item, so salvage leaves them */
  keptStronger: number;
  goldGain: number;
  matGain: number;
}

interface BatchDismantleModalProps {
  open: boolean;
  selectedRarities: Record<Rarity, boolean>;
  autoEquipStronger: boolean;
  preview: DismantlePreview;
  onToggleRarity: (rarity: Rarity) => void;
  onSelectUpToEpic: () => void;
  onToggleAutoEquip: () => void;
  onCancel: () => void;
  onSave: () => void;
}

export function BatchDismantleModal({
  open,
  selectedRarities,
  autoEquipStronger,
  preview,
  onToggleRarity,
  onSelectUpToEpic,
  onToggleAutoEquip,
  onCancel,
  onSave,
}: BatchDismantleModalProps) {
  useEscLayer(open, onCancel);
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="modal-backdrop dismantle-modal-backdrop" onClick={onCancel}>
      <div
        className="modal-card glass-panel-gold dismantle-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-title">⚙ 自動穿戴與分解設定</div>

        <label
          className={`dismantle-rarity-row ${autoEquipStronger ? 'checked' : ''}`}
          style={{ borderColor: autoEquipStronger ? '#facc15' : 'rgba(148, 163, 184, 0.28)' }}
        >
          <span className="dismantle-rarity-left">
            <input
              type="checkbox"
              checked={autoEquipStronger}
              onChange={onToggleAutoEquip}
            />
            <span className="dismantle-rarity-name" style={{ color: '#fde047' }}>
              ⚡ 自動穿戴更強掉落／鍛造裝備
            </span>
          </span>
          <span className="dismantle-rarity-count">{autoEquipStronger ? '開啟' : '關閉'}</span>
        </label>

        <div className="dismantle-instant-warning">
          ⚠️ 注意：一旦勾選品質並儲存，之後點擊「一鍵分解」就會直接分解所選品質的背包裝備，不再跳出確認視窗（8 秒內可復原）！（身上已穿戴裝備絕不會被分解）
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="hud-btn"
            style={{ fontSize: 11.5, padding: '4px 10px' }}
            onClick={onSelectUpToEpic}
          >
            ✨ 一鍵勾選：普通～史詩
          </button>
        </div>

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
          目前會分解：<strong>{preview.count}</strong> 件 → 💰{' '}
          <strong>{formatNum(preview.goldGain)}</strong> 金幣
          {preview.matGain > 0 && (
            <>
              {' '}/ 💎 <strong>{formatNum(preview.matGain)}</strong> 素材
            </>
          )}
          {preview.keptStronger > 0 && (
            <div>另有 {preview.keptStronger} 件比身上強、未穿戴部位或唯一詞條裝，會自動保留</div>
          )}
        </div>

        <div className="dismantle-modal-actions">
          <button type="button" className="hud-btn" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="hud-btn hud-btn-gold" onClick={onSave}>
            儲存設定
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
