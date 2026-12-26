import { useReducer, useState } from 'react';
import type { HeroBuildId, SkillId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { BossBuildIntro } from '../hero/HeroBuildBar';
import { BuildTabs } from '../hero/BuildTabs';
import { BUILD_LABEL, getAppliedBuildId, getBuildStage, isBossFightLive } from '../hero/heroBuilds';
import { SkillCard } from './SkillCard';
import { SkillResetButton } from './SkillResetButton';
import { SWAP_COOLDOWN_NOTE, getFullSlotsText, getSkillGuide, openGuide, reduceGuide } from './skillGuide';
import { getFreeSkillPoints } from './skillSets';
import { SKILLS, SKILL_ORDER, SKILL_SLOT_COUNT, isSkillUnlocked } from './skillsData';

export function SkillsPanel() {
  const hero = useGameStore((s) => s.party[0]);
  const skillSets = useGameStore((s) => s.skillSets);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const appliedBuild = useGameStore((s) => getAppliedBuildId(s.party[0].builds, getBuildStage(s)));
  const isInBossFight = useGameStore(isBossFightLive);
  const equipSkillToSlot = useGameStore((s) => s.equipSkillToSlot);
  const unequipSkillSlot = useGameStore((s) => s.unequipSkillSlot);
  const swapSkillSlots = useGameStore((s) => s.swapSkillSlots);

  const context = { hero, skillSets, learnedSkills };
  const [guideState, dispatch] = useReducer(reduceGuide, null, () => openGuide(context, appliedBuild));
  const { buildId, picked: pickedSkill } = guideState;
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

  const heroLevel = hero.level;
  const { bossEnabled } = hero.builds;
  const { slots, levels } = skillSets[buildId];
  const freePoints = {
    mob: getFreeSkillPoints(skillSets.mob, heroLevel),
    boss: getFreeSkillPoints(skillSets.boss, heroLevel),
  };
  const selectBuild = (id: HeroBuildId) => dispatch({ type: 'tab', buildId: id });

  const { banner, getSlotSkill } = getSkillGuide(guideState, context);
  const isUnlearned = (id: SkillId) => isSkillUnlocked(id, heroLevel) && !learnedSkills.includes(id);
  // The card to learn now comes first, so its button shows without scrolling
  const cardOrder = [...SKILL_ORDER.filter(isUnlearned), ...SKILL_ORDER.filter((id) => !isUnlearned(id))];
  const showIntro = buildId === 'boss' && !bossEnabled;
  const slotSkill = pickedSkill ?? (banner?.kind === 'replace' ? banner.id : null);

  const place = (id: SkillId, slotIdx: number) => {
    equipSkillToSlot(id, slotIdx, buildId);
    dispatch({ type: 'placed', id });
  };

  const handleDropOnSlot = (slotIdx: number, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverSlot(null);
    const fromSlotRaw = e.dataTransfer.getData('text/rod-slot');
    if (fromSlotRaw !== '') {
      const fromSlot = Number(fromSlotRaw);
      if (!Number.isNaN(fromSlot)) {
        swapSkillSlots(fromSlot, slotIdx, buildId);
        return;
      }
    }
    const skillId = e.dataTransfer.getData('text/rod-skill') as SkillId;
    if (skillId && skillId in SKILLS) {
      place(skillId, slotIdx);
    }
  };

  const handleSlotClick = (slotIdx: number) => {
    const id = getSlotSkill(slotIdx);
    if (id) place(id, slotIdx);
  };

  return (
    <div className="skills-panel-root">
      <div className="hero-build-bar">
        <BuildTabs
          label="技能組切換"
          builds={hero.builds}
          free={freePoints}
          selected={buildId}
          applied={appliedBuild}
          onSelect={selectBuild}
        />
        {!showIntro && (
          <div className="hero-build-tools">
            <span className={`hero-build-free ${freePoints[buildId] > 0 ? 'has-free' : ''}`}>
              剩餘技能點 {freePoints[buildId]}
            </span>
            <SkillResetButton key={buildId} buildId={buildId} />
          </div>
        )}
      </div>

      <div className="tab-scroll-list">
        {banner?.kind === 'learn' && (
          <div className="skill-guide-banner" role="status">
            📖 引導 1/2：已達到 Lv.{SKILLS[banner.id].unlockLevel}！請點擊下方【
            {SKILLS[banner.id].name}】的「✨ 學習技能」
          </div>
        )}
        {banner?.kind === 'fill' && (
          <div className="skill-guide-banner" role="status">
            🎯 引導 2/2：已學會【{SKILLS[banner.id].name}】！請拖曳至上方，或直接點擊亮起的「空欄位」即可配置出招
          </div>
        )}

        {showIntro && <BossBuildIntro hero={hero} />}
        {!showIntro && buildId !== appliedBuild && (
          <div className="hero-build-preview-note skill-set-note">
            👁️ 正在編輯{BUILD_LABEL[buildId]}的技能，目前戰鬥使用另一套
          </div>
        )}
        {!showIntro && isInBossFight && buildId === appliedBuild && (
          <div className="hero-build-preview-note skill-set-note">
            {SWAP_COOLDOWN_NOTE}
          </div>
        )}
        {(banner?.kind === 'replace' || banner?.kind === 'suggest') && (
          <div className="skill-guide-banner skill-full-hint" role="status">
            <span>{getFullSlotsText(banner.kind, banner.id)}</span>
            {banner.kind === 'suggest' && (
              <button type="button" className="hud-btn" onClick={() => selectBuild('boss')}>
                👑 去放
              </button>
            )}
          </div>
        )}

        <div className="skill-loadout-box" hidden={showIntro}>
          <div className="skill-loadout-head">
            <strong className="skill-loadout-title">🎯 {bossEnabled ? `${BUILD_LABEL[buildId]}的` : '主動'}技能配置欄</strong>
            <span className="skill-loadout-hint">
              {slotSkill
                ? `已選取【${SKILLS[slotSkill].name}】，請點擊下方欄位放入`
                : '拖曳已學技能卡片至欄位，或先點選技能再點欄位配置'}
            </span>
          </div>

          <div className="skill-loadout-slots">
            {Array.from({ length: SKILL_SLOT_COUNT }, (_, idx) => {
              const slottedId = slots[idx] ?? null;
              const def = slottedId ? SKILLS[slottedId] : null;
              const isGuideSlot = !slottedId && banner?.kind === 'fill';
              return (
                <div
                  key={idx}
                  className={`skill-slot-box ${slottedId ? 'filled' : 'empty'} ${dragOverSlot === idx ? 'drag-over' : ''} ${slotSkill ? 'pick-target' : ''} ${isGuideSlot ? 'guide-slot-pulse' : ''}`}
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
                  {def ? (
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
                          <span className="skill-slot-lv">Lv.{levels[def.id]}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="skill-slot-remove"
                        title="卸下技能"
                        aria-label={`卸下${def.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          unequipSkillSlot(idx, buildId);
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

        <div className="skill-cards-grid" hidden={showIntro}>
          {cardOrder.map((id) => (
            <SkillCard
              key={id}
              id={id}
              buildId={buildId}
              isPicked={pickedSkill === id}
              isGuided={banner?.id === id && (banner.kind === 'fill' || banner.kind === 'replace')}
              onPick={(picked) => dispatch({ type: 'pick', id: picked })}
              onLearned={(learned) => dispatch({ type: 'learned', id: learned })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
