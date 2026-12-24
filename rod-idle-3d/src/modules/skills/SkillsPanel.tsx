import { useEffect, useRef, useState } from 'react';
import type { SkillId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { getDebuffRemaining } from '../combat/combatDebuffs';
import {
  SKILLS,
  SKILL_ORDER,
  SKILL_SLOT_COUNT,
  getSkillMaxLevel,
  isSkillUnlocked,
} from './skillsData';

const HOLD_DELAY_MS = 400;
const HOLD_INTERVAL_MS = 240;

export function SkillsPanel() {
  const heroLevel = useGameStore((s) => s.party[0].level);
  const skills = useGameStore((s) => s.skills);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());
  const learnSkill = useGameStore((s) => s.learnSkill);
  const upgradeSkillBulk = useGameStore((s) => s.upgradeSkillBulk);
  const equipSkillToSlot = useGameStore((s) => s.equipSkillToSlot);
  const unequipSkillSlot = useGameStore((s) => s.unequipSkillSlot);
  const swapSkillSlots = useGameStore((s) => s.swapSkillSlots);

  const [pickedSkill, setPickedSkill] = useState<SkillId | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

  const unlearnedUnlocked = SKILL_ORDER.filter(
    (id) => isSkillUnlocked(id, heroLevel) && !learnedSkills.includes(id),
  );
  const hasEmptySlot = equippedSkillSlots.some((slot) => slot === null);
  const unequippedLearned = learnedSkills.filter(
    (id) => isSkillUnlocked(id, heroLevel) && !equippedSkillSlots.includes(id),
  );
  const guideLearnTarget = unlearnedUnlocked[0] ?? null;
  const guideEquipTarget =
    guideLearnTarget === null && hasEmptySlot ? (unequippedLearned[0] ?? null) : null;

  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  const stopHold = () => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };

  useEffect(() => stopHold, []);

  const startHoldUpgrade = (id: SkillId, step: number) => {
    stopHold();
    const first = upgradeSkillBulk(id, step);
    if (first <= 0) return;

    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        const applied = useGameStore.getState().upgradeSkillBulk(id, step);
        if (applied <= 0) stopHold();
      }, HOLD_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  };

  const handleDropOnSlot = (slotIdx: number, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverSlot(null);
    const fromSlotRaw = e.dataTransfer.getData('text/rod-slot');
    if (fromSlotRaw !== '') {
      const fromSlot = Number(fromSlotRaw);
      if (!Number.isNaN(fromSlot)) {
        swapSkillSlots(fromSlot, slotIdx);
        return;
      }
    }
    const skillId = e.dataTransfer.getData('text/rod-skill') as SkillId;
    if (skillId && skillId in SKILLS) {
      equipSkillToSlot(skillId, slotIdx);
      setPickedSkill(null);
    }
  };

  const handleSlotClick = (slotIdx: number) => {
    const candidate = pickedSkill ?? (equippedSkillSlots[slotIdx] === null ? guideEquipTarget : null);
    if (candidate) {
      equipSkillToSlot(candidate, slotIdx);
      setPickedSkill(null);
    }
  };

  return (
    <div className="skills-panel-root">
      <div className="tab-scroll-list">
        {guideLearnTarget && (
          <div className="skill-guide-banner" role="status">
            📖 引導 1/2：已達到 Lv.{SKILLS[guideLearnTarget].unlockLevel}！請點擊下方【
            {SKILLS[guideLearnTarget].name}】的「✨ 學習技能」
          </div>
        )}
        {!guideLearnTarget && guideEquipTarget && (
          <div className="skill-guide-banner" role="status">
            🎯 引導 2/2：已學會【{SKILLS[guideEquipTarget].name}】！請拖曳至上方，或直接點擊亮起的「空欄位」即可配置出招
          </div>
        )}

        <div className="skill-loadout-box">
          <div className="skill-loadout-head">
            <strong className="skill-loadout-title">🎯 主動技能配置欄</strong>
            <span className="skill-loadout-hint">
              {pickedSkill
                ? `已選取【${SKILLS[pickedSkill].name}】，請點擊下方欄位放入`
                : '拖曳已學技能卡片至欄位，或先點選技能再點欄位配置'}
            </span>
          </div>

          <div className="skill-loadout-slots">
            {Array.from({ length: SKILL_SLOT_COUNT }, (_, idx) => {
              const slottedId = equippedSkillSlots[idx] ?? null;
              const def = slottedId ? SKILLS[slottedId] : null;
              const rt = slottedId ? skills[slottedId] : null;
              const isGuideSlot = !slottedId && Boolean(guideEquipTarget);
              return (
                <div
                  key={idx}
                  className={`skill-slot-box ${slottedId ? 'filled' : 'empty'} ${dragOverSlot === idx ? 'drag-over' : ''} ${pickedSkill ? 'pick-target' : ''} ${isGuideSlot ? 'guide-slot-pulse' : ''}`}
                  draggable={Boolean(slottedId)}
                  onDragStart={(e) => {
                    if (!slottedId) return;
                    e.dataTransfer.setData('text/rod-slot', String(idx));
                    e.dataTransfer.setData('text/rod-skill', slottedId);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSlot(idx);
                  }}
                  onDragLeave={() => setDragOverSlot((prev) => (prev === idx ? null : prev))}
                  onDrop={(e) => handleDropOnSlot(idx, e)}
                  onClick={() => handleSlotClick(idx)}
                >
                  {def && rt ? (
                    <>
                      <div className="skill-slot-filled-body">
                        <img
                          className="skill-slot-icon"
                          src={def.icon}
                          alt={def.name}
                          draggable={false}
                        />
                        <div className="skill-slot-text-col">
                          <span className="skill-slot-name">{def.name}</span>
                          <span className="skill-slot-lv">Lv.{rt.level}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="skill-slot-remove"
                        title="卸下技能"
                        onClick={(e) => {
                          e.stopPropagation();
                          unequipSkillSlot(idx);
                        }}
                      >
                        ×
                      </button>
                    </>
                  ) : (
                    <span className="skill-slot-empty-label">
                      {isGuideSlot ? '👇 點此放入' : pickedSkill ? '點擊放入' : '空欄位'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="skill-cards-grid">
          {SKILL_ORDER.map((id) => {
            const def = SKILLS[id];
            const rt = skills[id];
            const unlocked = isSkillUnlocked(id, heroLevel);
            const learned = unlocked && learnedSkills.includes(id);
            const learnable = unlocked && !learned;
            const maxSkillLv = getSkillMaxLevel(heroLevel);
            const isLevelCapped = rt.level >= maxSkillLv;
            const equippedIdx = equippedSkillSlots.indexOf(id);
            const canAllocate = learned && !isLevelCapped && availableSkillPoints > 0;
            const multPct = Math.round(
              (def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier) * 100,
            );
            const scaledSummary =
              id === 'war_cry'
                ? `8 秒內攻擊力 +${multPct}%、攻速 +25%`
                : id === 'whirlwind'
                  ? `目前倍率：3 段 × ${multPct}% 攻擊力`
                  : `目前倍率：${multPct}% 攻擊力`;
            const isPicked = pickedSkill === id;
            const isGuideEquipCard = guideEquipTarget === id && !isPicked;

            return (
              <div
                key={id}
                className={`skill-card ${!unlocked ? 'is-locked' : ''} ${learnable ? 'is-learnable' : ''} ${isPicked ? 'is-picked' : ''} ${isGuideEquipCard ? 'is-guide-equip' : ''}`}
                draggable={learned}
                onDragStart={(e) => {
                  if (!learned) return;
                  e.dataTransfer.setData('text/rod-skill', id);
                }}
                onClick={() => {
                  if (!learned) return;
                  setPickedSkill((prev) => (prev === id ? null : id));
                }}
              >
                <div className="skill-card-head">
                  <img
                    className="skill-card-icon"
                    src={def.icon}
                    alt={def.name}
                    draggable={false}
                  />
                  <div className="skill-card-body">
                    <div className="skill-card-title-row">
                      <div className="skill-card-name-group">
                        <strong className="skill-card-name">{def.name}</strong>
                        {learned ? (
                          <span className="skill-card-lv-inline">
                            Lv.{rt.level}/{maxSkillLv}
                          </span>
                        ) : learnable ? (
                          <span className="skill-card-learn-chip">✨ 可學習</span>
                        ) : (
                          <span className="skill-card-lock-chip">🔒 Lv.{def.unlockLevel} 解鎖</span>
                        )}
                      </div>
                      {learned && equippedIdx !== -1 && (
                        <span className="skill-equipped-badge">已配置</span>
                      )}
                    </div>
                    <p className="skill-card-desc">{def.description}</p>
                    <div className="skill-card-scaled">{scaledSummary}</div>
                    <div className="skill-card-meta">
                      主動技能 · 冷卻 {def.cooldown} 秒
                      {learned
                        ? ' · 可拖曳或點擊配置'
                        : learnable
                          ? ' · 點擊下方按鈕免費學習'
                          : ` · 角色 Lv.${def.unlockLevel} 解鎖學習`}
                    </div>
                  </div>
                </div>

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
                      if (learnSkill(id)) {
                        setPickedSkill(id);
                      }
                    }}
                  >
                    ✨ 學習技能
                  </button>
                ) : isLevelCapped ? (
                  <button type="button" className="hud-btn" disabled>
                    已達上限（需角色 Lv.{rt.level * 2}）
                  </button>
                ) : (
                  <div className="skill-upgrade-btn-row">
                    <button
                      type="button"
                      className="hud-btn hud-btn-gold skill-hold-btn"
                      disabled={!canAllocate}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (!canAllocate) return;
                        startHoldUpgrade(id, 1);
                      }}
                      onPointerUp={stopHold}
                      onPointerLeave={stopHold}
                      onPointerCancel={stopHold}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      升級 +1
                    </button>
                    <button
                      type="button"
                      className="hud-btn hud-btn-gold skill-hold-btn"
                      disabled={!canAllocate}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (!canAllocate) return;
                        startHoldUpgrade(id, 5);
                      }}
                      onPointerUp={stopHold}
                      onPointerLeave={stopHold}
                      onPointerCancel={stopHold}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      升級 +5
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="skill-panel-footer">
        <span className={`drawer-sp-badge ${availableSkillPoints > 0 ? 'has-points' : ''}`}>
          剩餘技能點：{availableSkillPoints}
        </span>
      </div>
    </div>
  );
}

export function SkillActionBar() {
  const heroLevel = useGameStore((s) => s.party[0].level);
  const skills = useGameStore((s) => s.skills);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const autoCastSkills = useGameStore((s) => s.autoCastSkills);
  const heroDebuffs = useGameStore((s) => s.heroDebuffs);
  const castSkill = useGameStore((s) => s.castSkill);
  const toggleAutoCast = useGameStore((s) => s.toggleAutoCast);
  const setTab = useGameStore((s) => s.setTab);
  const silenceRemaining = getDebuffRemaining(heroDebuffs, 'silence');
  const isSilenced = silenceRemaining > 0;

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
        const onCd = rt.cooldownRemaining > 0;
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
                : `${def.name} Lv.${rt.level}：${def.description}`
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
              <span className="skill-btn-lv-corner">Lv.{rt.level}</span>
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
