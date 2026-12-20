import type {
  ActiveEnemy,
  EnemyModelId,
  EnemySkillDef,
  EnemyTemplate,
} from '../../shared/types';
import { getBiomeForStage, getStageTier } from '../world/worldData';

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
  mega_sun_sphinx: { name: '天陽審判・熔岩爆', multiplier: 2.12, vfxType: 'enemy_solar', color: '#f97316' },
  ice_wisp: { name: '極寒冰錐', multiplier: 1.6, vfxType: 'enemy_frost', color: '#67e8f9' },
  ice_yeti: { name: '雪崩重擊', multiplier: 1.7, vfxType: 'enemy_slam', color: '#bae6fd' },
  ice_knight: { name: '霜刃十字斬', multiplier: 1.7, vfxType: 'enemy_dark_slash', color: '#38bdf8' },
  boss_frost_giant: { name: '冰川碎地擊', multiplier: 2.0, vfxType: 'enemy_frost', color: '#0ea5e9' },
  mega_frost_dragon: { name: '永凍龍息・極光吐息', multiplier: 2.15, vfxType: 'enemy_frost', color: '#22d3ee' },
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
    baseAtk: 10.8,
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
    baseAtk: 11.2,
    attackInterval: 2.3,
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
  const s = safeStage - 1;

  // Progressive TTK toughness + smooth gear/skill-maturity curve (early 4-7s -> mid 7-11s -> late 10-15s)
  const stageToughness = 1 + s * 0.03;
  const gearRamp = 1 + 42 * (1 - Math.exp(-s / 20)) * (1 - Math.exp(-s / 7.5));
  // Gentle hump matching War Cry (Lv.21) + ASPD/Crit maturity without S80-S130 sponginess
  const midMaturityHump = 1 + 1.24 * Math.exp(-Math.pow((s - 66) / 40, 2));
  const endlessStage = Math.max(0, safeStage - 150);
  const endlessHpMult = Math.pow(1.016, endlessStage);
  const endlessAtkMult = Math.pow(1.016, endlessStage);

  const hpScale = Math.pow(1.0365, s) * endlessHpMult;
  const atkScale = Math.pow(1.0298, s) * endlessAtkMult;
  const goldScale = Math.pow(1.052, s);
  // Flatter expScale than hpScale to reinforce classic RO-style steep leveling progression
  const expScale = Math.pow(1.084, s);

  const tierHpMult = tier === 'mega_boss' ? 3.85 : tier === 'major_boss' ? 2.45 : 1.0;
  // Gentle early ATK so No-Upgrade players fall around Stage 6-8 while all 3 biomes stay intense HP duels
  const earlyAtkRamp = 0.135 + 0.865 * Math.pow(Math.min(1, s / 10.2), 1.5);
  const atkPowerRamp = 1 + 2.85 * (1 - Math.exp(-s / 24));
  const midAtkHump = 1 + 0.34 * Math.exp(-Math.pow((s - 58) / 38, 2));
  const tierAtkMult = tier === 'mega_boss' ? 0.89 : tier === 'major_boss' ? 0.945 : 1.0;
  const tierGoldMult = tier === 'mega_boss' ? 42 : tier === 'major_boss' ? 14 : 1;
  const tierExpMult = tier === 'mega_boss' ? 24 : tier === 'major_boss' ? 9 : 1;

  const maxHp = Math.max(
    40,
    Math.round(
      template.baseHp * 2.02 * gearRamp * midMaturityHump * stageToughness * hpScale * tierHpMult,
    ),
  );
  const atk = Math.max(
    3,
    Math.round(
      template.baseAtk * 3.5 * earlyAtkRamp * atkPowerRamp * midAtkHump * atkScale * tierAtkMult,
    ),
  );
  const goldReward = Math.max(
    10,
    Math.round(24 * goldScale * template.goldWeight * tierGoldMult),
  );
  const expReward = Math.max(
    10,
    Math.round(17 * expScale * template.expWeight * tierExpMult),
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
