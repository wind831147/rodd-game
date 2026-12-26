import { useEffect, useMemo, useRef, useState } from 'react';
import { formatNum } from '../../shared/format';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { BACKUP_FAILED_TEXT } from './saveBackup';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { getBiomeForStage } from '../world/worldData';
import { SaveBackupList } from './SaveBackupList';
import { decodeSavePayload } from './saveData';

export function SaveTransferModal() {
  const showSaveModal = useGameStore((s) => s.showSaveModal);
  const closeSaveModal = useGameStore((s) => s.closeSaveModal);
  const exportSaveCode = useGameStore((s) => s.exportSaveCode);
  const importSaveCode = useGameStore((s) => s.importSaveCode);

  const [exportedCode, setExportedCode] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyHint, setCopyHint] = useState('');
  const [importCode, setImportCode] = useState('');
  const [pasteHint, setPasteHint] = useState('');
  const copyTimerRef = useRef<number | null>(null);
  const exportTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!showSaveModal) {
      setExportedCode('');
      setShowCodeBox(false);
      setCopied(false);
      setCopyHint('');
      setImportCode('');
      setPasteHint('');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    }
  }, [showSaveModal]);
  useEscLayer(showSaveModal, closeSaveModal);
  const { armedKey, press } = useTimedConfirm();

  const trimmedImport = importCode.trim();
  const decodedPreview = useMemo(() => {
    if (!trimmedImport) return null;
    return decodeSavePayload(trimmedImport);
  }, [trimmedImport]);

  if (!showSaveModal) return null;

  const previewHeroLevel = decodedPreview?.party?.[0]?.level ?? 1;
  const previewBiomeName = decodedPreview ? getBiomeForStage(decodedPreview.stage).name : '';

  const handleCopyBackup = async () => {
    const code = exportSaveCode();
    setExportedCode(code);
    setCopyHint('');

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setCopied(false);
          copyTimerRef.current = null;
        }, 2200);
        return;
      } catch {
        // Fallback to manual selection below
      }
    }

    setCopied(false);
    setShowCodeBox(true);
    setCopyHint('瀏覽器未開放自動複製，請點擊下方存檔碼手動複製。');
    requestAnimationFrame(() => {
      exportTextareaRef.current?.focus();
      exportTextareaRef.current?.select();
    });
  };

  const handleToggleCodeBox = () => {
    if (!showCodeBox) {
      setExportedCode(exportSaveCode());
    }
    setShowCodeBox((v) => !v);
  };

  const handlePasteFromClipboard = async () => {
    setPasteHint('');
    if (!navigator.clipboard?.readText) {
      setPasteHint('請點擊下方輸入框長按貼上存檔碼。');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setPasteHint('剪貼簿目前為空。');
        return;
      }
      setImportCode(text.trim());
    } catch {
      setPasteHint('未授權讀取剪貼簿，請點擊輸入框長按貼上。');
    }
  };

  const handleRestore = () => {
    if (!decodedPreview) return;
    const ok = importSaveCode(trimmedImport);
    if (ok) {
      closeSaveModal();
    } else {
      // The code itself was already checked for the preview
      setPasteHint(BACKUP_FAILED_TEXT);
    }
  };

  return (
    <div
      className="modal-backdrop save-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="存檔備份與還原"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSaveModal();
      }}
    >
      <div className="modal-card save-transfer-card glass-panel-gold">
        <div className="save-modal-header">
          <div className="save-modal-title">💾 存檔備份／還原</div>
          <button
            type="button"
            className="hud-btn save-modal-close"
            onClick={closeSaveModal}
            aria-label="關閉存檔視窗"
          >
            ✕
          </button>
        </div>

        <section className="save-modal-section">
          <div className="save-modal-section-head">
            <span className="save-modal-label">備份目前進度</span>
            <button
              type="button"
              className="save-modal-link-btn"
              onClick={handleToggleCodeBox}
            >
              {showCodeBox ? '收合存檔碼 ▴' : '檢視存檔碼 ▾'}
            </button>
          </div>

          <button
            type="button"
            className={`hud-btn save-modal-big-btn ${copied ? 'is-copied' : 'hud-btn-gold'}`}
            onClick={handleCopyBackup}
          >
            {copied ? '✓ 已複製存檔碼！' : '📋 複製存檔碼'}
          </button>

          {copyHint && <div className="save-modal-hint">{copyHint}</div>}

          {showCodeBox && (
            <textarea
              ref={exportTextareaRef}
              readOnly
              className="save-textarea save-modal-readonly"
              value={exportedCode}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="唯讀 Base64 存檔碼"
            />
          )}
        </section>

        <section className="save-modal-section">
          <div className="save-modal-section-head">
            <span className="save-modal-label">還原存檔</span>
            <div className="save-modal-mini-actions">
              <button
                type="button"
                className="hud-btn save-modal-chip-btn"
                onClick={handlePasteFromClipboard}
              >
                📋 貼上
              </button>
              {importCode.length > 0 && (
                <button
                  type="button"
                  className="hud-btn save-modal-chip-btn"
                  onClick={() => {
                    setImportCode('');
                    setPasteHint('');
                  }}
                >
                  清除
                </button>
              )}
            </div>
          </div>

          <textarea
            id="save-code-restore-input"
            name="saveCodeRestore"
            className="save-textarea"
            value={importCode}
            onChange={(e) => {
              setImportCode(e.target.value);
              if (pasteHint) setPasteHint('');
            }}
            placeholder="貼上 Base64 存檔碼…"
          />

          {pasteHint && <div className="save-modal-hint">{pasteHint}</div>}

          {trimmedImport.length > 0 &&
            (decodedPreview ? (
              <div className="save-modal-preview is-valid">
                <strong>
                  ✓ {previewBiomeName} #{decodedPreview.stage} · Lv.{previewHeroLevel} · 💰{' '}
                  {formatNum(decodedPreview.gold ?? 0)}
                </strong>
                <span>還原會覆蓋目前進度；覆蓋前會自動備份</span>
              </div>
            ) : (
              <div className="save-modal-preview is-invalid">
                ⚠️ 存檔碼格式不正確，請確認是否完整複製
              </div>
            ))}

          <button
            type="button"
            className="hud-btn hud-btn-gold save-modal-big-btn"
            disabled={!decodedPreview}
            onKeyDown={blockHeldKey}
            onClick={() => press(trimmedImport, handleRestore)}
          >
            {armedKey !== null && armedKey === trimmedImport ? '確認覆蓋目前進度？' : '📥 還原存檔'}
          </button>
        </section>

        <SaveBackupList onRestored={closeSaveModal} />
      </div>
    </div>
  );
}
