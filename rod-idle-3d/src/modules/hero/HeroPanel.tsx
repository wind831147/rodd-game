import { useCallback, useState } from 'react';
import { formatNum } from '../../shared/format';
import type { HeroBuildId, HeroStats, HeroUpgrades } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { getAppliedSkillVariant } from '../skills/skillSets';
import { BossBuildIntro, HeroBuildBar } from './HeroBuildBar';
import { getAppliedBuildId, getBuildStage, getBuildTotal, getBuyRoom, getMainUpgradeCost, isMainUpgradeKey } from './heroBuilds';
import { UPGRADE_META, computeHeroStats, countEffectiveLevels, getCritOverflowRate, getSecondaryUpgradeCost, getUpgradeMaxLevel } from './heroData';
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
  const [hideDualTip, setHideDualTip] = useState(false);
  const hero = useGameStore((s) => s.party[0]);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const gold = useGameStore((s) => s.gold);
  const equipped = useGameStore((s) => s.equipped);
  const appliedBuild = useGameStore((s) => getAppliedBuildId(s.party[0].builds, getBuildStage(s)));
  // Time stops on a defeat, so the shout would seem to last forever there
  const isWarCryActive = useGameStore((s) => s.warCryRemaining > 0 && s.combatPhase !== 'defeated');
  const warCryLevel = useGameStore((s) => s.skills.war_cry.level);
  const warCryVariant = useGameStore((s) => getAppliedSkillVariant(s, 'war_cry'));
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
    computeHeroStats({ ...hero, upgrades }, equipped, warCry, warCryLevel, [], warCryVariant);
  const stats = getStatsWith(editedUpgrades);
  const overflowCrit = getCritOverflowRate({ ...hero, upgrades: editedUpgrades }, equipped);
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

  // Preview even-spread fill across all 5 upgrades (does not depend on war cry / debuffs)
  const evenFillPlan = (() => {
    if (showIntro || editedBuild.free > 0) return { steps: [] as (keyof HeroUpgrades)[], totalCost: 0 };
    let remGold = gold;
    const simBuild = { ...editedBuild };
    const simUp = { ...editedUpgrades };
    const steps: (keyof HeroUpgrades)[] = [];
    let totalCost = 0;
    const keys: (keyof HeroUpgrades)[] = ['atkLevel', 'hpLevel', 'defLevel', 'critLevel', 'aspdLevel'];
    for (let guard = 0; guard < 120; guard += 1) {
      const order = [...keys].sort((a, b) => {
        const la = isMainUpgradeKey(a) ? simBuild[a] : simUp[a];
        const lb = isMainUpgradeKey(b) ? simBuild[b] : simUp[b];
        return la - lb;
      });
      let bought = false;
      for (const k of order) {
        if (isMainUpgradeKey(k)) {
          if (getBuyRoom(simBuild, k, hero.level) <= 0) continue;
          const cost = getMainUpgradeCost(getBuildTotal(simBuild));
          if (remGold < cost) continue;
          remGold -= cost;
          totalCost += cost;
          simBuild[k] += 1;
          simUp[k] += 1;
          steps.push(k);
          bought = true;
          break;
        }
        const lv = simUp[k];
        if (lv >= getUpgradeMaxLevel(k, hero.level)) continue;
        if (countEffectiveLevels({ ...hero, upgrades: simUp }, equipped, k, 1) <= 0) continue;
        const cost = getSecondaryUpgradeCost(k, lv);
        if (remGold < cost) continue;
        remGold -= cost;
        totalCost += cost;
        simUp[k] += 1;
        steps.push(k);
        bought = true;
        break;
      }
      if (!bought) break;
    }
    return { steps, totalCost };
  })();

  const handleEvenFill = () => {
    const counts = new Map<keyof HeroUpgrades, number>();
    for (const k of evenFillPlan.steps) {
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    for (const [k, count] of counts) {
      upgradeStatBulk(k, count, selectedBuild);
    }
  };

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
            {overflowCrit > 0.001 && (
              <span style={{ fontSize: 10, color: '#fde047' }}>
                溢出 +{Math.round(overflowCrit * 100)}% → 暴傷 +{Math.round(overflowCrit * 200)}%
              </span>
            )}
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
        {!hideDualTip && maxStageReached >= 15 && !hero.builds.bossEnabled && (
          <div className="hero-build-preview-note" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span>💡 提示：第 20 關起 Boss 會有專屬特性，可點上方「👑 Boss 配點」啟用自動切換並一鍵依特性配好！</span>
            <button type="button" className="hud-btn" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => setHideDualTip(true)}>
              知道了
            </button>
          </div>
        )}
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
            {evenFillPlan.steps.length >= 2 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                <button
                  type="button"
                  className="hud-btn hud-btn-gold"
                  style={{ fontSize: 11.5, padding: '4px 10px' }}
                  onClick={handleEvenFill}
                >
                  ⚖️ 一鍵平均灌滿 +{evenFillPlan.steps.length} 級（💰 {formatNum(evenFillPlan.totalCost)}）
                </button>
              </div>
            )}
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
                  usefulRoom={countEffectiveLevels(
                    { ...hero, upgrades: editedUpgrades },
                    equipped,
                    u.key,
                    Math.max(0, getUpgradeMaxLevel(u.key, hero.level) - editedUpgrades[u.key]),
                  )}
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
