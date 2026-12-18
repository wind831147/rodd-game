import { useEffect, useRef, useState } from 'react';
import type { SkillId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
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
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());
  const upgradeSkillBulk = useGameStore((s) => s.upgradeSkillBulk);
  const equipSkillToSlot = useGameStore((s) => s.equipSkillToSlot);
  const unequipSkillSlot = useGameStore((s) => s.unequipSkillSlot);
  const swapSkillSlots = useGameStore((s) => s.swapSkillSlots);

  const [pickedSkill, setPickedSkill] = useState<SkillId | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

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
    if (pickedSkill) {
      equipSkillToSlot(pickedSkill, slotIdx);
      setPickedSkill(null);
    }
  };

  return (
    <div className="skills-panel-root">
      <div className="tab-scroll-list">
        <div className="skill-loadout-box">
          <div className="skill-loadout-head">
            <strong className="skill-loadout-title">🎯 主動技能配置欄</strong>
            <span className="skill-loadout-hint">
              {pickedSkill
                ? `已選取【${SKILLS[pickedSkill].name}】，請點擊下方欄位放入`
                : '拖曳技能卡片至欄位，或先點選技能再點欄位配置'}
            </span>
          </div>

          <div className="skill-loadout-slots">
            {Array.from({ length: SKILL_SLOT_COUNT }, (_, idx) => {
              const slottedId = equippedSkillSlots[idx] ?? null;
              const def = slottedId ? SKILLS[slottedId] : null;
              const rt = slottedId ? skills[slottedId] : null;
              return (
                <div
                  key={idx}
                  className={`skill-slot-box ${slottedId ? 'filled' : 'empty'} ${dragOverSlot === idx ? 'drag-over' : ''} ${pickedSkill ? 'pick-target' : ''}`}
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
                      <div className="skill-slot-name-row">
                        <span className="skill-slot-name">{def.name}</span>
                        <span className="skill-slot-lv">Lv.{rt.level}</span>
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
                      {pickedSkill ? '點擊放入' : '空欄位'}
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
            const maxSkillLv = getSkillMaxLevel(heroLevel);
            const isLevelCapped = rt.level >= maxSkillLv;
            const equippedIdx = equippedSkillSlots.indexOf(id);
            const canAllocate = unlocked && !isLevelCapped && availableSkillPoints > 0;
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

            return (
              <div
                key={id}
                className={`skill-card ${!unlocked ? 'is-locked' : ''} ${isPicked ? 'is-picked' : ''}`}
                draggable={unlocked}
                onDragStart={(e) => {
                  if (!unlocked) return;
                  e.dataTransfer.setData('text/rod-skill', id);
                }}
                onClick={() => {
                  if (!unlocked) return;
                  setPickedSkill((prev) => (prev === id ? null : id));
                }}
              >
                <div>
                  <div className="skill-card-title-row">
                    <div className="skill-card-name-group">
                      <strong className="skill-card-name">{def.name}</strong>
                      {unlocked ? (
                        <span className="skill-card-lv-inline">
                          Lv.{rt.level}/{maxSkillLv}
                        </span>
                      ) : (
                        <span className="skill-card-lock-chip">🔒 Lv.{def.unlockLevel} 解鎖</span>
                      )}
                    </div>
                    {unlocked && equippedIdx !== -1 && (
                      <span className="skill-equipped-badge">已配置</span>
                    )}
                  </div>
                  <p className="skill-card-desc">{def.description}</p>
                  <div className="skill-card-scaled">{scaledSummary}</div>
                  <div className="skill-card-meta">
                    主動技能 · 冷卻 {def.cooldown} 秒
                    {unlocked ? ' · 可拖曳或點擊配置' : ` · 角色 Lv.${def.unlockLevel} 自動習得`}
                  </div>
                </div>

                {!unlocked ? (
                  <button type="button" className="hud-btn" disabled>
                    Lv.{def.unlockLevel} 解鎖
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
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const autoCastSkills = useGameStore((s) => s.autoCastSkills);
  const castSkill = useGameStore((s) => s.castSkill);
  const toggleAutoCast = useGameStore((s) => s.toggleAutoCast);

  return (
    <div className="skill-bar">
      {Array.from({ length: SKILL_SLOT_COUNT }, (_, idx) => {
        const id = equippedSkillSlots[idx] ?? null;
        if (!id || !isSkillUnlocked(id, heroLevel)) {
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
            className={`skill-btn ${onCd ? 'on-cd' : ''}`}
            disabled={onCd}
            onClick={() => castSkill(id, true)}
            title={def.description}
          >
            <span className="skill-btn-bg" aria-hidden="true" />
            {onCd && (
              <span
                className="skill-cd-sweep"
                style={{ height: `${cdPct}%` }}
                aria-hidden="true"
              />
            )}
            <span className="skill-btn-name">{def.name}</span>
            {onCd ? (
              <span className="skill-btn-cd">{rt.cooldownRemaining.toFixed(1)}s</span>
            ) : (
              <span className="skill-btn-lv">Lv.{rt.level}</span>
            )}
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
