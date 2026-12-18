import { useMemo, useState } from 'react';
import { formatDuration, formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { RARITY_META } from '../equipment/equipmentData';
import { MAX_OFFLINE_SECONDS, computeOfflineRatePreview } from './saveData';
import './save.css';

export function HomeSavePanel() {
  const [saveCode, setSaveCode] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const stage = useGameStore((s) => s.stage);
  const hero = useGameStore((s) => s.party[0]);
  const equipped = useGameStore((s) => s.equipped);
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const logs = useGameStore((s) => s.logs);
  const exportSaveCode = useGameStore((s) => s.exportSaveCode);
  const importSaveCode = useGameStore((s) => s.importSaveCode);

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
        <div className="idle-rate-card">
          <div className="idle-rate-header">
            <strong>🌙 離線與背景掛機效率</strong>
            <span className="idle-rate-badge">上限 24 小時</span>
          </div>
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
            關閉瀏覽器、切分頁或手機鎖屏超過 1 分鐘自動累計，並連動「一鍵分解」自動保留高戰力裝備。
          </div>
        </div>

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
  const claimOfflineSummary = useGameStore((s) => s.claimOfflineSummary);
  const showVictoryModal = useGameStore((s) => s.showVictoryModal);
  const dismissVictoryModal = useGameStore((s) => s.dismissVictoryModal);

  const totalGold = offlineSummary ? offlineSummary.goldEarned + offlineSummary.dismantleGold : 0;
  const totalMaterials = offlineSummary
    ? offlineSummary.materialsEarned + offlineSummary.dismantleMaterials
    : 0;
  const hitCap = offlineSummary ? offlineSummary.elapsedSeconds >= MAX_OFFLINE_SECONDS : false;

  return (
    <>
      {offlineSummary && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">🌙 離線掛機收益結算</div>
            <div className="offline-subtitle">
              離線時間：{formatDuration(offlineSummary.elapsedSeconds)}
              {hitCap ? '（已達 24 小時上限）' : ''} · 第 {offlineSummary.farmStage} 關安全農怪
              <br />
              保留原關卡進度・領取後生命回滿
            </div>
            <div className="modal-stats">
              <div className="stat-card">
                <span className="stat-card-label">獲得金幣</span>
                <span className="stat-card-value">💰 +{formatNum(totalGold)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">
                  獲得經驗{offlineSummary.levelsGained > 0 ? `（⬆️ +${offlineSummary.levelsGained} 級）` : ''}
                </span>
                <span className="stat-card-value">✨ +{formatNum(offlineSummary.expEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得素材</span>
                <span className="stat-card-value">💎 +{formatNum(totalMaterials)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">估算討伐數</span>
                <span className="stat-card-value">⚔️ {formatNum(offlineSummary.killsEstimated)} 隻</span>
              </div>
            </div>

            {(offlineSummary.keptItems.length > 0 || offlineSummary.dismantledCount > 0) && (
              <div className="offline-loot-box">
                <div className="offline-loot-header">
                  <span>🎁 離線裝備掉落</span>
                  <span>保留 {offlineSummary.keptItems.length} 件</span>
                </div>

                {offlineSummary.keptItems.length > 0 && (
                  <div className="offline-loot-list">
                    {offlineSummary.keptItems.slice(0, 6).map((item) => {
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
                    {offlineSummary.keptItems.length > 6 && (
                      <div className="offline-loot-more">
                        …另有 {offlineSummary.keptItems.length - 6} 件高戰力裝備已準備入包
                      </div>
                    )}
                  </div>
                )}

                {offlineSummary.dismantledCount > 0 && (
                  <div className="offline-dismantle-note">
                    ♻️ 已依分解設定與背包空間自動分解 {formatNum(offlineSummary.dismantledCount)} 件
                    （額外 💰+{formatNum(offlineSummary.dismantleGold)} · 💎+{formatNum(offlineSummary.dismantleMaterials)}）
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
