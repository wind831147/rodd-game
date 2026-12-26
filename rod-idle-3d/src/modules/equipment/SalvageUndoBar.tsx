import { useEffect } from 'react';
import { formatNum } from '../../shared/format';
import { blockHeldKey } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { SALVAGE_UNDO_MS, getUndoBlock } from './bag';
import type { SalvageUndo } from '../../shared/types';

function UndoContent({ undo }: { undo: SalvageUndo }) {
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const inventory = useGameStore((s) => s.inventory);
  const undoSalvage = useGameStore((s) => s.undoSalvage);
  const clearSalvageUndo = useGameStore((s) => s.clearSalvageUndo);

  useEffect(() => {
    const left = Math.max(0, undo.at + SALVAGE_UNDO_MS - performance.now());
    const timer = window.setTimeout(() => clearSalvageUndo(undo.id), left);
    return () => window.clearTimeout(timer);
  }, [undo, clearSalvageUndo]);

  const block = getUndoBlock({ gold, materials, inventory, salvageUndo: undo }, performance.now());
  if (block === 'expired') return null;
  const reason =
    block === 'gold'
      ? `金幣已花掉，還差 ${formatNum(Math.ceil(undo.gold - gold))}，無法復原`
      : block === 'materials'
        ? `素材已花掉，還差 ${undo.mat - materials}，無法復原`
        : block === 'bag'
          ? '背包放不下，無法復原'
          : null;

  return (
    <div className="salvage-undo-bar" role="status">
      <span className="salvage-undo-text">
        已分解 {undo.taken.length} 件：+{formatNum(undo.gold)} 金 / +{undo.mat} 材
        {reason && <span className="salvage-undo-reason">{reason}</span>}
      </span>
      <button
        type="button"
        className="hud-btn salvage-undo-btn"
        disabled={block !== null}
        onKeyDown={blockHeldKey}
        onClick={undoSalvage}
      >
        ↩️ 復原
      </button>
    </div>
  );
}

/** Shows for 8 seconds after any salvage */
export function SalvageUndoBar() {
  const undo = useGameStore((s) => s.salvageUndo);
  return undo && <UndoContent key={undo.id} undo={undo} />;
}
