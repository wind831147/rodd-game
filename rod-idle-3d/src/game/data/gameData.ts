import type {
  ActiveEnemy,
  BiomeDef,
  BiomeId,
  CraftRecipe,
  EnemyModelId,
  EnemySkillDef,
  EnemyTemplate,
  EnemyTier,
  EquipSlot,
  EquipmentItem,
  HeroState,
  HeroStats,
  OfflineSummary,
  Rarity,
  SkillDef,
  SkillId,
  WeatherType,
} from '../types';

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

export function getEquipmentIcon(biome: BiomeId, slot: EquipSlot): string {
  return `./icons/${biome}_${slot}.jpg`;
}

export const ENEMY_SKILLS: Record<EnemyModelId, EnemySkillDef> = {
  forest_slime: { name: '酸液飛濺', multiplier: 1.55, vfxType: 'enemy_acid', color: '#4ade80' },
  forest_goblin: { name: '狂暴重棒', multiplier: 1.6, vfxType: 'enemy_dark_slash', color: '#a3e635' },
  forest_wolf: { name: '蒼月撕咬', multiplier: 1.65, vfxType: 'enemy_dark_slash', color: '#94a3b8' },
  boss_moss_golem: { name: '大地震擊', multiplier: 1.9, vfxType: 'enemy_slam', color: '#22c55e' },
  mega_world_treant: { name: '太古根脈崩裂', multiplier: 2.1, vfxType: 'enemy_slam', color: '#10b981' },
  desert_scorpion: { name: '劇毒尾刺', multiplier: 1.65, vfxType: 'enemy_acid', color: '#ef4444' },
  desert_mummy: { name: '冥砂咒縛', multiplier: 1.6, vfxType: 'enemy_dark_slash', color: '#38bdf8' },
  desert_beetle: { name: '黃金衝角', multiplier: 1.65, vfxType: 'enemy_slam', color: '#f59e0b' },
  boss_sand_pharaoh: { name: '法老烈日射線', multiplier: 1.95, vfxType: 'enemy_solar', color: '#fbbf24' },
  mega_sun_sphinx: { name: '天陽審判・熔岩爆', multiplier: 2.2, vfxType: 'enemy_solar', color: '#f97316' },
  ice_wisp: { name: '極寒冰錐', multiplier: 1.6, vfxType: 'enemy_frost', color: '#67e8f9' },
  ice_yeti: { name: '雪崩重擊', multiplier: 1.7, vfxType: 'enemy_slam', color: '#bae6fd' },
  ice_knight: { name: '霜刃十字斬', multiplier: 1.7, vfxType: 'enemy_dark_slash', color: '#38bdf8' },
  boss_frost_giant: { name: '冰川碎地擊', multiplier: 2.0, vfxType: 'enemy_frost', color: '#0ea5e9' },
  mega_frost_dragon: { name: '永凍龍息・極光吐息', multiplier: 2.25, vfxType: 'enemy_frost', color: '#22d3ee' },
};

export const ENEMY_TEMPLATES: Record<EnemyModelId, EnemyTemplate> = {
  // Forest (1 - 50)
  forest_slime: {
    id: 'forest_slime',
    name: '森林史萊姆',
    biome: 'forest',
    tier: 'normal',
    baseHp: 52,
    baseAtk: 7,
    attackInterval: 2.1,
    goldWeight: 1.0,
    expWeight: 1.0,
  },
  forest_goblin: {
    id: 'forest_goblin',
    name: '林間哥布林',
    biome: 'forest',
    tier: 'normal',
    baseHp: 56,
    baseAtk: 8,
    attackInterval: 1.9,
    goldWeight: 1.1,
    expWeight: 1.05,
  },
  forest_wolf: {
    id: 'forest_wolf',
    name: '蒼狼',
    biome: 'forest',
    tier: 'normal',
    baseHp: 58,
    baseAtk: 9,
    attackInterval: 1.75,
    goldWeight: 1.15,
    expWeight: 1.1,
  },
  boss_moss_golem: {
    id: 'boss_moss_golem',
    name: '古樹青苔魔像',
    biome: 'forest',
    tier: 'major_boss',
    baseHp: 62,
    baseAtk: 10,
    attackInterval: 2.3,
    goldWeight: 1.2,
    expWeight: 1.2,
  },
  mega_world_treant: {
    id: 'mega_world_treant',
    name: '世界樹守衛・太古樹王',
    biome: 'forest',
    tier: 'mega_boss',
    baseHp: 53,
    baseAtk: 11,
    attackInterval: 2.4,
    goldWeight: 1.4,
    expWeight: 1.4,
  },

  // Desert (51 - 100)
  desert_scorpion: {
    id: 'desert_scorpion',
    name: '沙蠍',
    biome: 'desert',
    tier: 'normal',
    baseHp: 54,
    baseAtk: 8,
    attackInterval: 1.85,
    goldWeight: 1.05,
    expWeight: 1.05,
  },
  desert_mummy: {
    id: 'desert_mummy',
    name: '砂靈木乃伊',
    biome: 'desert',
    tier: 'normal',
    baseHp: 60,
    baseAtk: 9,
    attackInterval: 2.05,
    goldWeight: 1.1,
    expWeight: 1.1,
  },
  desert_beetle: {
    id: 'desert_beetle',
    name: '黃金甲蟲',
    biome: 'desert',
    tier: 'normal',
    baseHp: 58,
    baseAtk: 8.5,
    attackInterval: 1.95,
    goldWeight: 1.3,
    expWeight: 1.1,
  },
  boss_sand_pharaoh: {
    id: 'boss_sand_pharaoh',
    name: '沙漠法老巨像',
    biome: 'desert',
    tier: 'major_boss',
    baseHp: 62,
    baseAtk: 10.5,
    attackInterval: 2.25,
    goldWeight: 1.25,
    expWeight: 1.25,
  },
  mega_sun_sphinx: {
    id: 'mega_sun_sphinx',
    name: '烈陽斯芬克斯・沙海霸主',
    biome: 'desert',
    tier: 'mega_boss',
    baseHp: 53,
    baseAtk: 11.5,
    attackInterval: 2.3,
    goldWeight: 1.45,
    expWeight: 1.45,
  },

  // Icefield (101 - 150)
  ice_wisp: {
    id: 'ice_wisp',
    name: '寒霜精靈',
    biome: 'icefield',
    tier: 'normal',
    baseHp: 54,
    baseAtk: 8.5,
    attackInterval: 1.8,
    goldWeight: 1.1,
    expWeight: 1.1,
  },
  ice_yeti: {
    id: 'ice_yeti',
    name: '雪地幼獸',
    biome: 'icefield',
    tier: 'normal',
    baseHp: 62,
    baseAtk: 9.5,
    attackInterval: 2.0,
    goldWeight: 1.15,
    expWeight: 1.15,
  },
  ice_knight: {
    id: 'ice_knight',
    name: '凍骨騎士',
    biome: 'icefield',
    tier: 'normal',
    baseHp: 60,
    baseAtk: 10,
    attackInterval: 1.9,
    goldWeight: 1.2,
    expWeight: 1.2,
  },
  boss_frost_giant: {
    id: 'boss_frost_giant',
    name: '冰霜巨人領主',
    biome: 'icefield',
    tier: 'major_boss',
    baseHp: 63,
    baseAtk: 11,
    attackInterval: 2.35,
    goldWeight: 1.3,
    expWeight: 1.3,
  },
  mega_frost_dragon: {
    id: 'mega_frost_dragon',
    name: '永凍冰晶巨龍・極地之王',
    biome: 'icefield',
    tier: 'mega_boss',
    baseHp: 53,
    baseAtk: 12,
    attackInterval: 2.2,
    goldWeight: 1.5,
    expWeight: 1.5,
  },
};

export function createEnemyForStage(stage: number, killIndex: number): ActiveEnemy {
  const safeStage = Math.max(1, Math.floor(stage));
  const biome = getBiomeForStage(safeStage);
  const tier = getStageTier(safeStage);

  let modelId: EnemyModelId;
  if (tier === 'mega_boss') {
    modelId = biome.megaBoss;
  } else if (tier === 'major_boss') {
    modelId = biome.majorBoss;
  } else {
    const idx = Math.abs(safeStage + killIndex) % biome.normalEnemies.length;
    modelId = biome.normalEnemies[idx];
  }

  const template = ENEMY_TEMPLATES[modelId];
  const hpScale = Math.pow(1.135, safeStage - 1);
  const atkScale = Math.pow(1.125, safeStage - 1);
  const rewardScale = Math.pow(1.105, safeStage - 1);

  const tierHpMult = tier === 'mega_boss' ? 15.0 : tier === 'major_boss' ? 6.8 : 1.0;
  const tierAtkMult = tier === 'mega_boss' ? 2.9 : tier === 'major_boss' ? 2.0 : 1.0;
  const tierGoldMult = tier === 'mega_boss' ? 36 : tier === 'major_boss' ? 12 : 1;
  const tierExpMult = tier === 'mega_boss' ? 22 : tier === 'major_boss' ? 8 : 1;

  const maxHp = Math.max(30, Math.round(template.baseHp * 2.15 * hpScale * tierHpMult));
  const atk = Math.max(7, Math.round(template.baseAtk * 2.55 * atkScale * tierAtkMult));
  const goldReward = Math.max(
    10,
    Math.round(22 * rewardScale * template.goldWeight * tierGoldMult),
  );
  const expReward = Math.max(
    10,
    Math.round(16 * rewardScale * template.expWeight * tierExpMult),
  );

  return {
    id: template.id,
    name: template.name,
    biome: biome.id,
    tier,
    hp: maxHp,
    maxHp,
    atk,
    attackInterval: template.attackInterval,
    goldReward,
    expReward,
  };
}

export const SKILLS: Record<SkillId, SkillDef> = {
  heavy_cleave: {
    id: 'heavy_cleave',
    name: '重劈斬',
    description: '高舉大劍奮力劈下，造成 220% 攻擊力的金色巨型刀光傷害。',
    cooldown: 6,
    baseMultiplier: 2.2,
    perLevelMultiplier: 0.2,
  },
  whirlwind: {
    id: 'whirlwind',
    name: '旋風斬',
    description: '高速旋轉揮舞大劍，對敵人造成 3 段 110% 攻擊力的連擊傷害。',
    cooldown: 9,
    baseMultiplier: 1.1,
    perLevelMultiplier: 0.12,
  },
  war_cry: {
    id: 'war_cry',
    name: '戰吼',
    description: '發出震撼戰場的怒吼，8 秒內攻擊力 +45%、攻速 +25%。',
    cooldown: 16,
    baseMultiplier: 0.45,
    perLevelMultiplier: 0.05,
    buffDuration: 8,
  },
};

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    color: string;
    emissive: string;
    mult: number;
    dismantleGold: number;
    dismantleMat: number;
  }
> = {
  common: {
    label: '普通',
    color: '#cbd5e1',
    emissive: '#475569',
    mult: 1.0,
    dismantleGold: 25,
    dismantleMat: 1,
  },
  rare: {
    label: '精良',
    color: '#38bdf8',
    emissive: '#0284c7',
    mult: 1.45,
    dismantleGold: 70,
    dismantleMat: 2,
  },
  epic: {
    label: '史詩',
    color: '#c084fc',
    emissive: '#9333ea',
    mult: 2.15,
    dismantleGold: 180,
    dismantleMat: 4,
  },
  legendary: {
    label: '傳說',
    color: '#fbbf24',
    emissive: '#d97706',
    mult: 3.2,
    dismantleGold: 450,
    dismantleMat: 8,
  },
};

export function computeHeroStats(
  hero: HeroState,
  equipped: Record<EquipSlot, EquipmentItem | null>,
  warCryActive: boolean,
): HeroStats {
  const level = Math.max(1, hero.level);
  const { atkLevel, hpLevel, defLevel, critLevel, aspdLevel } = hero.upgrades;

  const levelScale = Math.pow(1.008, level - 1);
  const atkUpgradeBonus = Math.max(0, atkLevel - 1) * 10 * Math.pow(1.115, atkLevel - 1);
  const hpUpgradeBonus = Math.max(0, hpLevel - 1) * 70 * Math.pow(1.115, hpLevel - 1);
  const defUpgradeBonus = Math.max(0, defLevel - 1) * 5.0 * Math.pow(1.11, defLevel - 1);

  let equipAtk = 0;
  let equipHp = 0;
  let equipDef = 0;
  let equipCrit = 0;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  for (const slot of slots) {
    const item = equipped[slot];
    if (item) {
      equipAtk += item.atkBonus * 1.65;
      equipHp += item.hpBonus * 1.75;
      equipDef += item.defBonus * 1.7;
      equipCrit += item.critBonus;
    }
  }

  let atk = Math.round((11 + (level - 1) * 0.8) * levelScale + atkUpgradeBonus + equipAtk);
  const maxHp = Math.round((110 + (level - 1) * 6) * levelScale + hpUpgradeBonus + equipHp);
  const def = Math.round((1 + (level - 1) * 0.25) * Math.pow(1.008, level - 1) + defUpgradeBonus + equipDef);

  const critRate = Math.min(0.85, 0.08 + Math.max(0, critLevel - 1) * 0.018 + equipCrit);
  const critDmg = 1.55 + Math.max(0, critLevel - 1) * 0.05;
  let aspd = Math.min(3.2, 0.95 + Math.max(0, aspdLevel - 1) * 0.065);

  if (warCryActive) {
    atk = Math.round(atk * 1.45);
    aspd = Math.min(3.8, aspd * 1.25);
  }

  const regen = Math.max(1, Math.round(maxHp * 0.012));

  return {
    maxHp,
    atk,
    def,
    critRate,
    critDmg,
    aspd,
    regen,
  };
}

export function getUpgradeCost(upgradeLevel: number): number {
  const lv = Math.max(0, Math.floor(upgradeLevel));
  return Math.round(25 * Math.pow(1.18, lv) + lv * 15);
}

export function getSkillUpgradeCost(skillLevel: number): number {
  const lv = Math.max(1, Math.floor(skillLevel));
  return Math.round(120 * Math.pow(1.45, lv - 1));
}

export function getExpToNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(55 * Math.pow(1.14, lv - 1));
}

const EQUIP_PREFIXES: Record<BiomeId, string[]> = {
  forest: ['翠綠', '古樹', '蒼狼', '密林'],
  desert: ['烈陽', '沙海', '法老', '黃金'],
  icefield: ['永凍', '極地', '寒霜', '冰晶'],
};

const SLOT_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['大劍', '巨刃', '重劍', '斬魂劍'],
  armor: ['重甲', '板甲', '戰鎧', '守護甲'],
  accessory: ['護符', '戰戒', '徽章', '吊墜'],
};

let equipmentUidCounter = 1;

function createEquipmentItem(
  stage: number,
  biome: BiomeId,
  slot: EquipSlot,
  rarity: Rarity,
  customName?: string,
): EquipmentItem {
  const safeStage = Math.max(1, Math.floor(stage));
  const scale = Math.pow(1.125, safeStage - 1);
  const rarityMult = RARITY_META[rarity].mult;

  let atkBonus = 0;
  let hpBonus = 0;
  let defBonus = 0;
  let critBonus = 0;

  if (slot === 'weapon') {
    atkBonus = Math.max(5, Math.round(14 * scale * rarityMult));
    critBonus = rarity === 'legendary' ? 0.09 : rarity === 'epic' ? 0.05 : rarity === 'rare' ? 0.02 : 0;
  } else if (slot === 'armor') {
    hpBonus = Math.max(35, Math.round(105 * scale * rarityMult));
    defBonus = Math.max(3, Math.round(7.0 * Math.pow(1.118, safeStage - 1) * rarityMult));
  } else {
    atkBonus = Math.max(3, Math.round(6.5 * scale * rarityMult));
    hpBonus = Math.max(20, Math.round(50 * scale * rarityMult));
    critBonus = rarity === 'legendary' ? 0.12 : rarity === 'epic' ? 0.08 : rarity === 'rare' ? 0.05 : 0.02;
  }

  const powerScore = Math.round(atkBonus * 4 + hpBonus * 0.5 + defBonus * 5 + critBonus * 500);

  const prefixes = EQUIP_PREFIXES[biome];
  const slotNames = SLOT_NAMES[slot];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const baseName = slotNames[Math.floor(Math.random() * slotNames.length)];
  const name = customName ?? `${prefix}${baseName}`;

  const uid = `eq_${Date.now().toString(36)}_${equipmentUidCounter++}`;

  return {
    uid,
    name,
    slot,
    rarity,
    biome,
    icon: getEquipmentIcon(biome, slot),
    stageFound: safeStage,
    atkBonus,
    hpBonus,
    defBonus,
    critBonus,
    powerScore,
  };
}

export function rollEquipmentDrop(stage: number, tier: EnemyTier): EquipmentItem | null {
  const roll = Math.random();
  let rarity: Rarity;

  if (tier === 'mega_boss') {
    // 100% drop, epic or legendary
    rarity = roll < 0.45 ? 'legendary' : 'epic';
  } else if (tier === 'major_boss') {
    // 85% drop with higher rare/epic chance
    if (roll > 0.85) return null;
    const r = Math.random();
    if (r < 0.08) rarity = 'legendary';
    else if (r < 0.4) rarity = 'epic';
    else if (r < 0.85) rarity = 'rare';
    else rarity = 'common';
  } else {
    // Normal enemy: 18% drop
    if (roll > 0.18) return null;
    const r = Math.random();
    if (r < 0.02) rarity = 'legendary';
    else if (r < 0.12) rarity = 'epic';
    else if (r < 0.42) rarity = 'rare';
    else rarity = 'common';
  }

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const biome = getBiomeForStage(stage).id;

  return createEquipmentItem(stage, biome, slot, rarity);
}

export const CRAFT_RECIPES: CraftRecipe[] = [
  // Forest
  {
    id: 'craft_forest_weapon',
    name: '古樹翡翠大劍',
    slot: 'weapon',
    biome: 'forest',
    rarity: 'rare',
    icon: './icons/forest_weapon.jpg',
    goldCost: 350,
    materialCost: 6,
    minStage: 10,
  },
  {
    id: 'craft_forest_armor',
    name: '太古青苔戰鎧',
    slot: 'armor',
    biome: 'forest',
    rarity: 'rare',
    icon: './icons/forest_armor.jpg',
    goldCost: 320,
    materialCost: 6,
    minStage: 10,
  },
  {
    id: 'craft_forest_accessory',
    name: '森林之靈護符',
    slot: 'accessory',
    biome: 'forest',
    rarity: 'epic',
    icon: './icons/forest_accessory.jpg',
    goldCost: 750,
    materialCost: 10,
    minStage: 25,
  },

  // Desert
  {
    id: 'craft_desert_weapon',
    name: '烈陽法老巨刃',
    slot: 'weapon',
    biome: 'desert',
    rarity: 'epic',
    icon: './icons/desert_weapon.jpg',
    goldCost: 12000,
    materialCost: 14,
    minStage: 55,
  },
  {
    id: 'craft_desert_armor',
    name: '黃金沙海重甲',
    slot: 'armor',
    biome: 'desert',
    rarity: 'epic',
    icon: './icons/desert_armor.jpg',
    goldCost: 11000,
    materialCost: 14,
    minStage: 55,
  },
  {
    id: 'craft_desert_accessory',
    name: '斯芬克斯太陽戒',
    slot: 'accessory',
    biome: 'desert',
    rarity: 'legendary',
    icon: './icons/desert_accessory.jpg',
    goldCost: 32000,
    materialCost: 22,
    minStage: 75,
  },

  // Icefield
  {
    id: 'craft_ice_weapon',
    name: '永凍冰龍斬魂劍',
    slot: 'weapon',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_weapon.jpg',
    goldCost: 480000,
    materialCost: 28,
    minStage: 105,
  },
  {
    id: 'craft_ice_armor',
    name: '極地冰晶聖鎧',
    slot: 'armor',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_armor.jpg',
    goldCost: 450000,
    materialCost: 28,
    minStage: 105,
  },
  {
    id: 'craft_ice_accessory',
    name: '極地之王冰心墜',
    slot: 'accessory',
    biome: 'icefield',
    rarity: 'legendary',
    icon: './icons/icefield_accessory.jpg',
    goldCost: 680000,
    materialCost: 35,
    minStage: 125,
  },
];

export function craftEquipment(recipe: CraftRecipe, currentStage: number): EquipmentItem {
  const biomeCap = BIOMES[recipe.biome].endStage;
  const effectiveStage = Math.min(biomeCap, Math.max(currentStage, recipe.minStage));
  return createEquipmentItem(
    effectiveStage,
    recipe.biome,
    recipe.slot,
    recipe.rarity,
    recipe.name,
  );
}

export function computeOfflineSummary(elapsedSeconds: number, stage: number): OfflineSummary {
  const MAX_OFFLINE_SECONDS = 43200; // 12 hours
  const clampedSeconds = Math.max(0, Math.min(MAX_OFFLINE_SECONDS, Math.floor(elapsedSeconds)));
  const safeStage = Math.max(1, Math.floor(stage));

  // Estimate ~1 normal kill every 4.5 seconds while offline
  const killsEstimated = Math.floor(clampedSeconds / 4.5);
  const rewardScale = Math.pow(1.064, safeStage - 1);

  const goldPerKill = Math.max(5, Math.round(14 * rewardScale));
  const expPerKill = Math.max(5, Math.round(12 * rewardScale));

  const goldEarned = Math.round(killsEstimated * goldPerKill * 0.8);
  const expEarned = Math.round(killsEstimated * expPerKill * 0.8);
  const materialsEarned = Math.floor(killsEstimated * 0.12);

  return {
    elapsedSeconds: clampedSeconds,
    goldEarned,
    expEarned,
    materialsEarned,
    killsEstimated,
  };
}
