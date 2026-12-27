import type {
  CombatPhase,
  EquipSlot,
  EquipmentItem,
  HeroBuild,
  HeroBuildId,
  HeroBuilds,
  HeroState,
  HeroUpgrades,
} from '../../shared/types';
import { getStageTier } from '../world/worldData';
import {
  computeBulkUpgrade,
  computeHeroStats,
  countEffectiveLevels,
  getSecondaryUpgradeCost,
  getUpgradeCost,
  getUpgradeMaxLevel,
} from './heroData';

export type MainUpgradeKey = 'atkLevel' | 'hpLevel' | 'defLevel';
export const MAIN_UPGRADE_KEYS: MainUpgradeKey[] = ['atkLevel', 'hpLevel', 'defLevel'];
export const RESET_FEE_RATE = 0.02;
export const BUILD_LABEL: Record<HeroBuildId, string> = { mob: '小怪配點', boss: 'Boss 配點' };

/** A fresh build already holds one level in each main attribute */
const BASE_BUILD_TOTAL = MAIN_UPGRADE_KEYS.length;
/** Only guards corrupted imports; real play stays far below */
const MAX_SANE_LEVEL = 999;

export function isMainUpgradeKey(key: keyof HeroUpgrades): key is MainUpgradeKey {
  return key === 'atkLevel' || key === 'hpLevel' || key === 'defLevel';
}

/** Placed + free points. Both builds always share the same total, and the price depends on it */
export function getBuildTotal(build: HeroBuild): number {
  return build.atkLevel + build.hpLevel + build.defLevel + build.free;
}

/** Shared price of the next ATK / HP / DEF level for a build that holds `total` points */
export function getMainUpgradeCost(total: number): number {
  return getUpgradeCost(Math.floor(total / BASE_BUILD_TOTAL));
}

export function saneUpgrades(raw: Partial<HeroUpgrades> | null | undefined): HeroUpgrades {
  return {
    atkLevel: saneLevel(raw?.atkLevel, 1),
    hpLevel: saneLevel(raw?.hpLevel, 1),
    defLevel: saneLevel(raw?.defLevel, 1),
    critLevel: saneLevel(raw?.critLevel, 1),
    aspdLevel: saneLevel(raw?.aspdLevel, 1),
  };
}

/** Every bought point must fit somewhere, so a build never holds more than 3 x hero level */
export function getBuildTotalCap(heroLevel: number): number {
  return getUpgradeMaxLevel('atkLevel', heroLevel) * BASE_BUILD_TOTAL;
}

function saneLevel(value: unknown, min: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.max(min, Math.min(MAX_SANE_LEVEL, n));
}

function saneBuild(raw: Partial<HeroBuild> | null | undefined): HeroBuild {
  return {
    atkLevel: saneLevel(raw?.atkLevel, 1),
    hpLevel: saneLevel(raw?.hpLevel, 1),
    defLevel: saneLevel(raw?.defLevel, 1),
    free: saneLevel(raw?.free, 0),
  };
}

function fillToTotal(build: HeroBuild, total: number): HeroBuild {
  return { ...build, free: build.free + Math.max(0, total - getBuildTotal(build)) };
}

/**
 * Old saves have no builds: the mob build takes the existing levels and the Boss build copies it, disabled.
 * Damaged or unequal builds are topped up with free points to the highest known total, so nothing is lost.
 */
function normalizeHeroBuilds(hero: HeroState): HeroBuilds {
  const applied = saneBuild(hero.upgrades);
  const raw = hero.builds as Partial<HeroBuilds> | undefined;
  const mobRaw = raw?.mob ? saneBuild(raw.mob) : { ...applied, free: 0 };
  const bossEnabled = raw?.bossEnabled === true;
  const bossSplit = bossEnabled || raw?.bossSplit === true;
  const bossRaw = bossSplit && raw?.boss ? saneBuild(raw.boss) : mobRaw;
  const total = Math.max(
    getBuildTotal(mobRaw),
    getBuildTotal(bossRaw),
    getBuildTotal({ ...applied, free: 0 }),
  );
  const mob = fillToTotal(mobRaw, total);
  return {
    mob,
    boss: bossSplit ? fillToTotal(bossRaw, total) : { ...mob },
    bossEnabled,
    bossSplit,
    freeResetUsed: raw?.freeResetUsed === true,
  };
}

export function getAppliedBuildId(builds: HeroBuilds, stage: number): HeroBuildId {
  return builds.bossEnabled && getStageTier(stage) !== 'normal' ? 'boss' : 'mob';
}

/**
 * The one place that turns builds + stage into the applied `hero.upgrades`.
 * Call it before computing maxHp whenever the stage changes or a save is loaded.
 */
export function syncHeroBuild(hero: HeroState, stage: number): HeroState {
  const builds = normalizeHeroBuilds(hero);
  const { atkLevel, hpLevel, defLevel } = builds[getAppliedBuildId(builds, stage)];
  return {
    ...hero,
    builds,
    upgrades: {
      ...saneUpgrades(hero.upgrades),
      atkLevel,
      hpLevel,
      defLevel,
    },
  };
}

export interface StagePosition {
  stage: number;
  pendingStage: number | null;
  combatPhase: CombatPhase;
}

/** While walking the destination counts: its build is applied and HP refilled on departure */
export function getBuildStage(s: StagePosition): number {
  const isTravelling = s.combatPhase === 'walking' || s.combatPhase === 'biome_transition';
  return isTravelling ? (s.pendingStage ?? s.stage) : s.stage;
}

export function isBossFightLive(s: StagePosition): boolean {
  return (
    (s.combatPhase === 'fighting' || s.combatPhase === 'respawning') &&
    getStageTier(s.stage) !== 'normal'
  );
}

/** Scales current HP so the HP bar keeps its percentage; a fallen hero stays at 0 */
export function keepHpRatio(
  prev: HeroState,
  next: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
): HeroState {
  if (prev.hp <= 0) return { ...next, hp: 0 };
  const prevMax = computeHeroStats(prev, equipped, false).maxHp;
  const nextMax = computeHeroStats(next, equipped, false).maxHp;
  if (prevMax === nextMax) return next;
  return { ...next, hp: Math.min(nextMax, (prev.hp / Math.max(1, prevMax)) * nextMax) };
}

export function withBuild(
  builds: HeroBuilds,
  buildId: HeroBuildId,
  change: (build: HeroBuild) => HeroBuild,
): HeroBuilds {
  // Until the Boss build is split off, both slots stay identical
  if (!builds.bossSplit) {
    const next = change(builds.mob);
    return { ...builds, mob: next, boss: { ...next } };
  }
  return { ...builds, [buildId]: change(builds[buildId]) };
}

/** Points of `key` that can still go into this build before the hero-level cap */
function getAttributeRoom(build: HeroBuild, key: MainUpgradeKey, heroLevel: number): number {
  return Math.max(0, getUpgradeMaxLevel(key, heroLevel) - build[key]);
}

export function getBuyRoom(build: HeroBuild, key: MainUpgradeKey, heroLevel: number): number {
  const totalRoom = Math.max(0, getBuildTotalCap(heroLevel) - getBuildTotal(build));
  return Math.min(totalRoom, getAttributeRoom(build, key, heroLevel));
}

export function getPlaceRoom(build: HeroBuild, key: MainUpgradeKey, heroLevel: number): number {
  return Math.min(build.free, getAttributeRoom(build, key, heroLevel));
}

/** Buys levels into one build; a split-off other build receives the same number of free points */
export function buyMainLevels(
  hero: HeroState,
  buildId: HeroBuildId,
  key: MainUpgradeKey,
  maxSteps: number,
  gold: number,
): { builds: HeroBuilds; count: number; totalCost: number } {
  const { builds } = hero;
  const build = builds[buildId];
  const steps = Math.min(maxSteps, getBuyRoom(build, key, hero.level));
  if (steps < 1) return { builds, count: 0, totalCost: 0 };
  const { count, totalCost } = computeBulkUpgrade(getBuildTotal(build), gold, steps, getMainUpgradeCost);
  if (count < 1) return { builds, count: 0, totalCost: 0 };

  let next = withBuild(builds, buildId, (b) => ({ ...b, [key]: b[key] + count }));
  if (builds.bossSplit) {
    const otherId: HeroBuildId = buildId === 'mob' ? 'boss' : 'mob';
    next = withBuild(next, otherId, (b) => ({ ...b, free: b.free + count }));
  }
  return { builds: next, count, totalCost };
}

export function placeFreePoints(
  hero: HeroState,
  buildId: HeroBuildId,
  key: MainUpgradeKey,
  maxSteps: number,
): { builds: HeroBuilds; count: number } {
  const count = Math.min(Math.floor(maxSteps), getPlaceRoom(hero.builds[buildId], key, hero.level));
  if (!(count >= 1)) return { builds: hero.builds, count: 0 };
  return {
    builds: withBuild(hero.builds, buildId, (b) => ({
      ...b,
      [key]: b[key] + count,
      free: b.free - count,
    })),
    count,
  };
}

/** Every price step paid so far on all five attributes, at today's prices */
export function getTotalUpgradeSpend(hero: HeroState): number {
  let spent = 0;
  const total = getBuildTotal(hero.builds.mob);
  for (let i = BASE_BUILD_TOTAL; i < total; i += 1) spent += getMainUpgradeCost(i);
  for (let lv = 1; lv < hero.upgrades.critLevel; lv += 1) spent += getSecondaryUpgradeCost('critLevel', lv);
  for (let lv = 1; lv < hero.upgrades.aspdLevel; lv += 1) spent += getSecondaryUpgradeCost('aspdLevel', lv);
  return spent;
}

export function getResetFee(hero: HeroState): number {
  return hero.builds.freeResetUsed ? Math.round(getTotalUpgradeSpend(hero) * RESET_FEE_RATE) : 0;
}

export type ResetBlock = 'boss_fight' | 'nothing_placed' | 'over_cap' | 'gold';

export function getResetBlock(
  hero: HeroState,
  buildId: HeroBuildId,
  gold: number,
  position: StagePosition,
): ResetBlock | null {
  const build = hero.builds[buildId];
  if (isBossFightLive(position)) return 'boss_fight';
  if (getBuildTotal(build) - build.free <= BASE_BUILD_TOTAL) return 'nothing_placed';
  // Saves from before the 1:1 level cap may hold more points than could be placed again
  if (getBuildTotal(build) > getBuildTotalCap(hero.level)) return 'over_cap';
  if (gold < getResetFee(hero)) return 'gold';
  return null;
}

export function resetBuildPoints(hero: HeroState, buildId: HeroBuildId): HeroBuilds {
  return {
    ...withBuild(hero.builds, buildId, (b) => ({
      atkLevel: 1,
      hpLevel: 1,
      defLevel: 1,
      free: getBuildTotal(b) - BASE_BUILD_TOTAL,
    })),
    freeResetUsed: true,
  };
}

export type BossToggleBlock = 'boss_fight' | 'unplaced_points';

export function getBossToggleBlock(
  builds: HeroBuilds,
  position: StagePosition,
): BossToggleBlock | null {
  if (isBossFightLive(position)) return 'boss_fight';
  // Splitting off a copy full of free points would re-allocate the Boss build without paying for it
  if (!builds.bossSplit && builds.mob.free > 0) return 'unplaced_points';
  return null;
}

/** Points waiting in a build that is actually used */
export function getUnplacedPoints(builds: HeroBuilds): number {
  return builds.mob.free + (builds.bossEnabled ? builds.boss.free : 0);
}

/** Cheapest upgrade that would change something now, or Infinity when there is none */
export function getCheapestUpgradeCost(
  hero: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
): number {
  const total = getBuildTotal(hero.builds.mob);
  const getSharedCost = (key: 'critLevel' | 'aspdLevel') => {
    const level = hero.upgrades[key];
    const canBuy =
      level < getUpgradeMaxLevel(key, hero.level) && countEffectiveLevels(hero, equipped, key, 1) > 0;
    return canBuy ? getSecondaryUpgradeCost(key, level) : Infinity;
  };
  return Math.min(
    total < getBuildTotalCap(hero.level) ? getMainUpgradeCost(total) : Infinity,
    getSharedCost('critLevel'),
    getSharedCost('aspdLevel'),
  );
}
