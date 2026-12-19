import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { formatNum } from '../../shared/format';
import type { HeroUpgrades } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import {
  UPGRADE_META,
  computeBulkUpgrade,
  getUpgradeCost,
  getUpgradeHardCap,
  getUpgradeMaxLevel,
} from './heroData';
import { WeaponPreviewModal } from './WeaponPreviewModal';

export function useHoldRepeat(onTick: () => void, disabled: boolean) {
  const onTickRef = useRef(onTick);
  const disabledRef = useRef(disabled);
  const delayRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  onTickRef.current = onTick;
  disabledRef.current = disabled;

  const stop = useCallback(() => {
    activeRef.current = false;
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    window.removeEventListener('blur', stop);
  }, []);

  useEffect(() => {
    if (disabled) {
      stop();
    }
  }, [disabled, stop]);

  useEffect(() => stop, [stop]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabledRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stop();
      activeRef.current = true;
      onTickRef.current();

      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', stop);

      delayRef.current = window.setTimeout(() => {
        delayRef.current = null;
        if (!activeRef.current || disabledRef.current) {
          stop();
          return;
        }
        onTickRef.current();
        intervalRef.current = window.setInterval(() => {
          if (!activeRef.current || disabledRef.current) {
            stop();
            return;
          }
          onTickRef.current();
        }, 80);
      }, 300);
    },
    [stop],
  );

  const onKeyDown = useCallback((e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabledRef.current) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onTickRef.current();
    }
  }, []);

  const onContextMenu = useCallback((e: ReactMouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  }, []);

  return {
    onPointerDown,
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onKeyDown,
    onContextMenu,
  };
}

interface UpgradeRowProps {
  upgradeKey: keyof HeroUpgrades;
  label: string;
  desc: string;
  level: number;
  heroLevel: number;
  gold: number;
  isSmartActive: boolean;
  onSingleUpgrade: (key: keyof HeroUpgrades) => void;
  onBulkUpgrade: (key: keyof HeroUpgrades) => void;
}

export function UpgradeRow({
  upgradeKey,
  label,
  desc,
  level,
  heroLevel,
  gold,
  isSmartActive,
  onSingleUpgrade,
  onBulkUpgrade,
}: UpgradeRowProps) {
  const hardCap = getUpgradeHardCap(upgradeKey);
  const maxLv = getUpgradeMaxLevel(upgradeKey, heroLevel);
  const isHardMaxed = level >= hardCap;
  const isLevelCapped = !isHardMaxed && level >= maxLv;
  const isCapped = isHardMaxed || isLevelCapped;
  const remainingCap = Math.max(0, maxLv - level);
  const cost = getUpgradeCost(level);
  const canAffordSingle = !isCapped && gold >= cost;
  const bulk =
    isSmartActive && !isCapped ? computeBulkUpgrade(level, gold, Math.min(10, remainingCap)) : null;
  const bulkDisabled = isCapped || !bulk || bulk.count === 0;

  const singleHoldProps = useHoldRepeat(
    useCallback(() => onSingleUpgrade(upgradeKey), [onSingleUpgrade, upgradeKey]),
    !canAffordSingle,
  );

  const bulkHoldProps = useHoldRepeat(
    useCallback(() => onBulkUpgrade(upgradeKey), [onBulkUpgrade, upgradeKey]),
    bulkDisabled,
  );

  const bulkLabel = bulk && bulk.count >= 1 && bulk.count < 10 ? `強化${bulk.count}次` : '強化10次';
  const bulkDisplayCost = bulk ? (bulk.count > 0 ? bulk.totalCost : bulk.fullTenCost) : 0;

  return (
    <div className={`upgrade-row ${isSmartActive ? 'has-smart-bulk' : ''}`}>
      <div className="upgrade-row-info">
        <div className="upgrade-row-title">
          {label}{' '}
          <span className="upgrade-row-lv">
            Lv.{level}
            {isHardMaxed ? ' (MAX)' : ` / ${maxLv}`}
          </span>
        </div>
        <div className="upgrade-row-desc">{desc}</div>
      </div>

      <div className="upgrade-row-actions">
        {isSmartActive && bulk && (
          <button
            type="button"
            className="hud-btn upgrade-bulk-btn hold-upgrade-btn"
            disabled={bulkDisabled}
            {...bulkHoldProps}
          >
            <span className="upgrade-btn-main">{bulkLabel}</span>
            <span className="upgrade-btn-cost">💰 {formatNum(bulkDisplayCost)}</span>
          </button>
        )}

        <button
          type="button"
          className="hud-btn hud-btn-gold upgrade-single-btn hold-upgrade-btn"
          disabled={!canAffordSingle}
          {...singleHoldProps}
        >
          <span className="upgrade-btn-main">
            {isHardMaxed ? '已達上限' : isLevelCapped ? '需升級解鎖' : '強化 +1'}
          </span>
          <span className="upgrade-btn-cost">
            {isHardMaxed ? 'MAX' : isLevelCapped ? `需角色 Lv.${level + 1}` : `💰 ${formatNum(cost)}`}
          </span>
        </button>
      </div>
    </div>
  );
}

export function HeroPanel() {
  const [lastUpgradedKey, setLastUpgradedKey] = useState<keyof HeroUpgrades | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const hero = useGameStore((s) => s.party[0]);
  const gold = useGameStore((s) => s.gold);
  const getHeroStats = useGameStore((s) => s.getHeroStats);
  const upgradeStatBulk = useGameStore((s) => s.upgradeStatBulk);

  const stats = getHeroStats();

  const handleSingleUpgrade = useCallback(
    (key: keyof HeroUpgrades) => {
      setLastUpgradedKey(key);
      upgradeStatBulk(key, 1);
    },
    [upgradeStatBulk],
  );

  const handleBulkUpgrade = useCallback(
    (key: keyof HeroUpgrades) => {
      setLastUpgradedKey(key);
      upgradeStatBulk(key, 10);
    },
    [upgradeStatBulk],
  );

  return (
    <>
      <div className="tab-sticky-top">
        <div className="stats-summary-grid">
          <div className="stat-card">
            <span className="stat-card-label">攻擊力 ATK</span>
            <span className="stat-card-value">{formatNum(stats.atk)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">最大生命 HP</span>
            <span className="stat-card-value">{formatNum(stats.maxHp)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">防禦力 DEF</span>
            <span className="stat-card-value">{formatNum(stats.def)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">暴擊率 / 暴傷</span>
            <span className="stat-card-value">
              {Math.round(stats.critRate * 100)}% / {Math.round(stats.critDmg * 100)}%
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">攻速 ASPD</span>
            <span className="stat-card-value">{stats.aspd.toFixed(2)}/s</span>
          </div>
        </div>
        <div className="upgrade-hold-tip">
          💡 能力強化上限隨角色等級 1:1 開放（目前上限 Lv.{hero.level}）・長按可連續強化
        </div>
        {import.meta.env.DEV && (
          <div className="hero-preview-launch-row">
            <span className="hero-preview-launch-text">
              🧪 原型預覽：單手劍／雙手劍（雙手舉肩前）／大鎚（不影響戰鬥）
            </span>
            <button
              type="button"
              className="hud-btn hero-preview-launch-btn"
              onClick={() => setPreviewOpen(true)}
            >
              🗡️ 武器動作預覽
            </button>
          </div>
        )}
      </div>

      <div className="tab-scroll-list">
        <div className="upgrade-list">
          {UPGRADE_META.map((u) => (
            <UpgradeRow
              key={u.key}
              upgradeKey={u.key}
              label={u.label}
              desc={u.desc}
              level={hero.upgrades[u.key]}
              heroLevel={hero.level}
              gold={gold}
              isSmartActive={lastUpgradedKey === u.key}
              onSingleUpgrade={handleSingleUpgrade}
              onBulkUpgrade={handleBulkUpgrade}
            />
          ))}
        </div>
      </div>

      {import.meta.env.DEV && (
        <WeaponPreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  );
}
