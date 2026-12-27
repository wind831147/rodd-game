import { useHoldRepeat } from '../../shared/ui/useHoldRepeat';
import { formatNum } from '../../shared/format';
import type { HeroBuild, HeroUpgrades } from '../../shared/types';
import {
  computeBulkUpgrade,
  getSecondaryUpgradeCost,
  getUpgradeHardCap,
  getUpgradeMaxLevel,
} from './heroData';
import {
  getBuildTotal,
  getBuyRoom,
  getMainUpgradeCost,
  getPlaceRoom,
  isMainUpgradeKey,
} from './heroBuilds';

interface UpgradeActionsProps {
  upgradeKey: keyof HeroUpgrades;
  isSmartActive: boolean;
  onStep: (key: keyof HeroUpgrades, steps: number) => void;
}

interface BuyActionsProps extends UpgradeActionsProps {
  level: number;
  isHardMaxed: boolean;
  /** The next level would change nothing with the gear worn now */
  isUseless: boolean;
  /** Levels that may still be bought before a cap */
  room: number;
  gold: number;
  /** Attribute level for crit/ASPD, build total for the shared ATK/HP/DEF price */
  priceIndex: number;
  priceAt: (index: number) => number;
}

function BuyActions({
  upgradeKey,
  isSmartActive,
  onStep,
  level,
  isHardMaxed,
  isUseless,
  room,
  gold,
  priceIndex,
  priceAt,
}: BuyActionsProps) {
  const isCapped = isHardMaxed || room <= 0;
  const cost = priceAt(priceIndex);
  const canAffordSingle = !isCapped && gold >= cost;
  const bulk =
    isSmartActive && !isCapped
      ? computeBulkUpgrade(priceIndex, gold, Math.min(10, room), priceAt)
      : null;
  const maxBulk =
    isSmartActive && !isCapped && room > 10
      ? computeBulkUpgrade(priceIndex, gold, room, priceAt)
      : null;
  const bulkDisabled = !bulk || bulk.count === 0;
  const showFillAll = maxBulk !== null && maxBulk.count > 10;

  const singleHoldProps = useHoldRepeat(() => onStep(upgradeKey, 1), !canAffordSingle);
  const bulkHoldProps = useHoldRepeat(() => onStep(upgradeKey, 10), bulkDisabled);

  const bulkLabel = bulk && bulk.count >= 1 && bulk.count < 10 ? `強化${bulk.count}次` : '強化10次';
  const bulkDisplayCost = bulk ? (bulk.count > 0 ? bulk.totalCost : bulk.fullTenCost) : 0;

  return (
    <div className="upgrade-row-actions">
      {showFillAll && maxBulk && (
        <button
          type="button"
          className="hud-btn upgrade-bulk-btn"
          onClick={() => onStep(upgradeKey, maxBulk.count)}
          title={`一次強化 ${maxBulk.count} 次（共 ${formatNum(maxBulk.totalCost)} 金幣）`}
        >
          <span className="upgrade-btn-main">灌滿 +{maxBulk.count}</span>
          <span className="upgrade-btn-cost">💰 {formatNum(maxBulk.totalCost)}</span>
        </button>
      )}

      {bulk && (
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
          {isHardMaxed ? '已達上限' : isUseless ? '目前裝備下已滿' : isCapped ? '需升級解鎖' : '強化 +1'}
        </span>
        <span className="upgrade-btn-cost">
          {isHardMaxed ? 'MAX' : isUseless ? '不收金幣' : isCapped ? `需角色 Lv.${level + 1}` : `💰 ${formatNum(cost)}`}
        </span>
      </button>
    </div>
  );
}

interface PlaceActionsProps extends UpgradeActionsProps {
  level: number;
  room: number;
}

/** Free points come first: buying returns once every point of this build is placed */
function PlaceActions({ upgradeKey, isSmartActive, onStep, level, room }: PlaceActionsProps) {
  const bulkSteps = Math.min(10, room);
  const singleHoldProps = useHoldRepeat(() => onStep(upgradeKey, 1), room <= 0);
  const bulkHoldProps = useHoldRepeat(() => onStep(upgradeKey, 10), bulkSteps <= 1);

  return (
    <div className="upgrade-row-actions">
      {isSmartActive && bulkSteps > 1 && (
        <button
          type="button"
          className="hud-btn upgrade-bulk-btn hold-upgrade-btn"
          {...bulkHoldProps}
        >
          <span className="upgrade-btn-main">放入 {bulkSteps} 點</span>
          <span className="upgrade-btn-cost">免費</span>
        </button>
      )}
      <button
        type="button"
        className="hud-btn upgrade-place-btn hold-upgrade-btn"
        disabled={room <= 0}
        {...singleHoldProps}
      >
        <span className="upgrade-btn-main">{room > 0 ? '放入 1 點' : '需升級解鎖'}</span>
        <span className="upgrade-btn-cost">{room > 0 ? '免費' : `需角色 Lv.${level + 1}`}</span>
      </button>
    </div>
  );
}

interface UpgradeRowProps {
  upgradeKey: keyof HeroUpgrades;
  label: string;
  /** Current value and the value after one more level */
  gain: string;
  /** Levels that may be bought and still change something with this gear */
  usefulRoom: number;
  /** Crit and ASPD levels are shared by both builds */
  upgrades: HeroUpgrades;
  /** The build being edited: owns the ATK/HP/DEF levels and the free points */
  build: HeroBuild;
  heroLevel: number;
  gold: number;
  isSmartActive: boolean;
  onBuy: (key: keyof HeroUpgrades, steps: number) => void;
  onPlace: (key: keyof HeroUpgrades, steps: number) => void;
}

export function UpgradeRow({
  upgradeKey,
  label,
  gain,
  usefulRoom,
  upgrades,
  build,
  heroLevel,
  gold,
  isSmartActive,
  onBuy,
  onPlace,
}: UpgradeRowProps) {
  const isMain = isMainUpgradeKey(upgradeKey);
  const level = isMain ? build[upgradeKey] : upgrades[upgradeKey];
  const maxLv = getUpgradeMaxLevel(upgradeKey, heroLevel);
  const isHardMaxed = level >= getUpgradeHardCap(upgradeKey);
  const isUseless = !isMain && !isHardMaxed && usefulRoom <= 0;
  const isPlacing = isMain && build.free > 0;

  return (
    <div
      className={`upgrade-row ${isSmartActive ? 'has-smart-bulk' : ''} ${isPlacing ? 'is-placing' : ''}`}
    >
      <div className="upgrade-row-info">
        <div className="upgrade-row-title">
          {label}{' '}
          <span className="upgrade-row-lv">
            Lv.{level}
            {isHardMaxed ? ' (MAX)' : ` / ${maxLv}`}
          </span>
        </div>
        <div className="upgrade-row-desc">{isHardMaxed ? '已達上限' : isUseless ? '換下暴擊裝備後可再強化' : gain}</div>
      </div>

      {isPlacing ? (
        <PlaceActions
          upgradeKey={upgradeKey}
          isSmartActive={isSmartActive}
          onStep={onPlace}
          level={level}
          room={getPlaceRoom(build, upgradeKey, heroLevel)}
        />
      ) : (
        <BuyActions
          upgradeKey={upgradeKey}
          isSmartActive={isSmartActive}
          onStep={onBuy}
          level={level}
          isHardMaxed={isHardMaxed}
          isUseless={isUseless}
          room={
            isMain
              ? getBuyRoom(build, upgradeKey, heroLevel)
              : Math.min(usefulRoom, Math.max(0, maxLv - level))
          }
          gold={gold}
          priceIndex={isMain ? getBuildTotal(build) : level}
          priceAt={
            isMain
              ? getMainUpgradeCost
              : (lv) => getSecondaryUpgradeCost(upgradeKey as 'critLevel' | 'aspdLevel', lv)
          }
        />
      )}
    </div>
  );
}
