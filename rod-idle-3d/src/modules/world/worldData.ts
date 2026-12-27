import type { BiomeDef, BiomeId, EnemyModelId, EnemyTier, WeatherType } from '../../shared/types';

export const STAGES_PER_BIOME = 50;

export const BIOME_ORDER: BiomeId[] = ['forest', 'desert', 'icefield', 'volcano', 'ruins', 'sanctum'];

export const CAMPAIGN_MAX_STAGE = BIOME_ORDER.length * STAGES_PER_BIOME;

export const BIOMES: Record<BiomeId, BiomeDef> = {
  forest: {
    id: 'forest',
    name: '翠綠森林',
    startStage: 1,
    endStage: 50,
    normalEnemies: ['forest_slime', 'forest_goblin', 'forest_wolf'],
    majorBoss: 'boss_moss_golem',
    secondaryMajorBoss: 'boss_horn_bison',
    megaBoss: 'mega_world_treant',
  },
  desert: {
    id: 'desert',
    name: '灼熱沙漠',
    startStage: 51,
    endStage: 100,
    normalEnemies: ['desert_scorpion', 'desert_mummy', 'desert_beetle'],
    majorBoss: 'boss_sand_pharaoh',
    secondaryMajorBoss: 'boss_anubis_warden',
    megaBoss: 'mega_sun_sphinx',
  },
  icefield: {
    id: 'icefield',
    name: '永凍冰原',
    startStage: 101,
    endStage: 150,
    normalEnemies: ['ice_wisp', 'ice_yeti', 'ice_knight'],
    majorBoss: 'boss_frost_giant',
    secondaryMajorBoss: 'boss_fenrir_wolf',
    megaBoss: 'mega_frost_dragon',
  },
  volcano: {
    id: 'volcano',
    name: '熔岩黑曜火山',
    startStage: 151,
    endStage: 200,
    normalEnemies: ['volcano_slime', 'volcano_goblin', 'volcano_hound'],
    majorBoss: 'boss_obsidian_colossus',
    secondaryMajorBoss: 'boss_inferno_bull',
    megaBoss: 'mega_balrog_overlord',
  },
  ruins: {
    id: 'ruins',
    name: '幽光星隕古遺跡',
    startStage: 201,
    endStage: 250,
    normalEnemies: ['ruins_wraith', 'ruins_sentinel', 'ruins_stalker'],
    majorBoss: 'boss_rune_warden',
    secondaryMajorBoss: 'boss_void_scorpion',
    megaBoss: 'mega_astral_arbiter',
  },
  sanctum: {
    id: 'sanctum',
    name: '雲巔星穹聖殿',
    startStage: 251,
    endStage: 300,
    normalEnemies: ['sanctum_seraph', 'sanctum_paladin', 'sanctum_pegasus'],
    majorBoss: 'boss_sky_templar',
    secondaryMajorBoss: 'boss_celestial_titan',
    megaBoss: 'mega_genesis_dragon',
  },
};

export function getBiomeForStage(stage: number): BiomeDef {
  const safeStage = Math.max(1, Math.floor(stage));
  const blockIndex = Math.floor((safeStage - 1) / STAGES_PER_BIOME) % BIOME_ORDER.length;
  return BIOMES[BIOME_ORDER[blockIndex]];
}

const CYCLE_ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function getEndlessCycle(stage: number): number {
  return Math.floor((Math.max(1, Math.floor(stage)) - 1) / CAMPAIGN_MAX_STAGE) + 1;
}

/** Main campaign shows biome name; beyond CAMPAIGN_MAX_STAGE appends 輪迴 cycle badge */
export function getZoneDisplayName(stage: number): string {
  const biome = getBiomeForStage(stage);
  const cycle = getEndlessCycle(stage);
  if (cycle <= 1) return biome.name;
  const tag = CYCLE_ROMAN[cycle - 1] ?? String(cycle);
  return `${biome.name}・輪迴${tag}`;
}

/** Every biome alternates its majorBoss (+10/+30) and secondaryMajorBoss (+20/+40) */
export function getMajorBossId(stage: number): EnemyModelId {
  const biome = getBiomeForStage(stage);
  const offsetInBiome = ((Math.max(1, Math.floor(stage)) - 1) % STAGES_PER_BIOME) + 1;
  if (biome.secondaryMajorBoss && (offsetInBiome === 20 || offsetInBiome === 40)) {
    return biome.secondaryMajorBoss;
  }
  return biome.majorBoss;
}

export function getStageTier(stage: number): EnemyTier {
  const safeStage = Math.max(1, Math.floor(stage));
  if (safeStage % STAGES_PER_BIOME === 0) return 'mega_boss';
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
    if (biome === 'icefield') return 'blizzard';
    if (biome === 'desert' || biome === 'volcano') return 'volcano';
    if (biome === 'sanctum') return 'sunny';
    return 'rain';
  }
  if (tier === 'major_boss') {
    if (biome === 'forest' || biome === 'ruins') return 'rain';
    if (biome === 'desert' || biome === 'volcano') return 'volcano';
    if (biome === 'sanctum') return 'sunny';
    return 'blizzard';
  }

  // Biome-consistent dynamic weather rotation every 3 stages
  const phase = Math.floor((safeStage - 1) / 3) % 4;
  if (biome === 'forest') {
    return phase === 0 || phase === 2 ? 'sunny' : 'rain';
  }
  if (biome === 'desert') {
    return phase === 0 || phase === 2 ? 'sunny' : phase === 1 ? 'volcano' : 'rain';
  }
  if (biome === 'volcano') {
    return phase === 0 || phase === 2 ? 'volcano' : 'sunny';
  }
  if (biome === 'ruins') {
    return phase === 0 || phase === 2 ? 'rain' : 'sunny';
  }
  if (biome === 'sanctum') {
    return phase === 0 || phase === 2 ? 'sunny' : phase === 1 ? 'blizzard' : 'rain';
  }
  return phase === 0 || phase === 2 ? 'blizzard' : phase === 1 ? 'rain' : 'sunny';
}
