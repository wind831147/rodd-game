import { useState } from 'react';
import { formatDuration, formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import './save.css';

export function HomeSavePanel() {
  const [saveCode, setSaveCode] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const logs = useGameStore((s) => s.logs);
  const exportSaveCode = useGameStore((s) => s.exportSaveCode);
  const importSaveCode = useGameStore((s) => s.importSaveCode);

  const handleExport = () => {
    const code = exportSaveCode();
    setSaveCode(code);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setSaveMsg('已產生並複製 Base64 存檔碼！');
    } else {
      setSaveMsg('已產生 Base64 存檔碼，請手動複製。');
    }
  };

  const handleImport = () => {
    const ok = importSaveCode(saveCode);
    setSaveMsg(ok ? '存檔匯入成功！' : '存檔碼格式錯誤，請確認後再試。');
  };

  return (
    <>
      <div className="tab-sticky-top">
        <div className="save-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12.5 }}>💾 存檔碼管理（Base64）</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="hud-btn hud-btn-gold" onClick={handleExport}>
                匯出存檔碼
              </button>
              <button className="hud-btn" onClick={handleImport}>
                匯入存檔碼
              </button>
            </div>
          </div>
          <textarea
            id="save-code-input"
            name="saveCode"
            className="save-textarea"
            value={saveCode}
            onChange={(e) => setSaveCode(e.target.value)}
            placeholder="點擊「匯出存檔碼」產生備份，或貼上存檔碼後點「匯入存檔碼」..."
          />
          {saveMsg && <div style={{ fontSize: 11.5, color: '#fde68a' }}>{saveMsg}</div>}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>
          完整戰鬥紀錄
        </div>
      </div>

      <div className="tab-scroll-list">
        <div className="full-log-box">
          {logs.map((entry) => (
            <div key={entry.id} className={`log-entry ${entry.category}`}>
              • {entry.message}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function OfflineAndVictoryModals() {
  const offlineSummary = useGameStore((s) => s.offlineSummary);
  const dismissOfflineSummary = useGameStore((s) => s.dismissOfflineSummary);
  const showVictoryModal = useGameStore((s) => s.showVictoryModal);
  const dismissVictoryModal = useGameStore((s) => s.dismissVictoryModal);

  return (
    <>
      {offlineSummary && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">🌙 離線掛機收益結算</div>
            <div style={{ fontSize: 13, color: '#cbd5e1' }}>
              離線時間：{formatDuration(offlineSummary.elapsedSeconds)}
            </div>
            <div className="modal-stats">
              <div className="stat-card">
                <span className="stat-card-label">獲得金幣</span>
                <span className="stat-card-value">💰 +{formatNum(offlineSummary.goldEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得經驗</span>
                <span className="stat-card-value">✨ +{formatNum(offlineSummary.expEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得素材</span>
                <span className="stat-card-value">💎 +{formatNum(offlineSummary.materialsEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">估算討伐數</span>
                <span className="stat-card-value">⚔️ {formatNum(offlineSummary.killsEstimated)} 隻</span>
              </div>
            </div>
            <button
              className="hud-btn hud-btn-gold"
              style={{ padding: '10px 14px', fontSize: 14 }}
              onClick={dismissOfflineSummary}
            >
              領取
            </button>
          </div>
        </div>
      )}

      {showVictoryModal && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">👑 恭喜通關《羅德放置 3D》！</div>
            <p style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.6 }}>
              大劍戰士羅德成功擊敗第 150 關終極大 Boss
              <br />
              <strong style={{ color: '#fde047' }}>【永凍冰晶巨龍・極地之王】</strong>！
              <br />
              你已征服翠綠森林、灼熱沙漠與永凍冰原，接下來可繼續挑戰無盡輪迴關卡！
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
      )}
    </>
  );
}
