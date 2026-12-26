import { useCallback, useState } from 'react';
import { formatNum } from '../../shared/format';
import type { HeroBuildId, HeroStats, HeroUpgrades } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { BossBuildIntro, HeroBuildBar } from './HeroBuildBar';
import { getAppliedBuildId, getBuildStage } from './heroBuilds';
import { UPGRADE_META, computeHeroStats, countEffectiveLevels } from './heroData';
import { NextBossCard } from './NextBossCard';
import { UpgradeRow } from './UpgradeRow';
import { WeaponPreviewModal } from './WeaponPreviewModal';

const formatPct = (v: number) => `${Math.round(v * 1000) / 10}%`;

/** What one more level brings, e.g. 「攻擊 78 → 83」 */
function describeGain(key: keyof HeroUpgrades, now: HeroStats, next: HeroStats): string {
  if (key === 'atkLevel') return `攻擊 ${now.atk.toLocaleString()} → ${next.atk.toLocaleString()}`;
  if (key === 'hpLevel') return `生命 ${now.maxHp.toLocaleString()} → ${next.maxHp.toLocaleString()}`;
  if (key === 'defLevel') return `防禦 ${now.def.toLocaleString()} → ${next.def.toLocaleString()}`;
  if (key === 'aspdLevel') return `攻速 ${now.aspd.toFixed(2)} → ${next.aspd.toFixed(2)}`;
  // Crit rate and crit damage reach their caps at different levels; only what moves is named
  return [
    now.critRate !== next.critRate && `暴擊 ${formatPct(now.critRate)} → ${formatPct(next.critRate)}`,
    now.critDmg !== next.critDmg && `暴傷 ${formatPct(now.critDmg)} → ${formatPct(next.critDmg)}`,
  ]
    .filter(Boolean)
    .join('・');
}

export function HeroPanel() {
  const [lastUpgradedKey, setLastUpgradedKey] = useState<keyof HeroUpgrades | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const hero = useGameStore((s) => s.party[0]);
  const gold = useGameStore((s) => s.gold);
  const equipped = useGameStore((s) => s.equipped);
  const appliedBuild = useGameStore((s) => getAppliedBuildId(s.party[0].builds, getBuildStage(s)));
  // Time stops on a defeat, so the shout would seem to last forever there
  const isWarCryActive = useGameStore((s) => s.warCryRemaining > 0 && s.combatPhase !== 'defeated');
  const warCryLevel = useGameStore((s) => s.skills.war_cry.level);
  const upgradeStatBulk = useGameStore((s) => s.upgradeStatBulk);
  const placeBuildPoints = useGameStore((s) => s.placeBuildPoints);

  // Opens on the build in use, so a defeat at a Boss leads straight to the Boss build
  const [selectedBuild, setSelectedBuild] = useState<HeroBuildId>(appliedBuild);

  const showIntro = selectedBuild === 'boss' && !hero.builds.bossEnabled;
  const editedBuild = hero.builds[selectedBuild];
  const isPreview = !showIntro && selectedBuild !== appliedBuild;
  const editedUpgrades: HeroUpgrades = {
    ...hero.upgrades,
    atkLevel: editedBuild.atkLevel,
    hpLevel: editedBuild.hpLevel,
    defLevel: editedBuild.defLevel,
  };
  // Without war cry and debuffs, so the numbers do not depend on the moment the panel is opened
  const getStatsWith = (upgrades: HeroUpgrades, warCry = false) =>
    computeHeroStats({ ...hero, upgrades }, equipped, warCry, warCryLevel);
  const stats = getStatsWith(editedUpgrades);
  const shout = isWarCryActive && !isPreview ? getStatsWith(editedUpgrades, true) : null;

  const handleBuy = useCallback(
    (key: keyof HeroUpgrades, steps: number) => {
      setLastUpgradedKey(key);
      upgradeStatBulk(key, steps, selectedBuild);
    },
    [upgradeStatBulk, selectedBuild],
  );

  const handlePlace = useCallback(
    (key: keyof HeroUpgrades, steps: number) => {
      setLastUpgradedKey(key);
      placeBuildPoints(selectedBuild, key, steps);
    },
    [placeBuildPoints, selectedBuild],
  );

  return (
    <div className="hero-panel-wrap">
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
        <HeroBuildBar
          hero={hero}
          gold={gold}
          selected={selectedBuild}
          applied={appliedBuild}
          onSelect={setSelectedBuild}
        />
      </div>

      <div className="tab-scroll-list">
        <NextBossCard />
        {showIntro ? (
          <BossBuildIntro hero={hero} />
        ) : (
          <>
            {isPreview && (
              <div className="hero-build-preview-note">
                👁️ 上方是這套配點的預覽數值，目前戰鬥使用另一套
              </div>
            )}
            <div className="upgrade-hold-tip">
              {shout ? (
                <strong className="hero-shout-tag">
                  🔥 戰吼中：攻擊 ×{(shout.atk / stats.atk).toFixed(1)}、攻速 ×
                  {(shout.aspd / stats.aspd).toFixed(2)}（未計入上方）
                </strong>
              ) : (
                <>💡 攻擊、生命、防禦同價・上限 Lv.{hero.level}・長按連續強化</>
              )}
            </div>
            <div className="upgrade-list">
              {UPGRADE_META.map((u) => (
                <UpgradeRow
                  key={`${selectedBuild}-${u.key}`}
                  upgradeKey={u.key}
                  label={u.label}
                  gain={describeGain(
                    u.key,
                    stats,
                    getStatsWith({ ...editedUpgrades, [u.key]: editedUpgrades[u.key] + 1 }),
                  )}
                  usefulRoom={countEffectiveLevels({ ...hero, upgrades: editedUpgrades }, equipped, u.key, 10)}
                  upgrades={hero.upgrades}
                  build={editedBuild}
                  heroLevel={hero.level}
                  gold={gold}
                  isSmartActive={lastUpgradedKey === u.key}
                  onBuy={handleBuy}
                  onPlace={handlePlace}
                />
              ))}
            </div>
          </>
        )}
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

      {import.meta.env.DEV && (
        <WeaponPreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} />
      )}
    </div>
  );
}
