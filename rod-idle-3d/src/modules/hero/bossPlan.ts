import type {
  EnemyTraitId,
  HeroBuildId,
  HeroBuilds,
  HeroState,
  RebuildPreview,
  SkillSets,
} from '../../shared/types';
import {
  MAIN_UPGRADE_KEYS,
  getAppliedBuildId,
  getBossToggleBlock,
  getPlaceRoom,
  getResetBlock,
  getResetFee,
  resetBuildPoints,
  type BossToggleBlock,
  type ResetBlock,
  type StagePosition,
} from './heroBuilds';
import { createTraitSkillSet, isSkillSetFit } from '../skills/skillSets';
import { isBuildMismatched, placeFreePointsByTrait } from './traitBuild';

export type RebuildBlock = ResetBlock | BossToggleBlock;

export interface RebuildPlan {
  preview: RebuildPreview;
  builds: HeroBuilds;
  block: RebuildBlock | null;
  /** Why the points stay where they are when the skills are offered alone */
  postponed?: { block: ResetBlock; fee: number };
}

/**
 * Enable, take back, spread and choose skills as one step. null when this build already suits the
 * trait. Skills cost nothing, so when the points cannot be moved now the skills are offered alone.
 */
export function planRebuild(
  hero: HeroState,
  skillSets: SkillSets,
  buildId: HeroBuildId,
  trait: EnemyTraitId,
  gold: number,
  position: StagePosition,
): RebuildPlan | null {
  const isEnabling = buildId === 'boss' && !hero.builds.bossEnabled;
  const opened = isEnabling
    ? { ...hero, builds: { ...hero.builds, bossEnabled: true, bossSplit: true } }
    : hero;
  const isResetting = isBuildMismatched(opened.builds[buildId], trait, hero.level);
  const skills = isSkillSetFit(skillSets[buildId], trait, hero.level)
    ? null
    : createTraitSkillSet(trait, hero.level, skillSets[buildId].variants);
  if (!isEnabling && !isResetting && !skills) return null;
  const resetBlock = isResetting ? getResetBlock(opened, buildId, gold, position) : null;
  if (skills && !isEnabling && resetBlock) {
    const build = hero.builds[buildId];
    return {
      preview: { before: build, after: build, fee: 0, isEnabling, isResetting: false, skills },
      builds: hero.builds,
      block: null,
      postponed: { block: resetBlock, fee: getResetFee(hero) },
    };
  }

  const emptied = isResetting
    ? { ...opened, builds: resetBuildPoints(opened, buildId) }
    : opened;
  const { builds } = placeFreePointsByTrait(emptied, buildId, trait);
  const toggleBlock = isEnabling ? getBossToggleBlock(hero.builds, position) : null;
  return {
    preview: {
      before: hero.builds[isEnabling ? 'mob' : buildId],
      after: builds[buildId],
      fee: isResetting ? getResetFee(hero) : 0,
      isEnabling,
      isResetting,
      skills,
    },
    builds,
    block: toggleBlock ?? resetBlock,
  };
}

export type BossPlan =
  | { kind: 'place'; buildId: HeroBuildId }
  | { kind: 'rebuild'; buildId: HeroBuildId; plan: RebuildPlan }
  | { kind: 'fit'; buildId: HeroBuildId };

/** The one next step for a Boss with this trait: spread free points, rebuild, or nothing */
export function getBossPlan(
  hero: HeroState,
  skillSets: SkillSets,
  bossStage: number,
  trait: EnemyTraitId,
  gold: number,
  position: StagePosition,
): BossPlan {
  const buildId = getAppliedBuildId(hero.builds, bossStage);
  const build = hero.builds[buildId];
  if (MAIN_UPGRADE_KEYS.some((key) => getPlaceRoom(build, key, hero.level) > 0)) {
    return { kind: 'place', buildId };
  }
  const plan = planRebuild(hero, skillSets, 'boss', trait, gold, position);
  return plan ? { kind: 'rebuild', buildId: 'boss', plan } : { kind: 'fit', buildId };
}
