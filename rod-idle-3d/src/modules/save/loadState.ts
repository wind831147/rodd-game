import { DEFAULT_DISMANTLE_RARITIES, normalizeItem } from '../equipment/equipmentData';
import { INITIAL_HERO, computeHeroStats } from '../hero/heroData';
import { keepHpRatio, saneUpgrades, syncHeroBuild } from '../hero/heroBuilds';
import { createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { getHudMainEnemy } from '../combat/combatPack';
import { leaveFight } from '../combat/freshFight';
import { getRetreat, readRetreatMemory, readRetreatNote } from '../combat/retreatRule';
import { readHpBeforeAttempt } from '../combat/stageArrival';
import { getBiomeForStage, getStageTier, getWeatherForStage, getZoneDisplayName } from '../world/worldData';
import { normalizeSkills, withCooldowns, type SkillState } from '../skills/skillSets';
import type { GameState } from '../../shared/types';
import { MIN_OFFLINE_SECONDS, computeOfflineSummary, type SavePayload } from './saveData';

type SavedProgress = Pick<GameState, 'stage' | 'party' | 'equipped'> &
  Pick<SavePayload, 'maxStageReached' | 'hpBeforeAttempt' | 'isFarmingFallback' | 'retreatMemory' | 'retreatNote'> &
  Partial<Record<keyof SkillState, unknown>>;

/**
 * Hero and skills of a save, for loading, importing and restoring. Applies the builds for its stage
 * (creating them for old saves), clamps HP and repairs damaged skill data.
 *
 * A save made on the defeat screen holds 0 HP. Since V7.22 loading it does what waiting there would have done:
 * the hero goes on in the stage the retreat rule names. A save from before has no farm flag; it starts the lost
 * fight again, the same as pressing 「再戰」: full HP, and ready skills on Boss stages.
 */
export function restoreProgress(
  saved: SavedProgress,
): Pick<GameState, 'stage' | 'party' | 'hpBeforeAttempt' | 'isFarmingFallback' | 'retreatMemory' | 'retreatNote'> & { hasFallen: boolean } & SkillState {
  const { stage: savedStage, equipped, maxStageReached = savedStage } = saved;
  const [first = INITIAL_HERO, ...rest] = saved.party ?? [];
  const hasFallen = !(first.hp > 0);
  const position = {
    stage: savedStage,
    maxStageReached,
    isFarmingFallback: saved.isFarmingFallback === true && savedStage < maxStageReached,
    retreatMemory: readRetreatMemory(saved.retreatMemory, maxStageReached),
    retreatNote: readRetreatNote(saved.retreatNote),
  };
  const isRetreating = hasFallen && typeof saved.isFarmingFallback === 'boolean';
  const { stage, isFarmingFallback, retreatMemory, retreatNote } = isRetreating ? getRetreat(position) : position;
  // The HP ratio is measured on the saved levels, so repair them first: a damaged save may lack some
  const before = { ...first, upgrades: saneUpgrades(first.upgrades) };
  const hero = keepHpRatio(before, syncHeroBuild(before, stage), equipped);
  const { maxHp } = computeHeroStats(hero, equipped, false);
  const hp = hasFallen ? maxHp : Math.max(1, Math.min(hero.hp, maxHp));
  const state = normalizeSkills(saved, hero, stage);
  const { skills } = state;
  const isReady = hasFallen && !isRetreating && getStageTier(stage) !== 'normal';
  const left = isRetreating ? leaveFight({ stage: savedStage, combatPhase: 'defeated' }, skills).skills : undefined;
  return {
    ...state,
    skills: isReady ? withCooldowns(skills, () => 0) : (left ?? skills),
    stage,
    isFarmingFallback,
    retreatMemory,
    retreatNote,
    party: [{ ...hero, hp }, ...rest],
    hpBeforeAttempt: hasFallen ? null : readHpBeforeAttempt(saved),
    hasFallen,
  };
}

/** Hydration also runs for a brand-new player, so only the storage knows whether a save exists */
function hasStoredSave(): boolean {
  try {
    return window.localStorage.getItem('rod-idle-3d-save-v2') !== null;
  } catch {
    return false;
  }
}

export function rehydrateGameState(state: GameState | undefined): void {
  if (!state) return;
  state.dismantleRarities = state.dismantleRarities
    ? { ...DEFAULT_DISMANTLE_RARITIES, ...state.dismantleRarities }
    : { ...DEFAULT_DISMANTLE_RARITIES };
  state.autoEquipStronger = state.autoEquipStronger === true;
  state.focusBoss = state.focusBoss === true;

  state.equipped = {
    weapon: normalizeItem(state.equipped.weapon),
    armor: normalizeItem(state.equipped.armor),
    accessory: normalizeItem(state.equipped.accessory),
  };
  state.inventory = state.inventory.map((i) => normalizeItem(i)!);
  const { hasFallen, ...progress } = restoreProgress(state);
  Object.assign(state, progress);
  // The fight starts over, so its first waves do too
  if (hasFallen) state.killsInStage = 0;

  const biome = getBiomeForStage(state.stage);
  state.biome = biome.id;
  state.zoneName = getZoneDisplayName(state.stage);
  state.weather = getWeatherForStage(state.stage);
  const waveCfg = getStageWaveConfig(state.stage);
  state.wavesInStage = waveCfg.wavesInStage;
  state.killsInStage = Math.max(0, Math.min(waveCfg.wavesInStage - 1, Math.floor(state.killsInStage ?? 0)));
  state.heroDebuffs = [];
  state.bossTimer = 0;
  state.defeatReport = null;
  state.autoRetreatAt = null;
  state.bossRecord = null;
  state.combatPhase = 'fighting';
  state.pendingEnemy = null;
  state.pendingEnemies = null;
  state.heroActionLockRemaining = 0;
  state.pendingSkillHits = [];
  state.footstepAcc = 0;
  state.showTitleScreen = true;
  state.hasExistingSave = hasStoredSave();

  const rehydratedWave = createEnemyWaveForStage(state.stage, state.killsInStage);
  state.enemies = rehydratedWave;
  state.enemy = getHudMainEnemy(rehydratedWave) ?? rehydratedWave[0];

  const elapsed = Math.floor((Date.now() - (state.lastSavedAt || Date.now())) / 1000);
  if (elapsed >= MIN_OFFLINE_SECONDS && state.party?.[0]) {
    const summary = computeOfflineSummary(elapsed, {
      stage: state.stage,
      hero: state.party[0],
      equipped: state.equipped,
      equippedSkillSlots: state.skillSets.mob.slots,
      dismantleRarities: state.dismantleRarities,
    });
    if (summary.killsEstimated > 0) {
      // Keep rewards pending until the user clicks Claim; preserve lastSavedAt until claimed
      state.offlineSummary = summary;
      return;
    }
  }
  state.lastSavedAt = Date.now();
}
