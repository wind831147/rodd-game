import { useState } from 'react';
import { formatDuration, formatNum } from '../../shared/format';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { blockHeldKey } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { BACKUP_FAILED_TEXT } from './saveBackup';

export function TitleScreenOverlay() {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [hasBackupFailed, setHasBackupFailed] = useState(false);
  const hasExistingSave = useGameStore((s) => s.hasExistingSave);
  const stage = useGameStore((s) => s.stage);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const zoneName = useGameStore((s) => s.zoneName);
  const hero = useGameStore((s) => s.party[0]);
  const gold = useGameStore((s) => s.gold);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const offlineSummary = useGameStore((s) => s.offlineSummary);
  const startGameFromTitle = useGameStore((s) => s.startGameFromTitle);
  const openSaveModal = useGameStore((s) => s.openSaveModal);
  const resetNewGame = useGameStore((s) => s.resetNewGame);

  useEscLayer(confirmRestart, () => setConfirmRestart(false));

  const showContinue = hasExistingSave || hero.level > 1 || maxStageReached > 1 || gold > 0;

  return (
    <div className="title-screen-overlay" role="dialog" aria-modal="true" aria-label="遊戲主選單">
      <div className="title-screen-card glass-panel-gold">
        <div className="title-screen-badge">3D LOW-POLY IDLE RPG</div>
        <h1 className="title-screen-heading">⚔️ 羅德放置 3D</h1>
        <p className="title-screen-sub">
          大劍戰士羅德的浮空島遠征・翠綠森林 → 灼熱沙漠 → 永凍冰原
        </p>

        {showContinue && (
          <div className="title-save-summary">
            <div className="title-save-row">
              <span>目前進度</span>
              <strong>
                {zoneName}・第 {stage} 關（最高 #{maxStageReached}）
              </strong>
            </div>
            <div className="title-save-row">
              <span>冒險者狀態</span>
              <strong>
                {hero.name} Lv.{hero.level} · 💰 {formatNum(gold)}
              </strong>
            </div>
            {lastSavedAt > 0 && (
              <div className="title-save-row">
                <span>上次遊玩</span>
                <strong>{new Date(lastSavedAt).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}</strong>
              </div>
            )}
            {offlineSummary && (
              <div className="title-offline-pill">
                🌙 已累積 {formatDuration(offlineSummary.elapsedSeconds)} 離線掛機收益（進入後領取）
              </div>
            )}
          </div>
        )}

        <div className="title-menu-actions">
          <button
            type="button"
            className="title-btn-primary"
            onClick={startGameFromTitle}
          >
            {showContinue ? '⚔️ 繼續冒險' : '⚔️ 開始遊戲'}
          </button>

          <button
            type="button"
            className="title-btn-transfer"
            onClick={openSaveModal}
          >
            💾 存檔備份／還原
          </button>

          {hasBackupFailed && (
            <div className="title-restart-warn" role="alert">
              ⚠️ {BACKUP_FAILED_TEXT}
            </div>
          )}

          {!confirmRestart ? (
            <button
              type="button"
              className="title-btn-secondary"
              onClick={() => {
                setHasBackupFailed(false);
                setConfirmRestart(true);
              }}
            >
              🔄 重新開始遊戲
            </button>
          ) : (
            <div className="title-restart-confirm">
              <div className="title-restart-warn">
                ⚠️ 確定要清除目前存檔，從 Lv.1 第 1 關重新開始嗎？目前進度會先自動備份，可從「存檔備份／還原」找回。
              </div>
              <div className="title-restart-btns">
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => setConfirmRestart(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="hud-btn hud-btn-danger"
                  onKeyDown={blockHeldKey}
                  onClick={() => {
                    setConfirmRestart(false);
                    setHasBackupFailed(!resetNewGame());
                  }}
                >
                  確認重新開始
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
