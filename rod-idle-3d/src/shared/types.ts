import type { EnemyDebuffSpec, HeroDebuffRuntime, MobRoleId } from './statusTypes';
import type { StateCreator } from 'zustand';
import type { OfflineSummary, RetreatMemory, RetreatNote, SalvageUndo } from './saveTypes';
import type { SkillId, SkillRuntime, SkillSet, SkillSets, SkillVariantChoice } from './skillTypes';
import type {
  BattleLogEntry,
  BossClearBanner,
  BossRecord,
  CombatPhase,
  CombatVfxEvent,
  DefeatReason,
  DefeatReport,
  FloatingDamage,
  LogCategory,
  NavTab,
} from './combatTypes';

export type BiomeId = 'forest' | 'desert' | 'icefield' | 'volcano' | 'ruins' | 'sanctum';

export type WeatherType = 'sunny' | 'rain' | 'blizzard' | 'volcano';

export type EnemyTier = 'normal' | 'major_boss' | 'mega_boss';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export type EquipAffixId =
  | 'forest_blight'
  | 'desert_pierce'
  | 'ice_hearth'
  | 'volcano_ward'
  | 'ruins_null'
  | 'sanctum_breaker';

export type * from './combatTypes';
export type { EnemyDebuffSpec, HeroDebuffId, HeroDebuffRuntime, MobRoleId } from './statusTypes';
export type {
  SkillDef,
  SkillId,
  SkillLevels,
  SkillRuntime,
  SkillSet,
  SkillSets,
  SkillVariantChoice,
  SkillVariants,
} from './skillTypes';

export type EnemyTraitId = 'armor' | 'flurry' | 'crush' | 'regen' | 'thorns' | 'berserk';

export type EnemyModelId =
  | 'forest_slime'
  | 'forest_goblin'
  | 'forest_wolf'
  | 'forest_wasp'
  | 'forest_boar'
  | 'forest_mushroom'
  | 'boss_horn_bison'
  | 'boss_moss_golem'
  | 'mega_world_treant'
  | 'desert_scorpion'
  | 'desert_mummy'
  | 'desert_beetle'
  | 'desert_vulture'
  | 'desert_priest'
  | 'desert_worm'
  | 'boss_sand_pharaoh'
  | 'boss_anubis_warden'
  | 'mega_sun_sphinx'
  | 'ice_wisp'
  | 'ice_yeti'
  | 'ice_knight'
  | 'ice_owl'
  | 'ice_shaman'
  | 'ice_mammoth'
  | 'boss_frost_giant'
  | 'boss_fenrir_wolf'
  | 'mega_frost_dragon'
  | 'volcano_slime'
  | 'volcano_goblin'
  | 'volcano_hound'
  | 'volcano_gargoyle'
  | 'volcano_tortoise'
  | 'volcano_shroom'
  | 'boss_obsidian_colossus'
  | 'boss_inferno_bull'
  | 'mega_balrog_overlord'
  | 'ruins_wraith'
  | 'ruins_sentinel'
  | 'ruins_stalker'
  | 'ruins_eye'
  | 'ruins_gorgon'
  | 'ruins_crystal'
  | 'boss_rune_warden'
  | 'boss_void_scorpion'
  | 'mega_astral_arbiter'
  | 'sanctum_seraph'
  | 'sanctum_paladin'
  | 'sanctum_pegasus'
  | 'sanctum_wheel'
  | 'sanctum_griffin'
  | 'sanctum_mage'
  | 'boss_sky_templar'
  | 'boss_celestial_titan'
  | 'mega_genesis_dragon';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  startStage: number;
  endStage: number;
  normalEnemies: EnemyModelId[];
  majorBoss: EnemyModelId;
  secondaryMajorBoss?: EnemyModelId;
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
  /** The first attack is the skill; Boss escorts start normally */
  opensWithSkill?: boolean;
  /** Share of the first attack interval already over on arrival */
  openingAcc?: number;
}

export interface ActiveEnemy {
  instanceId: string;
  id: EnemyModelId;
  name: string;
  biome: BiomeId;
  tier: EnemyTier;
  isEscort?: boolean;
  isElite?: boolean;
  trait?: EnemyTraitId | null;
  /** Plain normal monsters from S11 on; never Bosses, escorts or elites */
  role?: MobRoleId | null;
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
  /** 裂甲: seconds left with less armor and regeneration */
  sunderRemaining?: number;
  /** 緩速: seconds left with reduced attack speed (non-stacking, refreshed on hit) */
  slowRemaining?: number;
  /** 緩速幅度 (e.g. 0.25 = -25% attack speed) */
  slowRatio?: number;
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

export type HeroBuildId = 'mob' | 'boss';

/** One saved allocation of the three main attributes; `free` points are paid for but not placed yet */
export interface HeroBuild {
  atkLevel: number;
  hpLevel: number;
  defLevel: number;
  free: number;
}

export interface HeroBuilds {
  mob: HeroBuild;
  boss: HeroBuild;
  /** The Boss build is applied on Boss stages */
  bossEnabled: boolean;
  /** The Boss build was enabled at least once, so it no longer mirrors the mob build */
  bossSplit: boolean;
  freeResetUsed: boolean;
}

export interface HeroState {
  id: string;
  name: string;
  role: 'greatsword_warrior';
  level: number;
  exp: number;
  hp: number;
  /** Currently APPLIED levels. ATK/HP/DEF are synced from `builds` + stage by syncHeroBuild() */
  upgrades: HeroUpgrades;
  builds: HeroBuilds;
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
  specialAffix?: EquipAffixId;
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
  /** Share of current HP taken when it lands */
  biteShare?: number;
  debuffs?: EnemyDebuffSpec[];
  trait?: EnemyTraitId | null;
  tier?: EnemyTier;
}

export type { OfflineRatePreview, OfflineSummary, RetreatMemory, RetreatNote, SalvageUndo } from './saveTypes';

/** What a rebuild changes. An object, so a build can carry more than points later on */
export interface RebuildPreview {
  before: HeroBuild;
  after: HeroBuild;
  /** Gold for taking the points back; 0 when nothing is taken back or the first use is free */
  fee: number;
  /** The Boss build is switched on in the same step */
  isEnabling: boolean;
  /** Placed points are taken back and spread again */
  isResetting: boolean;
  /** Skills this build gets in the same step, always free; null when they already suit the trait */
  skills: SkillSet | null;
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
  /** HP share (0-1) when the hero last left by hand for the furthest stage; null after a win, a defeat or turning back */
  hpBeforeAttempt: number | null;
  /** Seconds of combat time in the current wave (the whole fight on Boss stages) */
  bossTimer: number;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;
  /** Campaign cap version at which this save was last written (e.g. 300 in V8.0) */
  campaignCap: number;

  party: HeroState[];
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  dismantleRarities: Record<Rarity, boolean>;
  autoEquipStronger: boolean;
  focusBoss: boolean;
  salvageUndo: SalvageUndo | null;
  skills: Record<SkillId, SkillRuntime>;
  learnedSkills: SkillId[];
  equippedSkillSlots: (SkillId | null)[];
  skillSets: SkillSets;
  autoCastSkills: boolean;
  warCryRemaining: number;
  bulwarkRemaining: number;

  gold: number;
  materials: number;
  speed: 1 | 2 | 3;
  muted: boolean;

  activeTab: NavTab | null;
  /** Asks the hero panel to show the next Boss card */
  bossCardRequest: 'open' | null;
  openBossCard: (request: 'open' | null) => void;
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
  defeatReport: DefeatReport | null;
  /** Defeats at the Boss fought last and the least HP it was left with. Never saved */
  bossRecord: BossRecord | null;
  /** `performance.now()` at which a fallen hero goes on by itself; null: waits for the player. Never saved */
  autoRetreatAt: number | null;
  retreatMemory: RetreatMemory;
  retreatNote: RetreatNote | null;
  cancelAutoRetreat: () => void;
  dismissRetreatNote: () => void;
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
  /** Without a build id the skill actions use the set that is applied right now */
  getAvailableSkillPoints: (buildId?: HeroBuildId) => number;
  getTotalSpentSkillPoints: (buildId?: HeroBuildId) => number;
  setTab: (tab: NavTab | null) => void;
  setLogFilter: (filter: 'all' | LogCategory) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  toggleAutoCast: () => void;
  toggleFocusBoss: () => void;

  stepSimulation: (deltaSec: number) => void;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  learnSkill: (skillId: SkillId) => boolean;
  equipSkillToSlot: (skillId: SkillId, slotIdx: number, buildId?: HeroBuildId) => void;
  unequipSkillSlot: (slotIdx: number, buildId?: HeroBuildId) => void;
  swapSkillSlots: (fromIdx: number, toIdx: number, buildId?: HeroBuildId) => void;
  retryBoss: () => void;
  retreatToSafeFarm: () => void;
  retryCurrentStage: () => void;
  selectFarmMapStage: (targetStage: number) => void;

  upgradeStat: (key: keyof HeroUpgrades, buildId?: HeroBuildId) => void;
  upgradeStatBulk: (key: keyof HeroUpgrades, maxSteps: number, buildId?: HeroBuildId) => number;
  placeBuildPoints: (buildId: HeroBuildId, key: keyof HeroUpgrades, maxSteps: number) => number;
  placeBuildPointsByTrait: (buildId: HeroBuildId, trait: EnemyTraitId) => number;
  resetBuild: (buildId: HeroBuildId) => boolean;
  rebuildForTrait: (buildId: HeroBuildId, trait: EnemyTraitId) => RebuildPreview | null;
  setBossBuildEnabled: (enabled: boolean) => boolean;
  upgradeSkill: (skillId: SkillId, buildId?: HeroBuildId) => void;
  upgradeSkillBulk: (skillId: SkillId, maxSteps: number, buildId?: HeroBuildId) => number;
  setSkillVariant: (skillId: SkillId, variant: SkillVariantChoice, buildId?: HeroBuildId) => void;
  resetSkills: (buildId?: HeroBuildId) => void;
  equipItem: (uid: string) => void;
  equipAffixItem: (affixId: EquipAffixId) => boolean;
  autoEquipBest: () => void;
  dismantleItem: (uid: string) => void;
  dismantleAllLower: () => void;
  dismantleByRarities: (rarities: Rarity[]) => { count: number; goldGain: number; matGain: number };
  setDismantleRarities: (next: Record<Rarity, boolean>) => void;
  setAutoEquipStronger: (enabled: boolean) => void;
  undoSalvage: () => boolean;
  clearSalvageUndo: (id: number) => void;
  craftRecipe: (recipeId: string) => EquipmentItem | null;

  startGameFromTitle: () => void;
  returnToTitle: () => void;
  openSaveModal: () => void;
  closeSaveModal: () => void;
  resetNewGame: () => boolean;
  claimOfflineSummary: () => void;
  checkOfflineProgress: () => void;
  touchLastSavedAt: () => void;
  dismissVictoryModal: () => void;
  exportSaveCode: () => string;
  importSaveCode: (code: string, reason?: 'import' | 'new_game' | 'restore') => boolean;
  restoreBackup: (savedAt: number) => boolean;

  debugJumpStage: (targetStage: number) => void;
  debugGrantResources: (gold: number, materials: number) => void;
  debugSetWeather: (weather: WeatherType | null) => void;
}

export type GameSlice<T> = StateCreator<GameState, [], [], T>;
