import type { BiomeDef, BiomeId, EnemyModelId, EnemyTier, WeatherType } from '../../shared/types';

export const BIOMES: Record<BiomeId, BiomeDef> = {
  forest: {
    id: 'forest',
    name: '翠綠森林',
    startStage: 1,
    endStage: 50,
    normalEnemies: ['forest_slime', 'forest_goblin', 'forest_wolf'],
    majorBoss: 'boss_moss_golem',
    megaBoss: 'mega_world_treant',
  },
  desert: {
    id: 'desert',
    name: '灼熱沙漠',
    startStage: 51,
    endStage: 100,
    normalEnemies: ['desert_scorpion', 'desert_mummy', 'desert_beetle'],
    majorBoss: 'boss_sand_pharaoh',
    megaBoss: 'mega_sun_sphinx',
  },
  icefield: {
    id: 'icefield',
    name: '永凍冰原',
    startStage: 101,
    endStage: 150,
    normalEnemies: ['ice_wisp', 'ice_yeti', 'ice_knight'],
    majorBoss: 'boss_frost_giant',
    megaBoss: 'mega_frost_dragon',
  },
};

const BIOME_ORDER: BiomeId[] = ['forest', 'desert', 'icefield'];

export function getBiomeForStage(stage: number): BiomeDef {
  const safeStage = Math.max(1, Math.floor(stage));
  const blockIndex = Math.floor((safeStage - 1) / 50) % BIOME_ORDER.length;
  return BIOMES[BIOME_ORDER[blockIndex]];
}

/** V7.21: the forest has a second major Boss on its 20th and 40th stage, so S10-S40 alternate */
export function getMajorBossId(stage: number): EnemyModelId {
  const biome = getBiomeForStage(stage);
  const isSecondForestBoss = biome.id === 'forest' && (Math.floor(stage) % 50) % 20 === 0;
  return isSecondForestBoss ? 'boss_horn_bison' : biome.majorBoss;
}

export function getStageTier(stage: number): EnemyTier {
  const safeStage = Math.max(1, Math.floor(stage));
  if (safeStage % 50 === 0) return 'mega_boss';
  if (safeStage % 10 === 0) return 'major_boss';
  return 'normal';
}

export const WEATHER_META: Record<WeatherType, { label: string; icon: string }> = {
  sunny: { label: '晴朗烈陽', icon: '☀️' },
  rain: { label: '狂風雷雨', icon: '⛈️' },
  blizzard: { label: '漫天暴雪', icon: '❄️' },
  volcano: { label: '火山爆發', icon: '🌋' },
};

export function getWeatherForStage(stage: number): WeatherType {
  const safeStage = Math.max(1, Math.floor(stage));
  const tier = getStageTier(safeStage);
  const biome = getBiomeForStage(safeStage).id;

  if (tier === 'mega_boss') {
    return biome === 'icefield' ? 'blizzard' : 'volcano';
  }
  if (tier === 'major_boss') {
    if (biome === 'forest') return 'rain';
    if (biome === 'desert') return 'volcano';
    return 'blizzard';
  }

  // Creative dynamic weather rotation every 3 stages
  const phase = Math.floor((safeStage - 1) / 3) % 4;
  if (biome === 'forest') {
    return phase === 0 || phase === 2 ? 'sunny' : phase === 1 ? 'rain' : 'volcano';
  }
  if (biome === 'desert') {
    return phase === 0 || phase === 2 ? 'sunny' : phase === 1 ? 'volcano' : 'rain';
  }
  return phase === 0 || phase === 2 ? 'blizzard' : phase === 1 ? 'rain' : 'sunny';
}
