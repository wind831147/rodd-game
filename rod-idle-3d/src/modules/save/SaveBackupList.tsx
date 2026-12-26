import { useState } from 'react';
import { formatNum } from '../../shared/format';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { BACKUP_FAILED_TEXT, readBackups, type BackupReason } from './saveBackup';
import { decodeSavePayload } from './saveData';

const REASON_LABEL: Record<BackupReason, string> = {
  import: '匯入前',
  new_game: '重新開始前',
  restore: '還原前',
};

function formatTime(savedAt: number): string {
  return new Date(savedAt).toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Progress replaced by an import or a new game on this device */
export function SaveBackupList({ onRestored }: { onRestored: () => void }) {
  const [backups] = useState(readBackups);
  const [failText, setFailText] = useState<string | null>(null);
  const restoreBackup = useGameStore((s) => s.restoreBackup);
  const { armedKey, press } = useTimedConfirm();
  if (backups.length === 0) return null;

  return (
    <section className="save-modal-section">
      <span className="save-modal-label">還原上一份進度（只存在這台裝置）</span>
      {backups.map((b) => {
        const key = String(b.savedAt);
        return (
          <div key={key} className="save-backup-row">
            <span>
              <strong>
                #{b.stage} · Lv.{b.level} · 💰 {formatNum(b.gold)}
              </strong>
              <small>
                {REASON_LABEL[b.reason] ?? '先前'} {formatTime(b.savedAt)}
              </small>
            </span>
            <button
              type="button"
              className={`hud-btn save-backup-btn ${armedKey === key ? 'is-confirming' : ''}`}
              onKeyDown={blockHeldKey}
              onClick={() =>
                press(key, () => {
                  if (restoreBackup(b.savedAt)) onRestored();
                  else setFailText(decodeSavePayload(b.code) ? BACKUP_FAILED_TEXT : '這份備份已損壞，無法還原。');
                })
              }
            >
              {armedKey === key ? '確認覆蓋目前進度？' : '還原'}
            </button>
          </div>
        );
      })}
      {failText && (
        <div className="save-modal-hint" role="alert">
          {failText}
        </div>
      )}
    </section>
  );
}
