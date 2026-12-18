export type BiomeId = 'forest' | 'desert' | 'icefield';

export type CombatPhase = 'fighting' | 'walking' | 'biome_transition' | 'defeated';

export type WeatherType = 'sunny' | 'rain' | 'blizzard' | 'volcano';

export type DefeatReason = 'hero_died' | 'boss_timeout';

export type EnemyTier = 'normal' | 'major_boss' | 'mega_boss';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export type NavTab = 'hero' | 'items' | 'home' | 'skills' | 'craft';

export type LogCategory = 'combat' | 'skill' | 'loot' | 'exp' | 'system';

export type SkillId = 'heavy_cleave' | 'whirlwind' | 'war_cry';

export type EnemyModelId =
  | 'forest_slime'
  | 'forest_goblin'
  | 'forest_wolf'
  | 'boss_moss_golem'
  | 'mega_world_treant'
  | 'desert_scorpion'
  | 'desert_mummy'
  | 'desert_beetle'
  | 'boss_sand_pharaoh'
  | 'mega_sun_sphinx'
  | 'ice_wisp'
  | 'ice_yeti'
  | 'ice_knight'
  | 'boss_frost_giant'
  | 'mega_frost_dragon';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  startStage: number;
  endStage: number;
  normalEnemies: EnemyModelId[];
  majorBoss: EnemyModelId;
  megaBoss: EnemyModelId;
}

export interface EnemyTemplate {
  id: EnemyModelId;
  name: string;
  biome: BiomeId;
  tier: EnemyTier;
  baseHp: number;
  baseAtk: number;
  attackInterval: number;
  goldWeight: number;
  expWeight: number;
}

export interface ActiveEnemy {
  id: EnemyModelId;
  name: string;
  biome: BiomeId;
  tier: EnemyTier;
  hp: number;
  maxHp: number;
  atk: number;
  attackInterval: number;
  goldReward: number;
  expReward: number;
}

export interface HeroStats {
  maxHp: number;
  atk: number;
  def: number;
  critRate: number; // 0 to 0.85
  critDmg: number;  // e.g. 1.6 = 160%
  aspd: number;     // attacks per second
  regen: number;    // hp per second
}

export interface HeroUpgrades {
  atkLevel: number;
  hpLevel: number;
  defLevel: number;
  critLevel: number;
  aspdLevel: number;
}

export interface HeroState {
  id: string;
  name: string;
  role: 'greatsword_warrior';
  level: number;
  exp: number;
  hp: number;
  upgrades: HeroUpgrades;
}

export interface EquipmentItem {
  uid: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  biome: BiomeId;
  icon: string;
  stageFound: number;
  atkBonus: number;
  hpBonus: number;
  defBonus: number;
  critBonus: number;
  powerScore: number;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  cooldown: number; // seconds
  baseMultiplier: number;
  perLevelMultiplier: number;
  buffDuration?: number;
}

export interface SkillRuntime {
  id: SkillId;
  level: number;
  cooldownRemaining: number;
}

export interface CraftRecipe {
  id: string;
  name: string;
  slot: EquipSlot;
  biome: BiomeId;
  rarity: Rarity;
  icon: string;
  goldCost: number;
  materialCost: number;
  minStage: number;
}

export type EnemySkillVfxType =
  | 'enemy_acid'
  | 'enemy_slam'
  | 'enemy_solar'
  | 'enemy_frost'
  | 'enemy_dark_slash';

export interface EnemySkillDef {
  name: string;
  multiplier: number;
  vfxType: EnemySkillVfxType;
  color: string;
}

export interface BattleLogEntry {
  id: number;
  category: LogCategory;
  message: string;
}

export interface FloatingDamage {
  id: number;
  amount: number;
  isCrit: boolean;
  isSkill: boolean;
  isHeroDamage?: boolean;
  isKillCallout?: boolean;
  label?: string;
  createdAt: number;
}

export interface BossClearBanner {
  id: number;
  stage: number;
  bossName: string;
  tier: 'major_boss' | 'mega_boss';
  goldGain: number;
  expGain: number;
  createdAt: number;
  durationMs: number;
}

export interface CombatVfxEvent {
  id: number;
  type:
    | 'slash'
    | 'heavy_cleave'
    | 'whirlwind'
    | 'war_cry'
    | 'enemy_hit'
    | 'enemy_death'
    | 'boss_spawn'
    | 'enemy_strike'
    | 'enemy_acid'
    | 'enemy_slam'
    | 'enemy_solar'
    | 'enemy_frost'
    | 'enemy_dark_slash'
    | 'portal_flash';
  isCrit?: boolean;
  createdAt: number;
}

export interface OfflineSummary {
  elapsedSeconds: number;
  goldEarned: number;
  expEarned: number;
  materialsEarned: number;
  killsEstimated: number;
}
