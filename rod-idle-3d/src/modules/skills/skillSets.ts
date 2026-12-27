import type {
  EnemyTraitId,
  GameState,
  HeroBuildId,
  HeroBuilds,
  HeroState,
  SkillId,
  SkillLevels,
  SkillRuntime,
  SkillSet,
  SkillSets,
  SkillVariantChoice,
  SkillVariants,
} from '../../shared/types';
import { getAppliedBuildId, getBuildStage, isBossFightLive } from '../hero/heroBuilds';
import { createDefaultVariants, getActiveVariant } from './skillMasteries';
import {
  SKILLS,
  SKILL_ORDER,
  SKILL_SLOT_COUNT,
  getSkillCapForId,
  getUnlockedSkills,
  isSkillUnlocked,
  mapSkills,
} from './skillsData';

/** What the store keeps about skills; the applied copy and the saved sets always change together */
export type SkillState = Pick<
  GameState,
  'skills' | 'learnedSkills' | 'equippedSkillSlots' | 'skillSets'
>;

export function createFreshSkillSet(): SkillSet {
  return {
    slots: Array.from({ length: SKILL_SLOT_COUNT }, () => null),
    levels: mapSkills(() => 1),
    variants: createDefaultVariants(),
  };
}

export function getAppliedSkillVariant(
  s: Pick<GameState, 'party' | 'skillSets' | 'stage' | 'pendingStage' | 'combatPhase'>,
  skillId: SkillId,
): SkillVariantChoice {
  const hero = s.party[0];
  const buildId = getAppliedBuildId(hero.builds, getBuildStage(s));
  return getActiveVariant(s.skillSets[buildId]?.variants, skillId, hero.level);
}

export function getSkillPointTotal(heroLevel: number): number {
  return Math.max(0, Math.floor(heroLevel) - 1);
}

export function getSpentSkillPoints(levels: SkillLevels): number {
  return SKILL_ORDER.reduce((sum, id) => sum + Math.max(0, levels[id] - 1), 0);
}

/** Each set has the full number of points, so preparing for a Boss never costs the other set any */
export function getFreeSkillPoints(set: SkillSet, heroLevel: number): number {
  return Math.max(0, getSkillPointTotal(heroLevel) - getSpentSkillPoints(set.levels));
}

/** Until the Boss build is split off, both sets stay identical (same rule as `withBuild`) */
export function withSkillSet(
  sets: SkillSets,
  builds: HeroBuilds,
  buildId: HeroBuildId,
  change: (set: SkillSet) => SkillSet,
): SkillSets {
  if (!builds.bossSplit) {
    const next = change(sets.mob);
    return { mob: next, boss: next };
  }
  return { ...sets, [buildId]: change(sets[buildId]) };
}

/**
 * The one place that turns skill sets + stage into the applied slots and levels. Call it wherever
 * `syncHeroBuild` is called. Cooldowns belong to the skill, so a switch never makes one ready.
 */
export function syncSkillSet(
  skills: Record<SkillId, SkillRuntime>,
  skillSets: SkillSets,
  builds: HeroBuilds,
  stage: number,
): Pick<SkillState, 'skills' | 'equippedSkillSlots' | 'skillSets'> {
  const { slots, levels } = skillSets[getAppliedBuildId(builds, stage)];
  return {
    skills: mapSkills((id) => ({ ...skills[id], level: levels[id] })),
    equippedSkillSlots: slots,
    skillSets,
  };
}

export function withCooldowns(
  skills: GameState['skills'],
  cooldownOf: (id: SkillId) => number,
): GameState['skills'] {
  return mapSkills((id) => ({ ...skills[id], cooldownRemaining: cooldownOf(id) }));
}

/**
 * Every change the player makes. Free at any time, but during a live Boss fight a skill that comes into
 * a slot, or is reset in its slot, starts with its full cooldown. Otherwise three slots would be worth
 * five: a bot that always carried the ready skills won 72% of S90 fights that the best fixed set wins 9% of.
 */
export function changeSkillSets(
  s: GameState,
  skillSets: SkillSets,
  builds: HeroBuilds,
): Pick<SkillState, 'skills' | 'equippedSkillSlots' | 'skillSets'> {
  const next = syncSkillSet(s.skills, skillSets, builds, getBuildStage(s));
  if (!isBossFightLive(s)) return next;
  const isFresh = (id: SkillId) =>
    next.equippedSkillSlots.includes(id) &&
    (!s.equippedSkillSlots.includes(id) || next.skills[id].level < s.skills[id].level);
  return {
    ...next,
    skills: withCooldowns(next.skills, (id) =>
      isFresh(id)
        ? Math.max(s.skills[id].cooldownRemaining, SKILLS[id].cooldown)
        : s.skills[id].cooldownRemaining,
    ),
  };
}

/** Points spread evenly over the given skills, up to the per-skill level cap */
export function spreadSkillPoints(ids: SkillId[], heroLevel: number): SkillLevels {
  const levels = mapSkills(() => 1);
  let free = getSkillPointTotal(heroLevel);
  while (free > 0) {
    const open = ids.filter((id) => levels[id] < getSkillCapForId(id, heroLevel));
    if (open.length === 0) break;
    for (const id of open.slice(0, free)) levels[id] += 1;
    free -= Math.min(free, open.length);
  }
  return levels;
}

/** Recommended three skills per Boss trait (V7.24: Crush uses War Cry over Whirlwind for focused DPS) */
const TRAIT_SKILLS: Record<EnemyTraitId, SkillId[]> = {
  armor: ['war_cry', 'iron_bulwark', 'sunder_thrust'],
  flurry: ['heavy_cleave', 'whirlwind', 'war_cry'],
  crush: ['heavy_cleave', 'war_cry', 'iron_bulwark'],
  regen: ['whirlwind', 'iron_bulwark', 'sunder_thrust'],
  thorns: ['iron_bulwark', 'execution_cleave', 'sunder_thrust'],
  berserk: ['pommel_tremor', 'iron_bulwark', 'war_cry'],
};
/** Without these the fight against the trait is clearly harder; the third skill is a matter of taste */
const TRAIT_KEY_SKILL: Record<EnemyTraitId, SkillId | null> = {
  armor: 'sunder_thrust',
  flurry: null,
  crush: 'iron_bulwark',
  regen: 'sunder_thrust',
  thorns: 'iron_bulwark',
  berserk: 'iron_bulwark',
};
const FALLBACK_SKILLS: SkillId[] = ['heavy_cleave', 'whirlwind', 'war_cry'];
/** Points in skills that are not carried, before a fitting choice of slots counts as unfinished */
const MIN_IDLE_POINTS = 3;
const MIN_IDLE_SHARE = 0.08;

/** Skills the hero cannot use yet are replaced by the three classic ones */
export function recommendSkills(trait: EnemyTraitId, heroLevel: number): SkillId[] {
  return [...TRAIT_SKILLS[trait], ...FALLBACK_SKILLS]
    .filter((id, i, all) => all.indexOf(id) === i && isSkillUnlocked(id, heroLevel))
    .slice(0, SKILL_SLOT_COUNT);
}

export function getTraitsForSkill(id: SkillId): EnemyTraitId[] {
  return (Object.keys(TRAIT_KEY_SKILL) as EnemyTraitId[]).filter((t) => TRAIT_KEY_SKILL[t] === id);
}

/** The traits a skill decides; for a skill that decides none, those it is recommended against */
export function getTraitsToCarry(id: SkillId): EnemyTraitId[] {
  const decides = getTraitsForSkill(id);
  if (decides.length > 0) return decides;
  return (Object.keys(TRAIT_SKILLS) as EnemyTraitId[]).filter((t) => TRAIT_SKILLS[t].includes(id));
}

export function createTraitSkillSet(
  trait: EnemyTraitId,
  heroLevel: number,
  variants: SkillVariants = createDefaultVariants(),
): SkillSet {
  const ids = recommendSkills(trait, heroLevel);
  return {
    slots: Array.from({ length: SKILL_SLOT_COUNT }, (_, i) => ids[i] ?? null),
    levels: spreadSkillPoints(ids, heroLevel),
    variants: { ...variants },
  };
}

/** Same skills in any order, and the points are really in them */
export function isSkillSetFit(set: SkillSet, trait: EnemyTraitId, heroLevel: number): boolean {
  const wanted = recommendSkills(trait, heroLevel);
  const carried = set.slots.filter((id) => id !== null);
  if (carried.length !== wanted.length || !wanted.every((id) => carried.includes(id))) return false;
  const idle = SKILL_ORDER.filter((id) => !wanted.includes(id)).reduce(
    (sum, id) => sum + set.levels[id] - 1,
    0,
  );
  const room = wanted.reduce((sum, id) => sum + getSkillCapForId(id, heroLevel) - set.levels[id], 0);
  return Math.min(idle, room) < Math.max(MIN_IDLE_POINTS, Math.ceil(getSkillPointTotal(heroLevel) * MIN_IDLE_SHARE));
}

/** What waits on the skills page, over every set in use */
export function getSkillTodo(sets: SkillSets, learned: SkillId[], hero: HeroState) {
  const unlocked = getUnlockedSkills(hero.level);
  const known = unlocked.filter((id) => learned.includes(id));
  let unequipped = 0;
  let points = 0;
  for (const set of hero.builds.bossEnabled ? [sets.mob, sets.boss] : [sets.mob]) {
    const missing = known.filter((id) => !set.slots.includes(id)).length;
    const empty = set.slots.filter((id) => id === null).length;
    unequipped = Math.max(unequipped, Math.min(missing, empty));
    if (known.some((id) => set.levels[id] < getSkillCapForId(id, hero.level))) {
      points = Math.max(points, getFreeSkillPoints(set, hero.level));
    }
  }
  return { unlearned: unlocked.length - known.length, unequipped, points };
}

/** The skill that decides the fight against this trait can be used but is not carried */
export function isKeySkillMissing(set: SkillSet, trait: EnemyTraitId, heroLevel: number): boolean {
  const key = TRAIT_KEY_SKILL[trait];
  return key !== null && isSkillUnlocked(key, heroLevel) && !set.slots.includes(key);
}

export function describeSkills(ids: (SkillId | null)[]): string {
  return ids.flatMap((id) => (id ? [SKILLS[id].name] : [])).join('・');
}

function asSkillId(value: unknown): SkillId | null {
  return SKILL_ORDER.find((id) => id === value) ?? null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function saneNumber(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : min;
  return Math.max(min, Math.min(max, n));
}

/** Damaged levels are clamped; more points than the hero ever earned are all given back */
function saneLevels(levelOf: (id: SkillId) => unknown, heroLevel: number): SkillLevels {
  const levels = mapSkills((id) =>
    isSkillUnlocked(id, heroLevel) ? Math.floor(saneNumber(levelOf(id), 1, getSkillCapForId(id, heroLevel))) : 1,
  );
  return getSpentSkillPoints(levels) > getSkillPointTotal(heroLevel) ? mapSkills(() => 1) : levels;
}

/** Keeps the place of every usable skill; unknown, locked and repeated ones leave an empty slot */
function saneSlots(raw: unknown[], heroLevel: number): (SkillId | null)[] {
  const ids = Array.from({ length: SKILL_SLOT_COUNT }, (_, i) => asSkillId(raw[i]));
  return ids.map((id, i) =>
    id !== null && isSkillUnlocked(id, heroLevel) && ids.indexOf(id) === i ? id : null,
  );
}

function saneVariants(raw: unknown): SkillVariants {
  const rec = asRecord(raw);
  return mapSkills((id) => (rec[id] === 'b' ? 'b' : 'a'));
}

/**
 * Loading, importing and restoring all go through here. Saves from before V7.19 have no `skillSets`:
 * the old slots and levels become the mob set and the Boss set starts as a copy of it.
 */
export function normalizeSkills(
  raw: { skills?: unknown; learnedSkills?: unknown; equippedSkillSlots?: unknown; skillSets?: unknown },
  hero: HeroState,
  stage: number,
): SkillState {
  const { level: heroLevel, builds } = hero;
  const rawSkills = asRecord(raw.skills);
  const rawLearned = Array.isArray(raw.learnedSkills) ? raw.learnedSkills.map(asSkillId) : null;
  const unlocked = getUnlockedSkills(heroLevel);
  const sets = asRecord(raw.skillSets);

  const applied: SkillSet = {
    // The oldest saves know neither slots nor learning: they start with what is unlocked
    slots: saneSlots(Array.isArray(raw.equippedSkillSlots) ? raw.equippedSkillSlots : unlocked, heroLevel),
    levels: saneLevels((id) => asRecord(rawSkills[id]).level, heroLevel),
    variants: createDefaultVariants(),
  };
  const read = (value: unknown, fallback: SkillSet): SkillSet => {
    const { slots, levels, variants } = asRecord(value);
    return {
      slots: Array.isArray(slots) ? saneSlots(slots, heroLevel) : fallback.slots,
      levels:
        levels !== null && typeof levels === 'object'
          ? saneLevels((id) => asRecord(levels)[id], heroLevel)
          : fallback.levels,
      variants: variants !== null && typeof variants === 'object' ? saneVariants(variants) : fallback.variants,
    };
  };
  const mob = read(sets.mob, applied);
  const boss = builds.bossSplit ? read(sets.boss, mob) : mob;

  // A skill in use counts as learned, so a damaged list never takes one away
  const isUsed = (id: SkillId) =>
    [mob, boss].some((set) => set.slots.includes(id) || set.levels[id] > 1);
  const cooldowns = mapSkills((id) => ({
    id,
    level: 1,
    cooldownRemaining: saneNumber(asRecord(rawSkills[id]).cooldownRemaining, 0, SKILLS[id].cooldown),
  }));
  return {
    learnedSkills: unlocked.filter((id) => !rawLearned || rawLearned.includes(id) || isUsed(id)),
    ...syncSkillSet(cooldowns, { mob, boss }, builds, stage),
  };
}
