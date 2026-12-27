import type { BiomeId, EnemyModelId } from '../../shared/types';
import { STAGES_PER_BIOME, getBiomeForStage } from '../world/worldData';

const STAGES_PER_GROUP = 5;

/**
 * Every biome holds 10 five-stage groups: the first two (offsets 1-10) stay null to use the
 * biome's base 3 monsters, and offsets 11-50 rotate through 8 distinct trios covering all 6 mobs.
 */
export const BIOME_ROSTERS: Record<BiomeId, (EnemyModelId[] | null)[]> = {
  forest: [
    null,
    null,
    ['forest_wasp', 'forest_goblin', 'forest_wolf'],
    ['forest_slime', 'forest_wasp', 'forest_goblin'],
    ['forest_boar', 'forest_wolf', 'forest_slime'],
    ['forest_wasp', 'forest_boar', 'forest_goblin'],
    ['forest_mushroom', 'forest_goblin', 'forest_wasp'],
    ['forest_slime', 'forest_mushroom', 'forest_boar'],
    ['forest_wolf', 'forest_mushroom', 'forest_boar'],
    ['forest_wasp', 'forest_mushroom', 'forest_boar'],
  ],
  desert: [
    null,
    null,
    ['desert_vulture', 'desert_mummy', 'desert_beetle'],
    ['desert_scorpion', 'desert_vulture', 'desert_mummy'],
    ['desert_scorpion', 'desert_priest', 'desert_beetle'],
    ['desert_vulture', 'desert_priest', 'desert_mummy'],
    ['desert_worm', 'desert_mummy', 'desert_vulture'],
    ['desert_scorpion', 'desert_worm', 'desert_priest'],
    ['desert_beetle', 'desert_worm', 'desert_priest'],
    ['desert_vulture', 'desert_worm', 'desert_priest'],
  ],
  icefield: [
    null,
    null,
    ['ice_owl', 'ice_knight', 'ice_yeti'],
    ['ice_wisp', 'ice_owl', 'ice_knight'],
    ['ice_shaman', 'ice_yeti', 'ice_wisp'],
    ['ice_owl', 'ice_shaman', 'ice_knight'],
    ['ice_mammoth', 'ice_knight', 'ice_owl'],
    ['ice_wisp', 'ice_mammoth', 'ice_shaman'],
    ['ice_yeti', 'ice_mammoth', 'ice_shaman'],
    ['ice_shaman', 'ice_owl', 'ice_mammoth'],
  ],
};

/** Which normal monsters a stage draws from, Boss escorts included */
export function getNormalRoster(stage: number, biomeRoster: EnemyModelId[]): EnemyModelId[] {
  const safeStage = Math.max(1, Math.floor(stage));
  const biome = getBiomeForStage(safeStage);
  const groupIdx = Math.floor(((safeStage - 1) % STAGES_PER_BIOME) / STAGES_PER_GROUP);
  return BIOME_ROSTERS[biome.id]?.[groupIdx] ?? biomeRoster;
}
