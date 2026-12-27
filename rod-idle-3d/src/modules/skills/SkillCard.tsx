import type { HeroBuildId, SkillId } from '../../shared/types';
import { useHoldRepeat } from '../../shared/ui/useHoldRepeat';
import { useGameStore } from '../../store/gameStore';
import { TRAIT_META } from '../enemies/enemyTraits';
import { getTraitsForSkill } from './skillSets';
import {
  MASTERY_UNLOCK_LEVEL,
  SKILL_MASTERIES,
  getActiveVariant,
  isMasteryUnlocked,
} from './skillMasteries';
import { BULWARK_MAX_LEVEL, SKILLS, getSkillCapForId, getSkillSummary, isSkillUnlocked } from './skillsData';

const SKILL_HOLD_TIMING = { delayMs: 400, intervalMs: 240 };

/** 「🪨 岩甲、💚 再生」, or an empty text for skills that suit every Boss */
function getTraitText(id: SkillId): string {
  return getTraitsForSkill(id)
    .map((trait) => `${TRAIT_META[trait].icon} ${TRAIT_META[trait].name}`)
    .join('、');
}

interface SkillUpgradeButtonProps {
  id: SkillId;
  buildId: HeroBuildId;
  step: number;
  disabled: boolean;
}

function SkillUpgradeButton({ id, buildId, step, disabled }: SkillUpgradeButtonProps) {
  const upgradeSkillBulk = useGameStore((s) => s.upgradeSkillBulk);
  const holdProps = useHoldRepeat(
    () => upgradeSkillBulk(id, step, buildId),
    disabled,
    SKILL_HOLD_TIMING,
  );
  return (
    <button
      type="button"
      className="hud-btn hud-btn-gold skill-hold-btn"
      disabled={disabled}
      // The card behind it selects the skill on click
      onClick={(e) => e.stopPropagation()}
      {...holdProps}
    >
      升級 +{step}
    </button>
  );
}

interface SkillCardProps {
  id: SkillId;
  buildId: HeroBuildId;
  isPicked: boolean;
  isGuided: boolean;
  onPick: (id: SkillId | null) => void;
  onLearned: (id: SkillId) => void;
}

/** One skill with its level in the set that is being edited */
export function SkillCard({ id, buildId, isPicked, isGuided, onPick, onLearned }: SkillCardProps) {
  const heroLevel = useGameStore((s) => s.party[0].level);
  const level = useGameStore((s) => s.skillSets[buildId].levels[id]);
  const rawVariants = useGameStore((s) => s.skillSets[buildId].variants);
  const isEquipped = useGameStore((s) => s.skillSets[buildId].slots.includes(id));
  const isLearned = useGameStore((s) => s.learnedSkills.includes(id));
  const hasPoints = useGameStore((s) => s.getAvailableSkillPoints(buildId) > 0);
  const learnSkill = useGameStore((s) => s.learnSkill);
  const setSkillVariant = useGameStore((s) => s.setSkillVariant);

  const def = SKILLS[id];
  const unlocked = isSkillUnlocked(id, heroLevel);
  const learned = unlocked && isLearned;
  const learnable = unlocked && !learned;
  const masteryUnlocked = isMasteryUnlocked(heroLevel);
  const activeVariant = getActiveVariant(rawVariants, id, heroLevel);
  const branches = SKILL_MASTERIES[id];
  const maxLevel = getSkillCapForId(id, heroLevel);
  const isHardCap = id === 'iron_bulwark' && level >= BULWARK_MAX_LEVEL;
  const isLevelCapped = level >= maxLevel;
  const traitText = getTraitText(id);
  const states = [
    !unlocked && 'is-locked',
    learnable && 'is-learnable',
    isPicked && 'is-picked',
    isGuided && !isPicked && 'is-guide-equip',
  ].filter(Boolean);

  return (
    <div
      className={`skill-card ${states.join(' ')}`}
      data-skill={id}
      draggable={learned}
      onDragStart={(e) => {
        if (learned) e.dataTransfer.setData('text/rod-skill', id);
      }}
      onClick={() => {
        if (learned) onPick(isPicked ? null : id);
      }}
    >
      <div className="skill-card-head">
        <img className="skill-card-icon" src={def.icon} alt={def.name} draggable={false} />
        <div className="skill-card-body">
          <div className="skill-card-title-row">
            <div className="skill-card-name-group">
              <strong className="skill-card-name">{def.name}</strong>
              {learned ? (
                <span className="skill-card-lv-inline">
                  Lv.{level}/{maxLevel}
                </span>
              ) : learnable ? (
                <span className="skill-card-learn-chip">✨ 可學習</span>
              ) : (
                <span className="skill-card-lock-chip">🔒 Lv.{def.unlockLevel} 解鎖</span>
              )}
            </div>
            {learned && isEquipped && <span className="skill-equipped-badge">已配置</span>}
          </div>
          <p className="skill-card-desc">{def.description}</p>
        </div>
      </div>
      <div className="skill-card-facts">
        {traitText && <div className="skill-card-traits">適合對付：{traitText}</div>}
        <div className="skill-card-scaled">{getSkillSummary(id, level, activeVariant)}</div>
        <div className="skill-card-meta">
          冷卻 {def.cooldown} 秒
          {learned
            ? ' · 可拖曳或點擊配置'
            : learnable
              ? ' · 免費學習'
              : ` · 角色 Lv.${def.unlockLevel} 解鎖學習`}
        </div>
      </div>

      {learned && (
        <div className="skill-mastery-box" onClick={(e) => e.stopPropagation()}>
          {!masteryUnlocked ? (
            <div className="skill-mastery-locked">🔒 Lv.{MASTERY_UNLOCK_LEVEL} 解鎖專精分支</div>
          ) : (
            <>
              <div className="skill-mastery-head">
                <span>✦ 專精分支（免費切換）</span>
              </div>
              <div className="skill-mastery-pills">
                {(['a', 'b'] as const).map((choice) => {
                  const branch = branches[choice];
                  const isActive = activeVariant === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      className={`skill-mastery-pill ${isActive ? 'is-active' : ''}`}
                      data-variant={`${id}-${choice}`}
                      onClick={() => setSkillVariant(id, choice, buildId)}
                    >
                      {choice === 'a' ? 'A' : 'B'} · {branch.name}
                    </button>
                  );
                })}
              </div>
              <div className="skill-mastery-summary">{branches[activeVariant].summary}</div>
            </>
          )}
        </div>
      )}

      {!unlocked ? (
        <button type="button" className="hud-btn" disabled>
          Lv.{def.unlockLevel} 解鎖
        </button>
      ) : learnable ? (
        <button
          type="button"
          className="hud-btn hud-btn-gold skill-learn-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (!learnSkill(id)) return;
            onLearned(id);
          }}
        >
          ✨ 學習技能
        </button>
      ) : isLevelCapped ? (
        <button type="button" className="hud-btn" disabled>
          {isHardCap ? '已達滿級（MAX）' : `已達上限（需角色 Lv.${level * 2}）`}
        </button>
      ) : (
        <div className="skill-upgrade-btn-row">
          <SkillUpgradeButton id={id} buildId={buildId} step={1} disabled={!hasPoints} />
          <SkillUpgradeButton id={id} buildId={buildId} step={5} disabled={!hasPoints} />
        </div>
      )}
    </div>
  );
}
