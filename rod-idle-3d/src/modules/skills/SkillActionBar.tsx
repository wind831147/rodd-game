import { useGameStore } from '../../store/gameStore';
import { getDebuffRemaining } from '../combat/combatDebuffs';
import { getAppliedBuildId, getBuildStage } from '../hero/heroBuilds';
import { getActiveVariant } from './skillMasteries';
import { SKILLS, SKILL_ORDER, SKILL_SLOT_COUNT, getSkillSummary, isSkillUnlocked } from './skillsData';

export function SkillActionBar() {
  const heroLevel = useGameStore((s) => s.party[0].level);
  const skills = useGameStore((s) => s.skills);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const activeVariants = useGameStore(
    (s) => s.skillSets[getAppliedBuildId(s.party[0].builds, getBuildStage(s))].variants,
  );
  const autoCastSkills = useGameStore((s) => s.autoCastSkills);
  const heroDebuffs = useGameStore((s) => s.heroDebuffs);
  const castSkill = useGameStore((s) => s.castSkill);
  const toggleAutoCast = useGameStore((s) => s.toggleAutoCast);
  const setTab = useGameStore((s) => s.setTab);
  const silenceRemaining = getDebuffRemaining(heroDebuffs, 'silence');

  const hasUnlearned = SKILL_ORDER.some(
    (id) => isSkillUnlocked(id, heroLevel) && !learnedSkills.includes(id),
  );
  const allSlotsEmpty = equippedSkillSlots.every((slot) => slot === null);
  const needsFirstSlotGuide =
    allSlotsEmpty && heroLevel >= SKILLS.heavy_cleave.unlockLevel && (hasUnlearned || learnedSkills.length > 0);

  return (
    <div className="skill-bar">
      {Array.from({ length: SKILL_SLOT_COUNT }, (_, idx) => {
        const id = equippedSkillSlots[idx] ?? null;
        if (!id || !isSkillUnlocked(id, heroLevel)) {
          if (idx === 0 && needsFirstSlotGuide) {
            return (
              <button
                key={idx}
                type="button"
                className="skill-btn skill-btn-empty skill-btn-guide"
                aria-label="前往技能頁學習並配置技能"
                onClick={() => setTab('skills')}
              >
                <span className="skill-btn-empty-txt">
                  {hasUnlearned ? '✨ 學技能' : '✨ 去配置'}
                </span>
              </button>
            );
          }
          return (
            <div key={idx} className="skill-btn skill-btn-empty" aria-label={`空技能欄位 ${idx + 1}`}>
              <span className="skill-btn-empty-txt">
                {idx === 0 && heroLevel < SKILLS.heavy_cleave.unlockLevel ? 'Lv.2 解鎖' : '空欄'}
              </span>
            </div>
          );
        }

        const def = SKILLS[id];
        const rt = skills[id];
        const isSilenced = silenceRemaining > 0 && id !== 'iron_bulwark';
        const onCd = rt.cooldownRemaining > 0;
        // Auto-cast keeps the shield back until the Boss is about to use a skill
        const isWaiting = id === 'iron_bulwark' && autoCastSkills && !onCd;
        const cdPct = onCd
          ? Math.max(0, Math.min(100, (rt.cooldownRemaining / Math.max(0.1, def.cooldown)) * 100))
          : 0;
        return (
          <button
            key={idx}
            className={`skill-btn skill-btn-icon-mode ${onCd ? 'on-cd' : ''} ${isSilenced ? 'is-silenced' : ''}`}
            disabled={onCd || isSilenced}
            onClick={() => castSkill(id, true)}
            aria-label={`${def.name} Lv.${rt.level}${isSilenced ? '（沉默中）' : ''}`}
            title={
              isSilenced
                ? `沉默中（剩餘 ${silenceRemaining.toFixed(1)}s），無法施放主動技能`
                : `${def.name} Lv.${rt.level}：${getSkillSummary(id, rt.level, getActiveVariant(activeVariants, id, heroLevel))}`
            }
          >
            <img className="skill-btn-img" src={def.icon} alt="" draggable={false} />
            {onCd && (
              <span
                className="skill-cd-sweep"
                style={{ height: `${cdPct}%` }}
                aria-hidden="true"
              />
            )}
            {isSilenced && (
              <span className="skill-silenced-veil" aria-hidden="true">
                🔇 {silenceRemaining.toFixed(1)}s
              </span>
            )}
            {!isSilenced && onCd ? (
              <span className="skill-btn-cd">{rt.cooldownRemaining.toFixed(1)}s</span>
            ) : !isSilenced ? (
              <span className={`skill-btn-lv-corner ${isWaiting ? 'is-waiting' : ''}`}>
                {isWaiting ? '待命' : `Lv.${rt.level}`}
              </span>
            ) : null}
          </button>
        );
      })}
      <button
        className={`auto-cast-btn ${autoCastSkills ? 'on' : ''}`}
        onClick={toggleAutoCast}
      >
        自動施放
        <br />
        {autoCastSkills ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}
