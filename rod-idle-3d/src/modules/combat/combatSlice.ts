import type {
  ActiveEnemy,
  BattleLogEntry,
  BiomeId,
  BossClearBanner,
  CombatPhase,
  CombatVfxEvent,
  DefeatReason,
  FloatingDamage,
  GameSlice,
  HeroDebuffRuntime,
  LogCategory,
  NavTab,
  PendingEnemyHit,
  PendingSkillHit,
  SkillId,
  WeatherType,
} from '../../shared/types';
import { pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { createEnemyWaveForStage, getStageWaveConfig } from '../enemies/enemyData';
import { getBiomeForStage, getStageTier, getWeatherForStage } from '../world/worldData';
import { playSfx } from '../audio';
import { getHudMainEnemy } from './combatPack';
import { stepCombatSimulation } from './combatSimulation';

const INITIAL_WAVE = createEnemyWaveForStage(1, 0);
const INITIAL_WAVE_CFG = getStageWaveConfig(1);

export interface CombatSlice {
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

  stepSimulation: (deltaSec: number) => void;
  retryBoss: () => void;
  retreatToSafeFarm: () => void;
  retryCurrentStage: () => void;
  selectFarmMapStage: (targetStage: number) => void;
  setTab: (tab: NavTab | null) => void;
  setLogFilter: (filter: 'all' | LogCategory) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  debugJumpStage: (targetStage: number) => void;
  debugGrantResources: (gold: number, materials: number) => void;
  debugSetWeather: (weather: WeatherType | null) => void;
}

export const createCombatSlice: GameSlice<CombatSlice> = (set, get) => ({
  stage: 1,
  maxStageReached: 1,
  biome: 'forest',
  zoneName: '翠綠森林',
  weather: getWeatherForStage(1),
  weatherOverride: null,
  killsInStage: 0,
  isFarmingFallback: false,
  bossTimer: 0,
  clearedFinalBoss: false,
  showVictoryModal: false,

  gold: 0,
  materials: 0,
  speed: 1,
  muted: false,

  activeTab: null,
  logFilter: 'all',
  logs: [
    { id: 0, category: 'system', message: '歡迎來到《羅德放置 3D》！大劍戰士羅德已踏上翠綠森林浮空島。' },
  ],

  enemy: INITIAL_WAVE[0],
  enemies: INITIAL_WAVE,
  wavesInStage: INITIAL_WAVE_CFG.wavesInStage,
  heroDebuffs: [],
  combatPhase: 'fighting',
  phaseTimer: 0,
  phaseDuration: 1,
  portalFlashed: false,
  pendingStage: null,
  pendingEnemy: null,
  pendingEnemies: null,
  pendingBiomeId: null,
  pendingBiomeName: null,
  pendingWeather: null,

  defeatReason: null,
  defeatEnemyName: null,
  bossClearBanner: null,

  enemyTelegraphing: false,
  enemyTelegraphRatio: 0,
  enemyNextIsSkill: false,
  enemyAttackCount: 0,
  activeEnemySkillName: null,
  activeEnemySkillAt: 0,

  hitStopRemaining: 0,
  heroActionLockRemaining: 0,
  heroWindupRatio: 0,
  heroComboStep: 0,
  lastEnemyHitComboDir: 1,
  pendingSkillHits: [],
  pendingEnemyHits: [],
  heroAttackAcc: 0,
  enemyAttackAcc: 0,
  footstepAcc: 0,

  lastAttackAt: 0,
  lastSkillAt: 0,
  lastSkillId: null,
  lastHeroHitAt: 0,
  lastEnemyHitAt: 0,
  lastEnemyAttackAt: 0,
  lastEnemySkillAt: 0,
  lastShakeAt: 0,
  vfxEvents: [],
  floatingDamages: [],

  setTab: (tab) => {
    playSfx('button', get().muted, get().biome);
    set((s) => ({ activeTab: s.activeTab === tab ? null : tab }));
  },

  setLogFilter: (logFilter) => set({ logFilter }),

  cycleSpeed: () => {
    playSfx('button', get().muted, get().biome);
    set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1 }));
  },

  toggleMute: () => set((s) => ({ muted: !s.muted })),

  stepSimulation: (deltaSec) => {
    stepCombatSimulation(set, get, deltaSec);
  },

  retreatToSafeFarm: () => {
    const s = get();
    const safeStage = Math.max(1, s.stage - 1);
    const biome = getBiomeForStage(safeStage);
    const hero = s.party[0];
    const stats = computeHeroStats(hero, s.equipped, false, s.skills.war_cry.level);
    const wave = createEnemyWaveForStage(safeStage, 0);
    const waveCfg = getStageWaveConfig(safeStage);
    playSfx('button', s.muted, biome.id);
    set({
      stage: safeStage,
      biome: biome.id,
      zoneName: biome.name,
      weather: s.weatherOverride ?? getWeatherForStage(safeStage),
      killsInStage: 0,
      wavesInStage: waveCfg.wavesInStage,
      isFarmingFallback: true,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      pendingEnemies: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemies: wave,
      enemy: getHudMainEnemy(wave) ?? wave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      heroComboStep: 0,
      lastEnemyHitComboDir: 1,
      party: [{ ...hero, hp: stats.maxHp }],
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      logs: pushLog(s.logs, 'system', `已退回第 ${safeStage} 關安全農怪累積金幣與裝備！強化完可隨時再次挑戰。`),
    });
  },

  selectFarmMapStage: (targetStage) => {
    const s = get();
    const clamped = Math.max(1, Math.min(s.maxStageReached, Math.floor(targetStage)));
    const biome = getBiomeForStage(clamped);
    const hero = s.party[0];
    const stats = computeHeroStats(hero, s.equipped, false, s.skills.war_cry.level);
    const wave = createEnemyWaveForStage(clamped, 0);
    const waveCfg = getStageWaveConfig(clamped);
    playSfx('button', s.muted, biome.id);
    set({
      stage: clamped,
      biome: biome.id,
      zoneName: biome.name,
      weather: s.weatherOverride ?? getWeatherForStage(clamped),
      killsInStage: 0,
      wavesInStage: waveCfg.wavesInStage,
      isFarmingFallback: true,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      pendingEnemies: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemies: wave,
      enemy: getHudMainEnemy(wave) ?? wave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      heroComboStep: 0,
      lastEnemyHitComboDir: 1,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      party: [{ ...hero, hp: stats.maxHp }],
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      logs: pushLog(
        s.logs,
        'system',
        `🗺️ 已切換至【${biome.name}】第 ${clamped} 關安全農怪！隨時可點擊「再次挑戰」重返最高關卡。`,
      ),
    });
  },

  retryCurrentStage: () => {
    const s = get();
    const tier = getStageTier(s.stage);
    const hero = s.party[0];
    const stats = computeHeroStats(hero, s.equipped, false, s.skills.war_cry.level);
    const wave = createEnemyWaveForStage(s.stage, 0);
    const waveCfg = getStageWaveConfig(s.stage);
    playSfx(tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, s.biome);
    set({
      killsInStage: 0,
      wavesInStage: waveCfg.wavesInStage,
      isFarmingFallback: false,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      pendingEnemies: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemies: wave,
      enemy: getHudMainEnemy(wave) ?? wave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      heroComboStep: 0,
      lastEnemyHitComboDir: 1,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      party: [{ ...hero, hp: stats.maxHp }],
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      logs: pushLog(s.logs, 'system', `滿血復活！重新挑戰第 ${s.stage} 關！`),
    });
  },

  retryBoss: () => {
    const s = get();
    const targetStage = s.maxStageReached;
    const biome = getBiomeForStage(targetStage);
    const tier = getStageTier(targetStage);
    const hero = s.party[0];
    const stats = computeHeroStats(hero, s.equipped, false, s.skills.war_cry.level);
    const wave = createEnemyWaveForStage(targetStage, 0);
    const waveCfg = getStageWaveConfig(targetStage);
    playSfx(tier !== 'normal' ? 'boss_roar' : 'monster_cry', s.muted, biome.id);
    set({
      stage: targetStage,
      biome: biome.id,
      zoneName: biome.name,
      weather: s.weatherOverride ?? getWeatherForStage(targetStage),
      killsInStage: 0,
      wavesInStage: waveCfg.wavesInStage,
      isFarmingFallback: false,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      pendingEnemies: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemies: wave,
      enemy: getHudMainEnemy(wave) ?? wave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      heroComboStep: 0,
      lastEnemyHitComboDir: 1,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      party: [{ ...hero, hp: stats.maxHp }],
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      logs: pushLog(s.logs, 'system', `再次挑戰第 ${targetStage} 關！`),
    });
  },

  debugJumpStage: (targetStage) => {
    const s = get();
    const clamped = Math.max(1, targetStage);
    const nextBiome = getBiomeForStage(clamped);
    const nextWeather = getWeatherForStage(clamped);
    const hero = s.party[0];
    const stats = computeHeroStats(hero, s.equipped, false, s.skills.war_cry.level);
    const biomeChanged = nextBiome.id !== s.biome;
    const duration = biomeChanged ? 2.7 : 1.45;
    const targetWave = createEnemyWaveForStage(clamped, 0);
    const targetEnemy = getHudMainEnemy(targetWave) ?? targetWave[0];
    set({
      stage: s.stage,
      maxStageReached: Math.max(s.maxStageReached, clamped),
      biome: s.biome,
      zoneName: s.zoneName,
      weather: s.weather,
      pendingStage: clamped,
      pendingEnemy: targetEnemy,
      pendingEnemies: targetWave,
      pendingBiomeId: nextBiome.id,
      pendingBiomeName: nextBiome.name,
      pendingWeather: nextWeather,
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(clamped).wavesInStage,
      heroDebuffs: [],
      isFarmingFallback: false,
      bossTimer: 0,
      enemyAttackCount: 0,
      combatPhase: biomeChanged ? 'biome_transition' : 'walking',
      phaseTimer: duration,
      phaseDuration: duration,
      portalFlashed: false,
      defeatReason: null,
      defeatEnemyName: null,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      heroWindupRatio: 0,
      heroComboStep: 0,
      lastEnemyHitComboDir: 1,
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      party: [{ ...hero, hp: stats.maxHp }],
      heroAttackAcc: 0,
      enemyAttackAcc: 0,
      footstepAcc: 0,
      logs: pushLog(s.logs, 'system', `[預覽] 正傳送至第 ${clamped} 關（${nextBiome.name}）`),
    });
  },

  debugGrantResources: (gold, materials) => {
    set((s) => ({
      gold: s.gold + gold,
      materials: s.materials + materials,
      logs: pushLog(s.logs, 'system', `[預覽] 已發放 +${gold.toLocaleString()} 金幣、+${materials} 素材`),
    }));
  },

  debugSetWeather: (weatherOverride) => {
    set((s) => ({
      weatherOverride,
      weather: weatherOverride ?? getWeatherForStage(s.stage),
    }));
  },
});
