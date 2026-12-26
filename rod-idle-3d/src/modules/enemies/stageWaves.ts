import { getStageTier } from '../world/worldData';
import { EARLY_PAIR_FROM_STAGE } from './earlyStages';
import { getBossTrait } from './enemyTraits';

export interface StageWaveConfig {
  wavesInStage: number;
  packSize: number;
  escortCount: number;
}

const ARMOR_BOSS_ALONE_FROM_STAGE = 60;

/**
 * Normal stages:
 *   S1-5   -> 5 waves x 1 enemy (novice 1v1 pacing)
 *   S6-50  -> 3 waves x 2 enemies (duo pack pressure)
 *   S51+   -> 2 waves x 3 enemies (trio pack pressure)
 * Boss stages (every 10 stages):
 *   S10    -> 1v1 solo tutorial Boss
 *   S20-40 -> Boss + 1 escort minion
 *   S50+   -> Boss + 2 escort minions
 *   Rock Armor from S60 on -> alone. With escorts Whirlwind hits three targets and belongs in every
 *   best skill set, for all four traits
 */

export function getStageWaveConfig(stage: number): StageWaveConfig {
  const safeStage = Math.max(1, Math.floor(stage));
  const tier = getStageTier(safeStage);
  if (tier !== 'normal') {
    const isAlone =
      safeStage < 20 || (safeStage >= ARMOR_BOSS_ALONE_FROM_STAGE && getBossTrait(safeStage) === 'armor');
    const escortCount = isAlone ? 0 : safeStage < 50 ? 1 : 2;
    return { wavesInStage: 1, packSize: 1 + escortCount, escortCount };
  }
  if (safeStage < EARLY_PAIR_FROM_STAGE) return { wavesInStage: 5, packSize: 1, escortCount: 0 };
  if (safeStage <= 50) return { wavesInStage: 3, packSize: 2, escortCount: 0 };
  return { wavesInStage: 2, packSize: 3, escortCount: 0 };
}
