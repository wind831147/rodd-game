import { useState } from 'react';
import { LOG_FILTER_OPTIONS, matchesLogFilter } from '../../shared/format';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { useGameStore } from '../../store/gameStore';
import { DefeatReportView, DefeatSummaryLine } from './DefeatReportView';
import { getFarmLabel, getRetreatStage, getRetryLabel } from './defeatReport';
import { AttemptCountdown, FarmRetreatNotice, RetreatNoteBar } from './AutoRetreatViews';
import { StagePicker } from './StagePicker';

export function CompactBattleLog() {
  const [collapsed, setCollapsed] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth < 640 : false),
  );
  const activeTab = useGameStore((s) => s.activeTab);
  const logs = useGameStore((s) => s.logs);
  const logFilter = useGameStore((s) => s.logFilter);
  const setLogFilter = useGameStore((s) => s.setLogFilter);

  const filtered = logs.filter((entry) => matchesLogFilter(entry, logFilter));

  return (
    <div className={`log-corner ${activeTab ? 'is-panel-open' : ''}`}>
      <RetreatNoteBar />
      <aside className={`compact-log-dock glass-panel ${collapsed ? 'is-collapsed' : ''}`}>
        <div className="compact-log-header" onClick={() => setCollapsed((v) => !v)}>
          <span>📜 {collapsed ? '紀錄' : '戰鬥紀錄'}</span>
          <button
            className="hud-btn"
            onClick={(e) => {
              e.stopPropagation();
              setCollapsed((v) => !v);
            }}
          >
            {collapsed ? '展開' : '收合'}
          </button>
        </div>

        {!collapsed && (
          <>
            <div className="log-filters">
              {LOG_FILTER_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  className={`filter-chip ${logFilter === f.id ? 'active' : ''}`}
                  onClick={() => setLogFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="compact-log-list">
              {filtered.slice(0, 18).map((entry) => (
                <div key={entry.id} className={`log-entry ${entry.category}`}>
                  • {entry.message}
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export function DefeatOverlay() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  const stage = useGameStore((s) => s.stage);
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const enemyName = useGameStore((s) => s.enemy.name);
  const defeatEnemyName = useGameStore((s) => s.defeatEnemyName);
  const defeatReport = useGameStore((s) => s.defeatReport);
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);
  const cancelAutoRetreat = useGameStore((s) => s.cancelAutoRetreat);

  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  useEscLayer(mapPickerOpen && combatPhase === 'defeated', () => setMapPickerOpen(false));

  if (combatPhase !== 'defeated') return null;

  // Nothing to decide (V7.22): the simulation moves on after a moment, with or without an open panel
  if (isFarmingFallback) return <FarmRetreatNotice />;

  const safeFarmStage = getRetreatStage({ stage, isFarmingFallback });
  const killerName = defeatReport?.enemyName ?? defeatEnemyName ?? enemyName;

  if (activeTab === null) {
    return (
      <div className="defeat-overlay">
        <div className="defeat-card">
          <div className="defeat-badge">DEFEATED</div>
          <h2 className="defeat-title">☠️ 羅德力竭倒下</h2>
          <div className="defeat-enemy-pill">敗於：{killerName}</div>
          <AttemptCountdown />
          {defeatReport && !mapPickerOpen && <DefeatReportView report={defeatReport} />}

          {!mapPickerOpen ? (
            <>
              <div className="defeat-primary-actions">
                <button className="defeat-btn-retreat" onClick={retreatToSafeFarm}>
                  {getFarmLabel(safeFarmStage)}
                </button>
                <button className="defeat-btn-retry" onClick={retryCurrentStage}>
                  {getRetryLabel(stage)} (#{stage})
                </button>
                <button
                  className="defeat-btn-map"
                  onClick={() => {
                    cancelAutoRetreat();
                    setMapPickerOpen(true);
                  }}
                >
                  🗺️ 選擇地圖（自由挑選關卡）
                </button>
              </div>

              <div className="defeat-quick-links">
                <button className="hud-btn defeat-quick-btn" onClick={() => setTab('hero')}>
                  🛡️ 前往強化角色
                </button>
                <button className="hud-btn defeat-quick-btn" onClick={() => setTab('items')}>
                  🎒 整理裝備
                </button>
              </div>
            </>
          ) : (
            <StagePicker initialStage={safeFarmStage} onClose={() => setMapPickerOpen(false)} />
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="defeat-vignette-passive" aria-hidden="true" />
      <div className="defeat-compact-banner">
        <div className="defeat-compact-info">
          <span className="defeat-compact-text">☠️ 羅德戰敗（強化中）</span>
          <DefeatSummaryLine />
        </div>
        <div className="defeat-compact-actions">
          <button
            className="hud-btn defeat-compact-retry"
            onClick={() => {
              setTab(null);
              retryCurrentStage();
            }}
          >
            {getRetryLabel(stage)}
          </button>
          <button className="hud-btn defeat-compact-retreat" onClick={retreatToSafeFarm}>
            {getFarmLabel(safeFarmStage)}
          </button>
        </div>
      </div>
    </>
  );
}
