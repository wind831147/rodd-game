import type { EnemyModelId } from '../../shared/types';

const STAGES_PER_GROUP = 5;
/** The three biomes repeat after this many stages */
const BIOME_CYCLE = 150;
const FOREST_STAGES = 50;

/** V7.21: every five stages another trio, so S11-49 keeps showing something new. S1-10 stay as they were */
const FOREST_ROSTERS: (EnemyModelId[] | null)[] = [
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
];

/** Which normal monsters a stage draws from, Boss escorts included */
export function getNormalRoster(stage: number, biomeRoster: EnemyModelId[]): EnemyModelId[] {
  const position = (Math.max(1, Math.floor(stage)) - 1) % BIOME_CYCLE;
  if (position >= FOREST_STAGES) return biomeRoster;
  return FOREST_ROSTERS[Math.floor(position / STAGES_PER_GROUP)] ?? biomeRoster;
}
