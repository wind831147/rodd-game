import { useEffect, useState } from 'react';
import { formatNum } from '../../shared/format';
import type { WeatherType } from '../../shared/types';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { useGameStore } from '../../store/gameStore';
import { StagePicker } from '../combat/StagePicker';
import { RenderStyleRow } from './RenderStyleRow';
import { requestCameraReset } from './cameraResetBus';
import { WEATHER_META } from './worldData';

const DEBUG_WEATHERS: { value: WeatherType | null; label: string }[] = [
  { value: null, label: '自動' },
  { value: 'sunny', label: '☀️ 晴天' },
  { value: 'rain', label: '⛈️ 雷雨' },
  { value: 'blizzard', label: '❄️ 暴雪' },
  { value: 'volcano', label: '🌋 火山' },
];

/** Players of the published game must not jump stages by accident; `?debug=1` brings the tools back */
const HAS_DEBUG_TOOLS =
  import.meta.env.DEV || new URLSearchParams(window.location.search).get('debug') === '1';

const DEBUG_JUMPS: { stage: number; label: string }[] = [
  { stage: 1, label: '#1 森林' },
  { stage: 10, label: '#10 大Boss' },
  { stage: 50, label: '#50 終極Boss' },
  { stage: 51, label: '#51 沙漠' },
  { stage: 100, label: '#100 沙漠終極' },
  { stage: 101, label: '#101 冰原' },
  { stage: 150, label: '#150 冰原終極' },
  { stage: 151, label: '#151 火山' },
  { stage: 200, label: '#200 火山終極' },
  { stage: 201, label: '#201 古遺跡' },
  { stage: 250, label: '#250 遺跡終極' },
  { stage: 251, label: '#251 星穹聖殿' },
  { stage: 300, label: '#300 聖殿終極' },
];

export function TopBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const [previewToolsOpen, setPreviewToolsOpen] = useState(false);
  const stage = useGameStore((s) => s.stage);
  const zoneName = useGameStore((s) => s.zoneName);
  const weather = useGameStore((s) => s.weather);
  const weatherOverride = useGameStore((s) => s.weatherOverride);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const wavesInStage = useGameStore((s) => s.wavesInStage);
  // The defeat screen brings its own picker
  const canPickStage = useGameStore((s) => s.combatPhase !== 'defeated');
  const enemyTier = useGameStore((s) => s.enemy.tier);
  const heroLevel = useGameStore((s) => s.party[0].level);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const speed = useGameStore((s) => s.speed);
  const muted = useGameStore((s) => s.muted);
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const cancelAutoRetreat = useGameStore((s) => s.cancelAutoRetreat);
  const cycleSpeed = useGameStore((s) => s.cycleSpeed);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const openSaveModal = useGameStore((s) => s.openSaveModal);
  const debugJumpStage = useGameStore((s) => s.debugJumpStage);
  const debugGrantResources = useGameStore((s) => s.debugGrantResources);
  const debugSetWeather = useGameStore((s) => s.debugSetWeather);

  useEffect(() => {
    if (!canPickStage) setStagePickerOpen(false);
  }, [canPickStage]);
  // One overlay at a time: a panel closes the menus, and the menus close the panel
  useEffect(() => {
    if (!activeTab) return;
    setStagePickerOpen(false);
    setMenuOpen(false);
  }, [activeTab]);
  useEscLayer(stagePickerOpen, () => setStagePickerOpen(false));
  useEscLayer(menuOpen, () => setMenuOpen(false));

  const weatherMeta = WEATHER_META[weather];
  const closeMenu = () => setMenuOpen(false);
  const closePanel = () => {
    if (activeTab) setTab(null);
  };
  const toggleMenu = () => {
    closePanel();
    cancelAutoRetreat();
    setStagePickerOpen(false);
    setMenuOpen((v) => !v);
  };

  return (
    <header className="top-bar glass-panel-gold">
      <div className="top-row-main">
        <div className="top-zone-group">
          <button
            type="button"
            className="stage-pill"
            disabled={!canPickStage}
            title="選擇關卡"
            aria-expanded={stagePickerOpen && canPickStage}
            onClick={() => {
              closePanel();
              setMenuOpen(false);
              setStagePickerOpen((v) => !v);
            }}
          >
            {zoneName} #{stage}
            <span aria-hidden="true">▾</span>
          </button>
          {enemyTier === 'normal' && (
            <div className="kill-pips top-pips-mobile" aria-label={`討伐進度 ${killsInStage}/${wavesInStage}`}>
              {Array.from({ length: wavesInStage }, (_, idx) => (
                <span key={idx} className={`pip ${idx < killsInStage ? 'filled' : ''}`} />
              ))}
            </div>
          )}
          <span className={`weather-pill weather-${weather}`} title={`目前天氣：${weatherMeta.label}`}>
            <span>{weatherMeta.icon}</span>
            <span className="weather-label">{weatherMeta.label}</span>
          </span>
        </div>

        <div className="top-actions top-actions-mobile">
          <button className="hud-btn hud-btn-gold" onClick={cycleSpeed} title="切換戰鬥倍速">
            {speed}x
          </button>
          <button
            type="button"
            className={`hud-btn ${menuOpen ? 'hud-btn-gold' : ''}`}
            onClick={toggleMenu}
            title="系統與功能選單"
            aria-label="展開功能選單"
            aria-expanded={menuOpen}
          >
            ⋯
          </button>
        </div>
      </div>

      <div className="top-row-resources">
        <span className="stat-chip">Lv.{heroLevel}</span>
        <span className="stat-chip">💰 {formatNum(gold)}</span>
        <span className="stat-chip">💎 {formatNum(materials)}</span>
      </div>

      <div className="top-actions top-actions-desktop">
        <button className="hud-btn hud-btn-gold" onClick={cycleSpeed} title="切換戰鬥倍速">
          {speed}x
        </button>
        <button className="hud-btn" onClick={toggleMute} title="音效開關">
          {muted ? '🔇' : '🔊'}
        </button>
        <button
          type="button"
          className={`hud-btn ${menuOpen ? 'hud-btn-gold' : ''}`}
          onClick={toggleMenu}
          title="系統與功能選單"
          aria-label="展開功能選單"
          aria-expanded={menuOpen}
        >
          ⋯
        </button>
      </div>

      {stagePickerOpen && canPickStage && (
        <div className="stage-picker-pop glass-panel-gold">
          <StagePicker initialStage={stage} onClose={() => setStagePickerOpen(false)} />
        </div>
      )}

      {menuOpen && (
        <div className="debug-menu glass-panel-gold" role="menu" aria-label="系統選單">
          <div className="debug-menu-header">
            <span className="debug-menu-title">⋯ 系統選單</span>
            <button type="button" className="hud-btn" onClick={closeMenu} aria-label="關閉選單">
              ✕
            </button>
          </div>

          <div className="menu-system-actions">
            <button
              type="button"
              className="hud-btn menu-action-row"
              onClick={() => {
                closeMenu();
                returnToTitle();
              }}
            >
              🏠 回到目錄
            </button>
            <button
              type="button"
              className="hud-btn hud-btn-gold menu-action-row"
              onClick={() => {
                closeMenu();
                openSaveModal();
              }}
            >
              💾 存檔備份／還原
            </button>
            <button
              type="button"
              className="hud-btn menu-action-row"
              onClick={() => {
                requestCameraReset();
                closeMenu();
              }}
            >
              🎥 重設 3D 視角
            </button>
            <button type="button" className="hud-btn menu-action-row" onClick={toggleMute}>
              {muted ? '🔇 音效：關閉（點此開啟）' : '🔊 音效：開啟（點此靜音）'}
            </button>
            <RenderStyleRow />
          </div>

          {HAS_DEBUG_TOOLS && <button
            type="button"
            className="menu-preview-toggle"
            aria-expanded={previewToolsOpen}
            onClick={() => setPreviewToolsOpen((v) => !v)}
          >
            <span>🔧 預覽與除錯工具</span>
            <span>{previewToolsOpen ? '▴' : '▾'}</span>
          </button>}

          {HAS_DEBUG_TOOLS && previewToolsOpen && (
            <div className="menu-preview-body">
              <div className="debug-grid">
                {DEBUG_JUMPS.map((j) => (
                  <button
                    key={j.stage}
                    type="button"
                    className="hud-btn"
                    onClick={() => {
                      debugJumpStage(j.stage);
                      closeMenu();
                    }}
                  >
                    {j.label}
                  </button>
                ))}
              </div>

              <div className="debug-section-label">🌦 天氣預覽</div>
              <div className="debug-weather-grid">
                {DEBUG_WEATHERS.map((w) => (
                  <button
                    key={w.value ?? 'auto'}
                    type="button"
                    className={`hud-btn ${weatherOverride === w.value ? 'hud-btn-gold' : ''}`}
                    onClick={() => debugSetWeather(w.value)}
                  >
                    {w.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="hud-btn hud-btn-gold"
                onClick={() => debugGrantResources(100000, 50)}
              >
                +100K 金幣 / +50 素材
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function WorldBanners() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  // An open panel stays readable: the reward is also in the battle log
  const bossClearBanner = useGameStore((s) => (s.activeTab === null ? s.bossClearBanner : null));
  const pendingStage = useGameStore((s) => s.pendingStage);
  const pendingBiomeName = useGameStore((s) => s.pendingBiomeName);
  const stage = useGameStore((s) => s.stage);
  const zoneName = useGameStore((s) => s.zoneName);

  const targetStage = pendingStage ?? stage;

  return (
    <>
      {bossClearBanner && (
        <div
          key={bossClearBanner.id}
          className={`boss-clear-overlay ${bossClearBanner.tier === 'mega_boss' ? 'mega' : 'major'}`}
        >
          <div className="boss-clear-ribbon">
            <div className="boss-clear-sub">
              {bossClearBanner.tier === 'mega_boss'
                ? `BIOME CONQUERED • STAGE #${bossClearBanner.stage}`
                : `STAGE #${bossClearBanner.stage} CLEARED`}
            </div>
            <div className="boss-clear-title">
              {bossClearBanner.tier === 'mega_boss'
                ? '👑 霸主討伐！區域通關！'
                : '⚔️ BOSS 擊破！通關成功！'}
            </div>
            <div className="boss-clear-rewards">
              擊敗【{bossClearBanner.bossName}】・💰 +{formatNum(bossClearBanner.goldGain)} ・ ✨ +
              {formatNum(bossClearBanner.expGain)}
            </div>
          </div>
        </div>
      )}

      {combatPhase === 'biome_transition' && (
        <div className="biome-banner-overlay">
          <div className="biome-banner-card">
            <div className="biome-banner-sub">✨ 浮空島傳送陣啟動・踏入全新領域 ✨</div>
            <div className="biome-banner-title">{pendingBiomeName ?? zoneName}</div>
            <div className="biome-banner-stage">STAGE #{targetStage}</div>
          </div>
        </div>
      )}

    </>
  );
}
