import type {
  EnemyTraitId,
  GameState,
  HeroBuild,
  HeroBuildId,
  HeroBuilds,
  HeroState,
} from '../../shared/types';
import { getStageTier } from '../world/worldData';
import { getBossTrait, getUpcomingBossStage } from '../enemies/enemyTraits';
import {
  MAIN_UPGRADE_KEYS,
  getAppliedBuildId,
  getBuildStage,
  getBuildTotal,
  getPlaceRoom,
  withBuild,
  type MainUpgradeKey,
} from './heroBuilds';
import { getUpgradeMaxLevel } from './heroData';

const MAIN_ATTRIBUTE_LABEL: Record<MainUpgradeKey, string> = {
  atkLevel: '攻擊',
  hpLevel: '生命',
  defLevel: '防禦',
};

/** The two attributes that beat each trait; Flurry & Thorns mitigate with DEF, so DEF replaces HP there */
const TRAIT_WANTED_KEYS: Record<EnemyTraitId, [MainUpgradeKey, MainUpgradeKey]> = {
  armor: ['atkLevel', 'hpLevel'],
  flurry: ['atkLevel', 'defLevel'],
  crush: ['atkLevel', 'hpLevel'],
  regen: ['atkLevel', 'hpLevel'],
  thorns: ['atkLevel', 'defLevel'],
  berserk: ['atkLevel', 'hpLevel'],
};

/**
 * Wanted : unwanted attribute. The Bosses were calibrated at 1.4, but 2 wins clearly more first
 * tries from stage 20 to 130; 3 only adds a little before stage 30 and leaves no defence there
 */
const WANTED_WEIGHT = 2;
/** A re-allocation has to move at least this many points to be worth its fee */
const MIN_MOVED_POINTS = 3;
const MIN_MOVED_SHARE = 0.08;

export function getTraitBuildLabel(trait: EnemyTraitId): string {
  return TRAIT_WANTED_KEYS[trait].map((key) => MAIN_ATTRIBUTE_LABEL[key]).join('＋');
}

/** Spreads only FREE points towards 2 / 2 / 1. Placed points never move, so this costs nothing */
function spreadFreePoints(build: HeroBuild, trait: EnemyTraitId, heroLevel: number): HeroBuild {
  const wanted = TRAIT_WANTED_KEYS[trait];
  const next = { ...build };
  while (next.free > 0) {
    let bestKey: MainUpgradeKey | null = null;
    let bestFill = Infinity;
    for (const key of MAIN_UPGRADE_KEYS) {
      const fill = next[key] / (wanted.includes(key) ? WANTED_WEIGHT : 1);
      if (fill < bestFill && getPlaceRoom(next, key, heroLevel) > 0) {
        bestKey = key;
        bestFill = fill;
      }
    }
    if (!bestKey) break;
    next[bestKey] += 1;
    next.free -= 1;
  }
  return next;
}

export function placeFreePointsByTrait(
  hero: HeroState,
  buildId: HeroBuildId,
  trait: EnemyTraitId,
): { builds: HeroBuilds; count: number } {
  const build = hero.builds[buildId];
  const next = spreadFreePoints(build, trait, hero.level);
  const count = build.free - next.free;
  return count > 0
    ? { builds: withBuild(hero.builds, buildId, () => next), count }
    : { builds: hero.builds, count: 0 };
}

/** True only when a re-allocation would really help: at the level cap there may be nothing left to shift */
export function isBuildMismatched(build: HeroBuild, trait: EnemyTraitId, heroLevel: number): boolean {
  const total = getBuildTotal(build);
  const kept = spreadFreePoints(build, trait, heroLevel);
  const emptied = { atkLevel: 1, hpLevel: 1, defLevel: 1, free: total - MAIN_UPGRADE_KEYS.length };
  const ideal = spreadFreePoints(emptied, trait, heroLevel);
  const moved = TRAIT_WANTED_KEYS[trait].reduce(
    (sum, key) => sum + Math.max(0, ideal[key] - kept[key]),
    0,
  );
  return moved >= Math.max(MIN_MOVED_POINTS, Math.ceil(total * MIN_MOVED_SHARE));
}

export function describeBuild(build: HeroBuild): string {
  const free = build.free > 0 ? `，剩 ${build.free} 點自由點` : '';
  return `攻 ${build.atkLevel}、命 ${build.hpLevel}、防 ${build.defLevel}${free}`;
}

/** What the trait helper will do (or did) with the free points, in words */
export function describeTraitPlacement(
  before: HeroBuild,
  trait: EnemyTraitId,
  heroLevel: number,
): { points: string; capNote: string | null } {
  const after = spreadFreePoints(before, trait, heroLevel);
  const gained = (key: MainUpgradeKey) => after[key] - before[key];
  const isCapped = (key: MainUpgradeKey) => after[key] >= getUpgradeMaxLevel(key, heroLevel);
  const join = (keys: MainUpgradeKey[]) => keys.map((key) => MAIN_ATTRIBUTE_LABEL[key]).join('、');

  const capped = TRAIT_WANTED_KEYS[trait].filter(isCapped);
  const rest = MAIN_UPGRADE_KEYS.filter((key) => !capped.includes(key) && gained(key) > 0);
  return {
    points: MAIN_UPGRADE_KEYS.map((key) => `${MAIN_ATTRIBUTE_LABEL[key]} +${gained(key)}`).join('、'),
    capNote:
      capped.length > 0 && rest.length > 0
        ? `${join(capped)}已達 Lv.${getUpgradeMaxLevel(capped[0], heroLevel)} 上限，其餘放${join(rest)}`
        : null,
  };
}

/**
 * The Boss the hero is preparing for: the one that just won, otherwise the next one. While farming
 * that is the one ahead of the farthest stage. The card, its fee and the defeat advice all use this.
 */
export function getNextBossStage(
  s: Pick<
    GameState,
    'stage' | 'pendingStage' | 'combatPhase' | 'isFarmingFallback' | 'maxStageReached'
  >,
): number {
  if (s.combatPhase === 'defeated' && getStageTier(s.stage) !== 'normal') return s.stage;
  return getUpcomingBossStage(s.isFarmingFallback ? s.maxStageReached : getBuildStage(s));
}

/** Trait of the next Boss, or null when it has none or fights another build than this one */
export function getNextBossTraitFor(
  s: Pick<
    GameState,
    'party' | 'stage' | 'pendingStage' | 'combatPhase' | 'isFarmingFallback' | 'maxStageReached'
  >,
  buildId: HeroBuildId,
): EnemyTraitId | null {
  const bossStage = getNextBossStage(s);
  return getAppliedBuildId(s.party[0].builds, bossStage) === buildId ? getBossTrait(bossStage) : null;
}
