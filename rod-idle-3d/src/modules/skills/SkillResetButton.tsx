import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import type { HeroBuildId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { BUILD_LABEL } from '../hero/heroBuilds';

/** Free, but it empties every skill of one set, so it takes a second press */
export function SkillResetButton({ buildId }: { buildId: HeroBuildId }) {
  const spentSkillPoints = useGameStore((s) => s.getTotalSpentSkillPoints(buildId));
  const resetSkills = useGameStore((s) => s.resetSkills);
  const hasTwoSets = useGameStore((s) => s.party[0].builds.bossEnabled);
  const { armedKey, press, cancel } = useTimedConfirm();
  const isArmed = armedKey !== null && spentSkillPoints > 0;
  // Only the set on screen is emptied, so the button says which one
  const name = hasTwoSets ? BUILD_LABEL[buildId].slice(0, -2) : '';

  return (
    <div className="drawer-skill-tools">
      <button
        type="button"
        className={`hud-btn drawer-reset-sp-btn ${isArmed ? 'is-confirming' : ''}`}
        disabled={spentSkillPoints === 0}
        onKeyDown={blockHeldKey}
        onClick={() => press('reset', () => resetSkills(buildId))}
      >
        {isArmed ? `確認重置 ${name}技能？退回 ${spentSkillPoints} 點` : `🔄 免費重置 ${name}技能`}
      </button>
      {isArmed && (
        <button type="button" className="hud-btn drawer-reset-cancel-btn" onClick={cancel}>
          取消
        </button>
      )}
    </div>
  );
}
