import { useState } from 'react';
import type { BiomeId, LogCategory } from '../../shared/types';
import { BIOMES } from '../world/worldData';
import { useGameStore } from '../../store/gameStore';

const LOG_FILTERS: { id: 'all' | LogCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'combat', label: '戰鬥' },
  { id: 'skill', label: '技能' },
  { id: 'loot', label: '掉寶' },
  { id: 'system', label: '系統' },
];

export function CompactBattleLog() {
  const [collapsed, setCollapsed] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth < 640 : false),
  );
  const activeTab = useGameStore((s) => s.activeTab);
  const logs = useGameStore((s) => s.logs);
  const logFilter = useGameStore((s) => s.logFilter);
  const setLogFilter = useGameStore((s) => s.setLogFilter);

  const filtered =
    logFilter === 'all' ? logs : logs.filter((entry) => entry.category === logFilter);

  return (
    <aside
      className={`compact-log-dock glass-panel ${collapsed ? 'is-collapsed' : ''} ${activeTab ? 'drawer-open-hide-mobile' : ''}`}
    >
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
            {LOG_FILTERS.map((f) => (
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
  );
}

export function DefeatOverlay() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  const stage = useGameStore((s) => s.stage);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const enemyName = useGameStore((s) => s.enemy.name);
  const defeatEnemyName = useGameStore((s) => s.defeatEnemyName);
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);
  const selectFarmMapStage = useGameStore((s) => s.selectFarmMapStage);

  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [selectedBiome, setSelectedBiome] = useState<BiomeId>('forest');
  const [pickedStage, setPickedStage] = useState<number>(1);

  if (combatPhase !== 'defeated') return null;

  const safeFarmStage = Math.max(1, stage - 1);
  const killerName = defeatEnemyName ?? enemyName;

  const openMapPicker = () => {
    const initialStage = Math.max(1, Math.min(maxStageReached, safeFarmStage));
    const biomeId: BiomeId =
      initialStage > BIOMES.desert.endStage
        ? 'icefield'
        : initialStage > BIOMES.forest.endStage
          ? 'desert'
          : 'forest';
    setSelectedBiome(biomeId);
    setPickedStage(initialStage);
    setMapPickerOpen(true);
  };

  const biomeDef = BIOMES[selectedBiome];
  const biomeMaxUnlocked = Math.min(biomeDef.endStage, maxStageReached);
  const quickNodes: number[] = [];
  if (maxStageReached >= biomeDef.startStage) {
    quickNodes.push(biomeDef.startStage);
    for (let st = biomeDef.startStage + 4; st <= biomeMaxUnlocked; st += 5) {
      if (!quickNodes.includes(st)) quickNodes.push(st);
    }
    if (!quickNodes.includes(biomeMaxUnlocked)) {
      quickNodes.push(biomeMaxUnlocked);
    }
  }

  if (activeTab === null) {
    return (
      <div className="defeat-overlay">
        <div className="defeat-card">
          <div className="defeat-badge">DEFEATED</div>
          <h2 className="defeat-title">☠️ 羅德力竭倒下</h2>
          <div className="defeat-enemy-pill">敗於：{killerName}</div>
          <p className="defeat-hint">
            怪物戰力大幅提升！建議先強化屬性、分配技能點或穿戴更強裝備。
          </p>

          {!mapPickerOpen ? (
            <>
              <div className="defeat-primary-actions">
                <button className="defeat-btn-retreat" onClick={retreatToSafeFarm}>
                  🔄 退回第 #{safeFarmStage} 關安全農怪
                </button>
                <button className="defeat-btn-retry" onClick={retryCurrentStage}>
                  ⚔️ 滿血原地再戰 (#{stage})
                </button>
                <button className="defeat-btn-map" onClick={openMapPicker}>
                  🗺️ 選擇地圖（自由挑選農怪關卡）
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
            <div className="defeat-map-picker">
              <div className="defeat-map-biomes">
                {[BIOMES.forest, BIOMES.desert, BIOMES.icefield].map((b) => {
                  const unlocked = maxStageReached >= b.startStage;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!unlocked}
                      className={`defeat-biome-btn ${selectedBiome === b.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedBiome(b.id);
                        setPickedStage(Math.min(b.endStage, Math.max(b.startStage, maxStageReached)));
                      }}
                    >
                      <span>{b.name}</span>
                      <span className="defeat-biome-range">
                        {unlocked ? `#${b.startStage}–${Math.min(b.endStage, maxStageReached)}` : '未解鎖'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="defeat-stage-stepper">
                <button
                  type="button"
                  className="hud-btn"
                  disabled={pickedStage <= biomeDef.startStage}
                  onClick={() => setPickedStage((v) => Math.max(biomeDef.startStage, v - 1))}
                >
                  −1
                </button>
                <strong className="defeat-stage-picked">
                  {biomeDef.name} 第 #{pickedStage} 關
                </strong>
                <button
                  type="button"
                  className="hud-btn"
                  disabled={pickedStage >= biomeMaxUnlocked}
                  onClick={() => setPickedStage((v) => Math.min(biomeMaxUnlocked, v + 1))}
                >
                  +1
                </button>
              </div>

              <div className="defeat-quick-nodes">
                {quickNodes.slice(0, 8).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`defeat-node-chip ${pickedStage === st ? 'active' : ''}`}
                    onClick={() => setPickedStage(st)}
                  >
                    #{st}
                  </button>
                ))}
              </div>

              <div className="defeat-map-actions">
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => setMapPickerOpen(false)}
                >
                  返回
                </button>
                <button
                  type="button"
                  className="hud-btn hud-btn-gold"
                  onClick={() => {
                    setMapPickerOpen(false);
                    selectFarmMapStage(pickedStage);
                  }}
                >
                  🗺️ 前往 #{pickedStage} 安全農怪
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="defeat-vignette-passive" aria-hidden="true" />
      <div className="defeat-compact-banner">
        <span className="defeat-compact-text">☠️ 羅德戰敗（強化中）</span>
        <div className="defeat-compact-actions">
          <button className="hud-btn defeat-compact-retry" onClick={retryCurrentStage}>
            ⚔️ 滿血再戰
          </button>
          <button className="hud-btn defeat-compact-retreat" onClick={retreatToSafeFarm}>
            🔄 安全農怪
          </button>
        </div>
      </div>
    </>
  );
}
