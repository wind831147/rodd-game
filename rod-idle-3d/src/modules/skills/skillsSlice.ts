import type {
  GameSlice,
  GameState,
  HeroBuildId,
  SkillId,
  SkillRuntime,
  SkillSet,
  SkillSets,
  SkillVariantChoice,
} from '../../shared/types';
import { pushLog } from '../../shared/format';
import { BUILD_LABEL, getAppliedBuildId, getBuildStage, syncHeroBuild } from '../hero/heroBuilds';
import { playSfx } from '../audio';
import { getCastResult } from './skillCast';
import { isMasteryUnlocked } from './skillMasteries';
import {
  changeSkillSets,
  createFreshSkillSet,
  getFreeSkillPoints,
  getSkillPointTotal,
  getSpentSkillPoints,
  withSkillSet,
} from './skillSets';
import {
  SKILLS,
  SKILL_SLOT_COUNT,
  createFreshSkills,
  getSkillCapForId,
  isSkillUnlocked,
  mapSkills,
} from './skillsData';

export interface SkillsSlice {
  skills: Record<SkillId, SkillRuntime>;
  learnedSkills: SkillId[];
  equippedSkillSlots: (SkillId | null)[];
  skillSets: SkillSets;
  autoCastSkills: boolean;
  warCryRemaining: number;
  bulwarkRemaining: number;
  getAvailableSkillPoints: (buildId?: HeroBuildId) => number;
  getTotalSpentSkillPoints: (buildId?: HeroBuildId) => number;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  learnSkill: (skillId: SkillId) => boolean;
  equipSkillToSlot: (skillId: SkillId, slotIdx: number, buildId?: HeroBuildId) => void;
  unequipSkillSlot: (slotIdx: number, buildId?: HeroBuildId) => void;
  swapSkillSlots: (fromIdx: number, toIdx: number, buildId?: HeroBuildId) => void;
  upgradeSkill: (skillId: SkillId, buildId?: HeroBuildId) => void;
  upgradeSkillBulk: (skillId: SkillId, maxSteps: number, buildId?: HeroBuildId) => number;
  setSkillVariant: (skillId: SkillId, variant: SkillVariantChoice, buildId?: HeroBuildId) => void;
  resetSkills: (buildId?: HeroBuildId) => void;
  toggleAutoCast: () => void;
}

function isSlotIndex(idx: number): boolean {
  return Number.isInteger(idx) && idx >= 0 && idx < SKILL_SLOT_COUNT;
}

function getAppliedId(s: GameState): HeroBuildId {
  return getAppliedBuildId(syncHeroBuild(s.party[0], getBuildStage(s)).builds, getBuildStage(s));
}

/** The set of a build, or null while that build is switched off */
function getEditableSet(s: GameState, buildId = getAppliedId(s)): SkillSet | null {
  if (buildId === 'boss' && !s.party[0].builds.bossEnabled) return null;
  return s.skillSets[buildId];
}

/** Every edit goes through here: one set changes and the applied copy follows */
function editSet(
  s: GameState,
  change: (set: SkillSet) => SkillSet,
  buildId = getAppliedId(s),
): Partial<GameState> {
  const { builds } = s.party[0];
  const skillSets = withSkillSet(s.skillSets, builds, buildId, change);
  return {
    ...changeSkillSets(s, skillSets, builds),
    lastSavedAt: Date.now(),
  };
}

export const createSkillsSlice: GameSlice<SkillsSlice> = (set, get) => ({
  skills: createFreshSkills(),
  learnedSkills: [],
  equippedSkillSlots: createFreshSkillSet().slots,
  skillSets: { mob: createFreshSkillSet(), boss: createFreshSkillSet() },
  autoCastSkills: true,
  warCryRemaining: 0,
  bulwarkRemaining: 0,

  getTotalSpentSkillPoints: (buildId) => {
    const s = get();
    return getSpentSkillPoints(s.skillSets[buildId ?? getAppliedId(s)].levels);
  },

  getAvailableSkillPoints: (buildId) => {
    const s = get();
    return getFreeSkillPoints(s.skillSets[buildId ?? getAppliedId(s)], s.party[0].level);
  },

  toggleAutoCast: () => {
    playSfx('button', get().muted, get().biome);
    set((s) => ({ autoCastSkills: !s.autoCastSkills }));
  },

  learnSkill: (skillId) => {
    const s = get();
    if (!isSkillUnlocked(skillId, s.party[0].level)) return false;
    if (s.learnedSkills.includes(skillId)) return false;

    playSfx('level_up', s.muted, s.biome);
    set({
      learnedSkills: [...s.learnedSkills, skillId],
      logs: pushLog(
        s.logs,
        'skill',
        `📖 已學會新技能【${SKILLS[skillId].name}】！請拖曳或點擊放入上方「主動技能配置欄」即可在戰鬥中施放。`,
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },

  equipSkillToSlot: (skillId, slotIdx, buildId) => {
    const s = get();
    const current = getEditableSet(s, buildId);
    if (!current || !isSlotIndex(slotIdx) || !s.learnedSkills.includes(skillId)) return;
    if (!isSkillUnlocked(skillId, s.party[0].level)) return;

    const next = [...current.slots];
    const existingIdx = next.indexOf(skillId);
    if (existingIdx === slotIdx) return;
    if (existingIdx !== -1) next[existingIdx] = next[slotIdx];
    next[slotIdx] = skillId;
    playSfx('button', s.muted, s.biome);
    set(editSet(s, (prev) => ({ ...prev, slots: next }), buildId));
  },

  unequipSkillSlot: (slotIdx, buildId) => {
    const s = get();
    const current = getEditableSet(s, buildId);
    if (!current || !isSlotIndex(slotIdx) || current.slots[slotIdx] === null) return;
    playSfx('button', s.muted, s.biome);
    const slots = current.slots.map((id, i) => (i === slotIdx ? null : id));
    set(editSet(s, (prev) => ({ ...prev, slots }), buildId));
  },

  swapSkillSlots: (fromIdx, toIdx, buildId) => {
    const s = get();
    const current = getEditableSet(s, buildId);
    if (!current || !isSlotIndex(fromIdx) || !isSlotIndex(toIdx) || fromIdx === toIdx) return;
    const slots = [...current.slots];
    [slots[fromIdx], slots[toIdx]] = [slots[toIdx], slots[fromIdx]];
    playSfx('button', s.muted, s.biome);
    set(editSet(s, (prev) => ({ ...prev, slots }), buildId));
  },

  castSkill: (skillId, manual = true) => {
    const result = getCastResult(get(), skillId, manual);
    if (result) set(result);
  },

  upgradeSkill: (skillId, buildId) => {
    get().upgradeSkillBulk(skillId, 1, buildId);
  },

  upgradeSkillBulk: (skillId, maxSteps, buildId) => {
    const s = get();
    const heroLevel = s.party[0].level;
    const current = getEditableSet(s, buildId);
    if (!current || !isSkillUnlocked(skillId, heroLevel) || !(maxSteps >= 1)) return 0;
    const steps = Math.min(
      Math.floor(maxSteps),
      getFreeSkillPoints(current, heroLevel),
      getSkillCapForId(skillId, heroLevel) - current.levels[skillId],
    );
    if (steps <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    set({
      ...editSet(
        s,
        (prev) => ({ ...prev, levels: { ...prev.levels, [skillId]: prev.levels[skillId] + steps } }),
        buildId,
      ),
      learnedSkills: s.learnedSkills.includes(skillId)
        ? s.learnedSkills
        : [...s.learnedSkills, skillId],
    });
    return steps;
  },

  setSkillVariant: (skillId, variant, buildId) => {
    const s = get();
    const heroLevel = s.party[0].level;
    if (!isMasteryUnlocked(heroLevel) || (variant !== 'a' && variant !== 'b')) return;
    const current = getEditableSet(s, buildId);
    if (!current || current.variants?.[skillId] === variant) return;

    playSfx('button', s.muted, s.biome);
    set(
      editSet(
        s,
        (prev) => ({
          ...prev,
          variants: { ...prev.variants, [skillId]: variant },
        }),
        buildId,
      ),
    );
  },

  resetSkills: (buildId) => {
    const s = get();
    const current = getEditableSet(s, buildId);
    if (!current || getSpentSkillPoints(current.levels) <= 0) return;

    playSfx('button', s.muted, s.biome);
    const label = s.party[0].builds.bossEnabled ? `【${BUILD_LABEL[buildId ?? getAppliedId(s)]}】的` : '';
    set({
      ...editSet(s, (prev) => ({ ...prev, levels: mapSkills(() => 1) }), buildId),
      logs: pushLog(
        s.logs,
        'skill',
        `🔄 已免費重置${label}技能！返還全部技能點（目前可用：${getSkillPointTotal(s.party[0].level)} 點）。`,
      ),
    });
  },
});
