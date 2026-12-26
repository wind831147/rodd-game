import type { HeroBuildId, HeroState, SkillId, SkillSets } from '../../shared/types';
import { TRAIT_META } from '../enemies/enemyTraits';
import { getTraitsToCarry } from './skillSets';
import { SKILLS, SKILL_ORDER, isSkillUnlocked } from './skillsData';

/** One wording for the skills page and the Boss card */
export const SWAP_COOLDOWN_NOTE = '⚔️ Boss 戰中：換上或重置的技能，要等完整冷卻才能放';

/** What the player is doing on the skills page */
export interface GuideState {
  buildId: HeroBuildId;
  picked: SkillId | null;
  /** Learned on this visit and not yet in the Boss set, oldest first */
  justLearned: SkillId[];
}

export type GuideAction =
  | { type: 'tab'; buildId: HeroBuildId }
  | { type: 'pick'; id: SkillId | null }
  | { type: 'learned'; id: SkillId }
  | { type: 'placed'; id: SkillId };

export function reduceGuide(state: GuideState, action: GuideAction): GuideState {
  switch (action.type) {
    case 'tab':
      return { ...state, buildId: action.buildId, picked: null };
    case 'pick':
      return { ...state, picked: action.id };
    case 'learned':
      return { ...state, picked: action.id, justLearned: [...state.justLearned, action.id] };
    case 'placed':
      return {
        ...state,
        picked: null,
        justLearned:
          state.buildId === 'boss' ? state.justLearned.filter((id) => id !== action.id) : state.justLearned,
      };
  }
}

interface GuideContext {
  hero: HeroState;
  skillSets: SkillSets;
  learnedSkills: SkillId[];
}

function getMissing({ hero, skillSets, learnedSkills }: GuideContext, buildId: HeroBuildId): SkillId[] {
  return SKILL_ORDER.filter(
    (id) =>
      isSkillUnlocked(id, hero.level) && learnedSkills.includes(id) && !skillSets[buildId].slots.includes(id),
  );
}

function hasEmptySlot({ skillSets }: GuideContext, buildId: HeroBuildId): boolean {
  return skillSets[buildId].slots.includes(null);
}

/** Opens on the set in use, or on the other one when only that one still has a slot to fill */
export function openGuide(context: GuideContext, applied: HeroBuildId): GuideState {
  const canFill = (id: HeroBuildId) => hasEmptySlot(context, id) && getMissing(context, id).length > 0;
  const other = applied === 'mob' ? 'boss' : 'mob';
  const isOther = context.hero.builds.bossEnabled && !canFill(applied) && canFill(other);
  return { buildId: isOther ? other : applied, picked: null, justLearned: [] };
}

export interface SkillGuide {
  /** learn: press the learn button; fill: press an empty slot; replace: press any slot; suggest: go to the Boss set */
  banner: { kind: 'learn' | 'fill' | 'replace' | 'suggest'; id: SkillId } | null;
  /** The skill that pressing slot `idx` places. A banner that asks for a press always names this one */
  getSlotSkill: (idx: number) => SkillId | null;
}

export function getSkillGuide(state: GuideState, context: GuideContext): SkillGuide {
  const { buildId, picked, justLearned } = state;
  const { hero, skillSets, learnedSkills } = context;
  // Slots and cards are hidden until the Boss build is switched on
  if (buildId === 'boss' && !hero.builds.bossEnabled) return { banner: null, getSlotSkill: () => null };

  const unlearned = SKILL_ORDER.find((id) => isSkillUnlocked(id, hero.level) && !learnedSkills.includes(id));
  if (unlearned) return { banner: { kind: 'learn', id: unlearned }, getSlotSkill: () => picked };

  const missing = getMissing(context, buildId);
  const waiting = justLearned.filter((id) => missing.includes(id));
  const isFilling = hasEmptySlot(context, buildId);
  const choices = isFilling ? [...waiting, ...missing] : waiting;
  const target = picked && choices.includes(picked) ? picked : (choices[0] ?? null);
  const kind = isFilling ? 'fill' : buildId === 'boss' ? 'replace' : 'suggest';
  // The player picked something else, so a press would not do what the banner says
  const isOverruled = kind !== 'suggest' && picked !== null && picked !== target;
  return {
    banner: target && !isOverruled ? { kind, id: target } : null,
    getSlotSkill: (idx) => {
      if (picked) return picked;
      if (kind === 'replace') return target;
      return kind === 'fill' && skillSets[buildId].slots[idx] === null ? target : null;
    },
  };
}

/** All three slots are full: what the new skill is good for and where to press */
export function getFullSlotsText(kind: 'replace' | 'suggest', id: SkillId): string {
  const traits = getTraitsToCarry(id).map((trait) => `${TRAIT_META[trait].icon} ${TRAIT_META[trait].name}`);
  const step = kind === 'replace' ? '點一下要換掉的欄位即可放入' : '建議放進 Boss 配點';
  return `三格已滿。【${SKILLS[id].name}】適合對付${traits.join('、')}，${step}`;
}
