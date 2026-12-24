import type { StateCreator } from 'zustand';

export type BiomeId = 'forest' | 'desert' | 'icefield';

export type CombatPhase = 'fighting' | 'respawning' | 'walking' | 'biome_transition' | 'defeated';

export type WeatherType = 'sunny' | 'rain' | 'blizzard' | 'volcano';

export type DefeatReason = 'hero_died';

export type EnemyTier = 'normal' | 'major_boss' | 'mega_boss';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export type NavTab = 'hero' | 'items' | 'home' | 'skills' | 'craft';

export type LogCategory = 'combat' | 'skill' | 'loot' | 'exp' | 'system';

export type SkillId = 'heavy_cleave' | 'whirlwind' | 'war_cry';

export type HeroDebuffId = 'weaken' | 'silence' | 'armor_break';

export interface HeroDebuffRuntime {
  id: HeroDebuffId;
  remaining: number;
  duration: number;
  sourceName: string;
}

export interface EnemyDebuffSpec {
  id: HeroDebuffId;
  duration: number;
}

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
  instanceId: string;
  id: EnemyModelId;
  name: string;
  biome: BiomeId;
  tier: EnemyTier;
  isEscort?: boolean;
  slotIndex: number;
  originX: number;
  originZ: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackInterval: number;
  goldReward: number;
  expReward: number;
  attackAcc: number;
  attackCount: number;
  telegraphing: boolean;
  telegraphRatio: number;
  nextIsSkill: boolean;
  lastHitAt: number;
  lastAttackAt: number;
  lastSkillAt: number;
  lastHitComboDir: 1 | -1;
  rewarded?: boolean;
}

export interface HeroStats {
  maxHp: number;
  atk: number;
  def: number;
  critRate: number;
  critDmg: number;
  aspd: number;
  regen: number;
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
  atkPct: number;
  hpPct: number;
  defPct: number;
  critBonus: number;
  powerScore: number;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  icon: string;
  description: string;
  unlockLevel: number;
  cooldown: number;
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
  isSkillCallout?: boolean;
  isDebuffCallout?: boolean;
  originX?: number;
  originZ?: number;
  label?: string;
  createdAt: number;
}

export interface PendingSkillHit {
  skillId: SkillId;
  delayRemaining: number;
  hitIndex: number;
}

export interface PendingEnemyHit {
  delayRemaining: number;
  rawDamage: number;
  skillName: string;
  enemyName: string;
  debuffs?: EnemyDebuffSpec[];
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
    | 'portal_flash'
    | 'clash_spark'
    | 'dash_ring';
  isCrit?: boolean;
  comboDir?: 1 | -1;
  originX?: number;
  originY?: number;
  originZ?: number;
  color?: string;
  createdAt: number;
}

export interface OfflineRatePreview {
  farmStage: number;
  secondsPerKill: number;
  goldPerMinute: number;
  expPerMinute: number;
  materialsPerHour: number;
}

export interface OfflineSummary {
  elapsedSeconds: number;
  farmStage: number;
  goldEarned: number;
  expEarned: number;
  materialsEarned: number;
  killsEstimated: number;
  levelsGained: number;
  keptItems: EquipmentItem[];
  dismantledCount: number;
  dismantleGold: number;
  dismantleMaterials: number;
}

export interface GameState {
  stage: number;
  maxStageReached: number;
  biome: BiomeId;
  zoneName: string;
  weather: WeatherType;
  weatherOverride: WeatherType | null;
  killsInStage: number;
  isFarmingFallback: boolean;
  bossTimer: number;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;

  party: HeroState[];
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  dismantleRarities: Record<Rarity, boolean>;
  skills: Record<SkillId, SkillRuntime>;
  learnedSkills: SkillId[];
  equippedSkillSlots: (SkillId | null)[];
  autoCastSkills: boolean;
  warCryRemaining: number;

  gold: number;
  materials: number;
  speed: 1 | 2 | 3;
  muted: boolean;

  activeTab: NavTab | null;
  logFilter: 'all' | LogCategory;
  logs: BattleLogEntry[];

  enemy: ActiveEnemy;
  enemies: ActiveEnemy[];
  wavesInStage: number;
  heroDebuffs: HeroDebuffRuntime[];
  combatPhase: CombatPhase;
  phaseTimer: number;
  phaseDuration: number;
  portalFlashed: boolean;
  pendingStage: number | null;
  pendingEnemy: ActiveEnemy | null;
  pendingEnemies: ActiveEnemy[] | null;
  pendingBiomeId: BiomeId | null;
  pendingBiomeName: string | null;
  pendingWeather: WeatherType | null;

  defeatReason: DefeatReason | null;
  defeatEnemyName: string | null;
  bossClearBanner: BossClearBanner | null;

  enemyTelegraphing: boolean;
  enemyTelegraphRatio: number;
  enemyNextIsSkill: boolean;
  enemyAttackCount: number;
  activeEnemySkillName: string | null;
  activeEnemySkillAt: number;

  hitStopRemaining: number;
  heroActionLockRemaining: number;
  heroWindupRatio: number;
  heroComboStep: 0 | 1;
  lastEnemyHitComboDir: 1 | -1;
  pendingSkillHits: PendingSkillHit[];
  pendingEnemyHits: PendingEnemyHit[];
  heroAttackAcc: number;
  enemyAttackAcc: number;
  footstepAcc: number;

  lastAttackAt: number;
  lastSkillAt: number;
  lastSkillId: SkillId | null;
  lastHeroHitAt: number;
  lastEnemyHitAt: number;
  lastEnemyAttackAt: number;
  lastEnemySkillAt: number;
  lastShakeAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];

  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;
  showTitleScreen: boolean;
  showSaveModal: boolean;
  hasExistingSave: boolean;

  getHeroStats: () => HeroStats;
  getAvailableSkillPoints: () => number;
  getTotalSpentSkillPoints: () => number;
  setTab: (tab: NavTab | null) => void;
  setLogFilter: (filter: 'all' | LogCategory) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  toggleAutoCast: () => void;

  stepSimulation: (deltaSec: number) => void;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  learnSkill: (skillId: SkillId) => boolean;
  equipSkillToSlot: (skillId: SkillId, slotIdx: number) => void;
  unequipSkillSlot: (slotIdx: number) => void;
  swapSkillSlots: (fromIdx: number, toIdx: number) => void;
  retryBoss: () => void;
  retreatToSafeFarm: () => void;
  retryCurrentStage: () => void;
  selectFarmMapStage: (targetStage: number) => void;

  upgradeStat: (key: keyof HeroUpgrades) => void;
  upgradeStatBulk: (key: keyof HeroUpgrades, maxSteps: number) => number;
  upgradeSkill: (skillId: SkillId) => void;
  upgradeSkillBulk: (skillId: SkillId, maxSteps: number) => number;
  resetSkills: () => void;
  equipItem: (uid: string) => void;
  autoEquipBest: () => void;
  dismantleItem: (uid: string) => void;
  dismantleAllLower: () => void;
  dismantleByRarities: (rarities: Rarity[]) => { count: number; goldGain: number; matGain: number };
  setDismantleRarities: (next: Record<Rarity, boolean>) => void;
  craftRecipe: (recipeId: string) => EquipmentItem | null;

  startGameFromTitle: () => void;
  returnToTitle: () => void;
  openSaveModal: () => void;
  closeSaveModal: () => void;
  resetNewGame: () => void;
  claimOfflineSummary: () => void;
  checkOfflineProgress: () => void;
  touchLastSavedAt: () => void;
  dismissVictoryModal: () => void;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => boolean;

  debugJumpStage: (targetStage: number) => void;
  debugGrantResources: (gold: number, materials: number) => void;
  debugSetWeather: (weather: WeatherType | null) => void;
}

export type GameSlice<T> = StateCreator<GameState, [], [], T>;
