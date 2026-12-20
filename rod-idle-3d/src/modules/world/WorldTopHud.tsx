import { useState } from 'react';
import { formatNum } from '../../shared/format';
import type { WeatherType } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { WEATHER_META } from './worldData';

const DEBUG_WEATHERS: { value: WeatherType | null; label: string }[] = [
  { value: null, label: '自動' },
  { value: 'sunny', label: '☀️ 晴天' },
  { value: 'rain', label: '⛈️ 雷雨' },
  { value: 'blizzard', label: '❄️ 暴雪' },
  { value: 'volcano', label: '🌋 火山' },
];

const DEBUG_JUMPS: { stage: number; label: string }[] = [
  { stage: 1, label: '#1 森林' },
  { stage: 10, label: '#10 大Boss' },
  { stage: 50, label: '#50 終極Boss' },
  { stage: 51, label: '#51 沙漠' },
  { stage: 100, label: '#100 沙漠終極' },
  { stage: 101, label: '#101 冰原' },
  { stage: 150, label: '#150 冰原終極' },
];

export function TopBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewToolsOpen, setPreviewToolsOpen] = useState(false);
  const stage = useGameStore((s) => s.stage);
  const zoneName = useGameStore((s) => s.zoneName);
  const weather = useGameStore((s) => s.weather);
  const weatherOverride = useGameStore((s) => s.weatherOverride);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const enemyTier = useGameStore((s) => s.enemy.tier);
  const heroLevel = useGameStore((s) => s.party[0].level);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const speed = useGameStore((s) => s.speed);
  const muted = useGameStore((s) => s.muted);
  const cycleSpeed = useGameStore((s) => s.cycleSpeed);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const openSaveModal = useGameStore((s) => s.openSaveModal);
  const debugJumpStage = useGameStore((s) => s.debugJumpStage);
  const debugGrantResources = useGameStore((s) => s.debugGrantResources);
  const debugSetWeather = useGameStore((s) => s.debugSetWeather);

  const weatherMeta = WEATHER_META[weather];
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="top-bar glass-panel-gold">
      <div className="top-row-main">
        <div className="top-zone-group">
          <span className="stage-pill">
            {zoneName} #{stage}
          </span>
          {enemyTier === 'normal' && (
            <div className="kill-pips top-pips-mobile" aria-label={`討伐進度 ${killsInStage}/5`}>
              {[0, 1, 2, 3, 4].map((idx) => (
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
            onClick={() => setMenuOpen((v) => !v)}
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
          onClick={() => setMenuOpen((v) => !v)}
          title="系統與功能選單"
          aria-label="展開功能選單"
          aria-expanded={menuOpen}
        >
          ⋯
        </button>
      </div>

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
            <button type="button" className="hud-btn menu-action-row" onClick={toggleMute}>
              {muted ? '🔇 音效：關閉（點此開啟）' : '🔊 音效：開啟（點此靜音）'}
            </button>
          </div>

          <button
            type="button"
            className="menu-preview-toggle"
            aria-expanded={previewToolsOpen}
            onClick={() => setPreviewToolsOpen((v) => !v)}
          >
            <span>🔧 預覽與除錯工具</span>
            <span>{previewToolsOpen ? '▴' : '▾'}</span>
          </button>

          {previewToolsOpen && (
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
  const bossClearBanner = useGameStore((s) => s.bossClearBanner);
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

      {combatPhase === 'walking' && (
        <div className="walking-banner-pill">
          🌀 羅德正跑向傳送門 — 前往第 #{targetStage} 關！
        </div>
      )}
    </>
  );
}
