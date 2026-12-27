import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LOG_FILTER_OPTIONS,
  formatDuration,
  formatNum,
  matchesLogFilter,
} from '../../shared/format';
import type { LogCategory } from '../../shared/types';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { useGameStore } from '../../store/gameStore';
import { RARITY_META } from '../equipment/equipmentData';
import { ENEMY_TEMPLATES } from '../enemies/enemyTemplates';
import { BIOMES, BIOME_ORDER, CAMPAIGN_MAX_STAGE } from '../world/worldData';
import {
  MAX_OFFLINE_LEVEL_GAIN,
  MAX_OFFLINE_SECONDS,
  computeOfflineRatePreview,
  previewOfflineClaim,
} from './saveData';
import './save.css';

export function HomeSavePanel() {
  const [idleCardOpen, setIdleCardOpen] = useState(false);
  const [homeLogFilter, setHomeLogFilter] = useState<'all' | LogCategory>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const logScrollRef = useRef<HTMLDivElement | null>(null);
  const programmaticScrollRef = useRef(false);

  const stage = useGameStore((s) => s.stage);
  const hero = useGameStore((s) => s.party[0]);
  const equipped = useGameStore((s) => s.equipped);
  const equippedSkillSlots = useGameStore((s) => s.skillSets.mob.slots);
  const logs = useGameStore((s) => s.logs);

  const idleRate = useMemo(
    () =>
      computeOfflineRatePreview({
        stage,
        hero,
        equipped,
        equippedSkillSlots,
      }),
    [stage, hero, equipped, equippedSkillSlots],
  );

  // Chronological order (oldest top -> newest bottom) for chat-style live scrolling
  const orderedLogs = useMemo(
    () => logs.filter((entry) => matchesLogFilter(entry, homeLogFilter)).reverse(),
    [logs, homeLogFilter],
  );

  useEffect(() => {
    const el = logScrollRef.current;
    if (!el || !autoScroll) return;
    programmaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    const rafId = requestAnimationFrame(() => {
      programmaticScrollRef.current = false;
    });
    return () => cancelAnimationFrame(rafId);
  }, [autoScroll, orderedLogs, idleCardOpen]);

  const handleLogScroll = () => {
    const el = logScrollRef.current;
    if (!el || programmaticScrollRef.current) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 24) {
      if (autoScroll) setAutoScroll(false);
    } else if (distanceFromBottom <= 8) {
      if (!autoScroll) setAutoScroll(true);
    }
  };

  const activeFilterLabel =
    LOG_FILTER_OPTIONS.find((f) => f.id === homeLogFilter)?.label ?? '所有';

  return (
    <div className="home-panel-layout">
      <div className="tab-sticky-top">
        <div className={`idle-rate-card ${idleCardOpen ? 'is-open' : 'is-collapsed'}`}>
          <button
            type="button"
            className="home-accordion-toggle"
            aria-expanded={idleCardOpen}
            onClick={() => setIdleCardOpen((v) => !v)}
          >
            <span className="home-accordion-title">
              <strong>🌙 離線與背景掛機效率</strong>
              {!idleCardOpen && (
                <span className="home-accordion-summary">
                  #{idleRate.farmStage} · 💰+{formatNum(idleRate.goldPerMinute)}/分
                </span>
              )}
            </span>
            <span className="home-accordion-right">
              {idleCardOpen && <span className="idle-rate-badge">單次上限 24 小時／{MAX_OFFLINE_LEVEL_GAIN} 級</span>}
              <span className="home-accordion-chevron">{idleCardOpen ? '▴' : '▾'}</span>
            </span>
          </button>

          {idleCardOpen && (
            <>
              <div className="idle-rate-grid">
                <div className="idle-rate-cell">
                  <span className="idle-rate-label">農怪關卡 / 節奏</span>
                  <span className="idle-rate-val">
                    第 {idleRate.farmStage} 關 · {idleRate.secondsPerKill}s/隻
                  </span>
                </div>
                <div className="idle-rate-cell">
                  <span className="idle-rate-label">預估金幣效率</span>
                  <span className="idle-rate-val idle-val-gold">💰 +{formatNum(idleRate.goldPerMinute)}/分</span>
                </div>
                <div className="idle-rate-cell">
                  <span className="idle-rate-label">預估經驗效率</span>
                  <span className="idle-rate-val idle-val-exp">✨ +{formatNum(idleRate.expPerMinute)}/分</span>
                </div>
                <div className="idle-rate-cell">
                  <span className="idle-rate-label">預估素材產出</span>
                  <span className="idle-rate-val idle-val-mat">💎 +{formatNum(idleRate.materialsPerHour)}/時</span>
                </div>
              </div>
              <div className="idle-rate-hint">
                關閉瀏覽器、切分頁或手機鎖屏超過 1 分鐘自動累計，單次收益最多約 {MAX_OFFLINE_LEVEL_GAIN} 級，並連動「一鍵分解」自動保留高戰力裝備。
              </div>
            </>
          )}
        </div>
      </div>

      <section className="home-log-section" aria-label="完整戰鬥紀錄">
        <div className="home-log-header">
          <div className="home-log-title-wrap">
            <span className="home-log-title">完整戰鬥紀錄</span>
            <span className="home-log-count">{orderedLogs.length} 筆</span>
          </div>
          <label className="log-autoscroll-toggle">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            <span>自動捲動最新</span>
          </label>
        </div>

        <div className="home-log-filters" role="tablist" aria-label="戰鬥紀錄分類">
          {LOG_FILTER_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={homeLogFilter === f.id}
              className={`filter-chip home-log-chip ${homeLogFilter === f.id ? 'active' : ''}`}
              onClick={() => setHomeLogFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div
          ref={logScrollRef}
          className="full-log-box"
          onScroll={handleLogScroll}
        >
          {orderedLogs.length === 0 ? (
            <div className="full-log-empty">目前「{activeFilterLabel}」分類尚無紀錄。</div>
          ) : (
            orderedLogs.map((entry) => (
              <div key={entry.id} className={`log-entry ${entry.category}`}>
                • {entry.message}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function OfflineAndVictoryModals() {
  const offlineSummary = useGameStore((s) => s.offlineSummary);
  const inventory = useGameStore((s) => s.inventory);
  const equipped = useGameStore((s) => s.equipped);
  const claimOfflineSummary = useGameStore((s) => s.claimOfflineSummary);
  const showVictoryModal = useGameStore((s) => s.showVictoryModal);
  const dismissVictoryModal = useGameStore((s) => s.dismissVictoryModal);

  useEscLayer(showVictoryModal, dismissVictoryModal);

  // Same settlement as the claim, so the window shows what the player really gets
  const claim = useMemo(
    () => offlineSummary && previewOfflineClaim(offlineSummary, inventory, equipped),
    [offlineSummary, inventory, equipped],
  );
  const hitCap = offlineSummary ? offlineSummary.elapsedSeconds >= MAX_OFFLINE_SECONDS : false;

  return (
    <>
      {offlineSummary && claim && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">🌙 離線掛機收益結算</div>
            <div className="offline-subtitle">
              離線時間：{formatDuration(offlineSummary.elapsedSeconds)}
              {hitCap ? '（已達 24 小時上限）' : ''} · 效率 {offlineSummary.efficiencyPct ?? 45}% · 第 {offlineSummary.farmStage} 關離線農怪
              <br />
              保留原關卡進度・領取後生命回滿
            </div>
            <div className="modal-stats">
              <div className="stat-card">
                <span className="stat-card-label">獲得金幣（總額）</span>
                <span className="stat-card-value">💰 +{formatNum(claim.totalGold)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">
                  獲得經驗{offlineSummary.levelsGained > 0 ? `（⬆️ +${offlineSummary.levelsGained} 級）` : ''}
                  {offlineSummary.expCapped ? '（已達單次 +2 級上限）' : ''}
                </span>
                <span className="stat-card-value">✨ +{formatNum(offlineSummary.expEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得素材（總額）</span>
                <span className="stat-card-value">💎 +{formatNum(claim.totalMaterials)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">估算討伐數</span>
                <span className="stat-card-value">⚔️ {formatNum(offlineSummary.killsEstimated)} 隻</span>
              </div>
            </div>

            {(claim.kept.length > 0 || claim.dismantledCount > 0) && (
              <div className="offline-loot-box">
                <div className="offline-loot-header">
                  <span>🎁 離線裝備掉落</span>
                  <span>帶回 {claim.kept.length} 件</span>
                </div>

                {claim.kept.length > 0 && (
                  <div className="offline-loot-list">
                    {claim.kept.slice(0, 6).map((item) => {
                      const meta = RARITY_META[item.rarity];
                      return (
                        <div
                          key={item.uid}
                          className="offline-loot-chip"
                          style={{ borderColor: `${meta.color}88` }}
                        >
                          <span className="offline-loot-name" style={{ color: meta.color }}>
                            [{meta.label}] {item.name}
                          </span>
                          <span className="offline-loot-power">戰力 {formatNum(item.powerScore)}</span>
                        </div>
                      );
                    })}
                    {claim.kept.length > 6 && (
                      <div className="offline-loot-more">
                        …另有 {claim.kept.length - 6} 件高戰力裝備已準備入包
                      </div>
                    )}
                  </div>
                )}

                {claim.dismantledCount > 0 && (
                  <div className="offline-dismantle-note">
                    ♻️ 自動分解 {formatNum(claim.dismantledCount)} 件
                    （含於上方總額：💰+{formatNum(claim.dismantleGold)}
                    {claim.dismantleMaterials > 0 ? ` · 💎+${formatNum(claim.dismantleMaterials)}` : ''}）
                    {claim.overflowCount > 0 &&
                      `，其中 ${claim.overflowCount} 件是背包放不下的最弱裝備（含背包舊裝）`}
                  </div>
                )}
              </div>
            )}

            <button
              className="hud-btn hud-btn-gold"
              style={{ padding: '10px 14px', fontSize: 14 }}
              onClick={claimOfflineSummary}
            >
              ✨ 領取全部獎勵
            </button>
          </div>
        </div>
      )}

      {showVictoryModal && (() => {
        const finalBossName = ENEMY_TEMPLATES[BIOMES[BIOME_ORDER[BIOME_ORDER.length - 1]].megaBoss].name;
        const biomeNames = BIOME_ORDER.map((id) => BIOMES[id].name);
        const conqueredText =
          biomeNames.length <= 1
            ? biomeNames[0] ?? ''
            : `${biomeNames.slice(0, -1).join('、')}與${biomeNames[biomeNames.length - 1]}`;
        return (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">👑 恭喜通關《羅德放置 3D》！</div>
            <p style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.6 }}>
              大劍戰士羅德成功擊敗第 {CAMPAIGN_MAX_STAGE} 關終極大 Boss
              <br />
              <strong style={{ color: '#fde047' }}>【{finalBossName}】</strong>！
              <br />
              你已征服{conqueredText}，接下來可繼續挑戰無盡輪迴關卡！
            </p>
            <button
              className="hud-btn hud-btn-gold"
              style={{ padding: '10px 14px', fontSize: 14 }}
              onClick={dismissVictoryModal}
            >
              繼續無盡挑戰
            </button>
          </div>
        </div>
        );
      })()}
    </>
  );
}
