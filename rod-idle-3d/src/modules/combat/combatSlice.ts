import type {
  ActiveEnemy,
  BattleLogEntry,
  BiomeId,
  BossClearBanner,
  CombatPhase,
  CombatVfxEvent,
  DefeatReason,
  DefeatReport,
  FloatingDamage,
  GameSlice,
  GameState,
  HeroDebuffRuntime,
  LogCategory,
  NavTab,
  PendingEnemyHit,
  PendingSkillHit,
  RetreatMemory,
  RetreatNote,
  SkillId,
  WeatherType,
} from '../../shared/types';
import { pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import { createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { getBiomeForStage, getStageTier, getWeatherForStage, getZoneDisplayName } from '../world/worldData';
import { syncSkillSet } from '../skills/skillSets';
import { playSfx } from '../audio';
import { getHudMainEnemy } from './combatPack';
import { getRetreatStage } from './defeatReport';
import { leaveFight, retryFight, startFreshFight } from './freshFight';
import { NO_RETREAT_MEMORY, getHomeStage } from './retreatRule';
import { getHpRatio, isAlreadyThere, isFarmStage } from './stageArrival';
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
  hpBeforeAttempt: number | null;
  bossTimer: number;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;

  gold: number;
  materials: number;
  speed: 1 | 2 | 3;
  muted: boolean;
  focusBoss: boolean;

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
  defeatReport: DefeatReport | null;
  bossRecord: GameState['bossRecord'];
  autoRetreatAt: number | null;
  retreatMemory: RetreatMemory;
  retreatNote: RetreatNote | null;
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
  /** Stops the countdown of a lost attempt, for this defeat only */
  cancelAutoRetreat: () => void;
  dismissRetreatNote: () => void;
  setTab: (tab: NavTab | null) => void;
  setLogFilter: (filter: 'all' | LogCategory) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  toggleFocusBoss: () => void;
  debugJumpStage: (targetStage: number) => void;
  debugGrantResources: (gold: number, materials: number) => void;
  debugSetWeather: (weather: WeatherType | null) => void;
}

/**
 * Choosing the stage the hero is in changes nothing (V7.21): a restart would heal and skip the pause.
 * Only a farm flag that does not fit the stage is put right, e.g. after a reload.
 */
function stayInStage(s: GameState): Partial<GameState> {
  const isFarming = isFarmStage(s, s.stage);
  return isFarming === s.isFarmingFallback ? {} : { isFarmingFallback: isFarming };
}

/**
 * A real attempt at the furthest stage: winning opens the next one. Shared by the red challenge button
 * and the stage picker.
 */
function challengeFurthestStage(s: GameState): Partial<GameState> {
  const stage = s.maxStageReached;
  if (isAlreadyThere(s, stage)) return stayInStage(s);
  const isBoss = getStageTier(stage) !== 'normal';
  playSfx(isBoss ? 'boss_roar' : 'monster_cry', s.muted, getBiomeForStage(stage).id);
  return {
    ...startFreshFight(s, stage, s.stage === stage ? retryFight : leaveFight),
    isFarmingFallback: false,
    // Losing this attempt leads back to the stage the hero farmed before it
    retreatMemory: { ...NO_RETREAT_MEMORY, homeStage: getHomeStage(s) },
    // Full HP is lent for this attempt: see getStageArrival
    hpBeforeAttempt: s.combatPhase === 'defeated' ? null : getHpRatio(s),
    logs: pushLog(s.logs, 'system', `再次挑戰第 ${stage} 關！`),
  };
}

export const createCombatSlice: GameSlice<CombatSlice> = (set, get) => ({
  stage: 1,
  maxStageReached: 1,
  hpBeforeAttempt: null,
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
  focusBoss: false,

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
  defeatReport: null,
  autoRetreatAt: null,
  retreatMemory: NO_RETREAT_MEMORY,
  retreatNote: null,
  bossRecord: null,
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

  toggleFocusBoss: () => {
    playSfx('button', get().muted, get().biome);
    set((s) => ({ focusBoss: !s.focusBoss, lastSavedAt: Date.now() }));
  },

  stepSimulation: (deltaSec) => {
    stepCombatSimulation(set, get, deltaSec);
  },

  retreatToSafeFarm: () => {
    const s = get();
    const safeStage = getRetreatStage(s);
    playSfx('button', s.muted, getBiomeForStage(safeStage).id);
    set({
      ...startFreshFight(s, safeStage, leaveFight),
      isFarmingFallback: true,
      logs: pushLog(s.logs, 'system', `已退回第 ${safeStage} 關農怪！這裡也可能倒下；強化完可隨時再次挑戰。`),
    });
  },

  selectFarmMapStage: (targetStage) => {
    const s = get();
    const clamped = Math.max(1, Math.min(s.maxStageReached, Math.floor(targetStage)));
    // The furthest stage is always a real attempt (V7.20): farming it would never open the next one
    if (clamped === s.maxStageReached) {
      set(challengeFurthestStage(s));
      return;
    }
    if (isAlreadyThere(s, clamped)) {
      set(stayInStage(s));
      return;
    }
    const biome = getBiomeForStage(clamped);
    playSfx('button', s.muted, biome.id);
    set({
      ...startFreshFight(s, clamped, leaveFight),
      isFarmingFallback: true,
      logs: pushLog(
        s.logs,
        'system',
        `🗺️ 已切換至【${biome.name}】第 ${clamped} 關${getStageTier(clamped) === 'normal' ? '農怪' : '的 Boss'}！隨時可點擊「挑戰」重返最高關卡。`,
      ),
    });
  },

  retryCurrentStage: () => {
    const s = get();
    if (isAlreadyThere(s, s.stage)) {
      set(stayInStage(s));
      return;
    }
    const isBoss = getStageTier(s.stage) !== 'normal';
    playSfx(isBoss ? 'boss_roar' : 'monster_cry', s.muted, s.biome);
    set({
      ...startFreshFight(s, s.stage, retryFight),
      // Losing while farming and trying again is still farming; the red button leads back up
      isFarmingFallback: s.isFarmingFallback && s.stage < s.maxStageReached,
      retreatMemory: { ...NO_RETREAT_MEMORY, homeStage: s.isFarmingFallback ? null : getHomeStage(s) },
      logs: pushLog(s.logs, 'system', `滿血復活！重新挑戰第 ${s.stage} 關！`),
    });
  },

  cancelAutoRetreat: () => {
    const { autoRetreatAt, isFarmingFallback } = get();
    // Too late once the time is up: the next step leaves, e.g. when the tab was hidden meanwhile
    if (autoRetreatAt === null || isFarmingFallback || performance.now() >= autoRetreatAt) return;
    set({ autoRetreatAt: null });
  },

  dismissRetreatNote: () => set({ retreatNote: null }),

  retryBoss: () => {
    set(challengeFurthestStage(get()));
  },

  debugJumpStage: (targetStage) => {
    const s = get();
    const clamped = Math.max(1, targetStage);
    const nextBiome = getBiomeForStage(clamped);
    const nextWeather = getWeatherForStage(clamped);
    const hero = syncHeroBuild(s.party[0], clamped);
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
      pendingBiomeName: getZoneDisplayName(clamped),
      pendingWeather: nextWeather,
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(clamped).wavesInStage,
      heroDebuffs: [],
      isFarmingFallback: false,
      hpBeforeAttempt: null,
      bossTimer: 0,
      enemyAttackCount: 0,
      combatPhase: biomeChanged ? 'biome_transition' : 'walking',
      phaseTimer: duration,
      phaseDuration: duration,
      portalFlashed: false,
      defeatReason: null,
      defeatEnemyName: null,
      defeatReport: null,
      autoRetreatAt: null,
      retreatMemory: NO_RETREAT_MEMORY,
      retreatNote: null,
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
      ...syncSkillSet(s.skills, s.skillSets, hero.builds, clamped),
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
