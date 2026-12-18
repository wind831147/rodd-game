import { DEFAULT_DISMANTLE_RARITIES, INITIAL_EQUIPPED, normalizeItem } from '../equipment/equipmentData';
import { INITIAL_HERO, getExpToNextLevel } from '../hero/heroData';
import { createEnemyForStage } from '../enemies/enemyData';
import { getBiomeForStage, getWeatherForStage } from '../world/worldData';
import { INITIAL_SKILLS, normalizeEquippedSkillSlots } from '../skills/skillsData';
import { playSfx } from '../audio';
import { pushLog } from '../../shared/format';
import type {
  EquipmentItem,
  GameSlice,
  GameState,
  OfflineSummary,
  SkillId,
  SkillRuntime,
} from '../../shared/types';
import { computeOfflineSummary, decodeSavePayload, encodeSavePayload } from './saveData';

const FALLBACK_SKILLS: Record<SkillId, SkillRuntime> = {
  heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
  whirlwind: { ...INITIAL_SKILLS.whirlwind },
  war_cry: { ...INITIAL_SKILLS.war_cry },
};

export interface SaveSlice {
  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;
  showTitleScreen: boolean;
  hasExistingSave: boolean;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;
  startGameFromTitle: () => void;
  resetNewGame: () => void;
  dismissOfflineSummary: () => void;
  dismissVictoryModal: () => void;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => boolean;
}

export const createSaveSlice: GameSlice<SaveSlice> = (set, get) => ({
  lastSavedAt: Date.now(),
  offlineSummary: null,
  showTitleScreen: true,
  hasExistingSave: false,
  clearedFinalBoss: false,
  showVictoryModal: false,

  startGameFromTitle: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    set({ showTitleScreen: false });
  },

  resetNewGame: () => {
    const s = get();
    playSfx('button', s.muted, 'forest');
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('rod-idle-3d-save-v2');
      } catch {
        // ignore storage errors
      }
    }
    const freshHero = {
      ...INITIAL_HERO,
      upgrades: { ...INITIAL_HERO.upgrades },
    };
    set({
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
      party: [freshHero],
      equipped: { ...INITIAL_EQUIPPED },
      inventory: [],
      dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES },
      skills: {
        heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
        whirlwind: { ...INITIAL_SKILLS.whirlwind },
        war_cry: { ...INITIAL_SKILLS.war_cry },
      },
      equippedSkillSlots: [null, null, null],
      autoCastSkills: true,
      warCryRemaining: 0,
      gold: 0,
      materials: 0,
      speed: 1,
      activeTab: null,
      enemy: createEnemyForStage(1, 0),
      combatPhase: 'fighting',
      phaseTimer: 0,
      phaseDuration: 1,
      portalFlashed: false,
      pendingStage: null,
      pendingEnemy: null,
      pendingBiomeId: null,
      pendingBiomeName: null,
      pendingWeather: null,
      defeatReason: null,
      defeatEnemyName: null,
      bossClearBanner: null,
      enemyTelegraphing: false,
      enemyNextIsSkill: false,
      enemyAttackCount: 0,
      activeEnemySkillName: null,
      activeEnemySkillAt: 0,
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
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
      offlineSummary: null,
      hasExistingSave: false,
      showTitleScreen: false,
      lastSavedAt: Date.now(),
      logs: [
        {
          id: 0,
          category: 'system',
          message: '全新冒險展開！Lv.1 大劍戰士羅德手持木劍踏上翠綠森林，升級即可逐步習得技能。',
        },
      ],
    });
  },

  dismissOfflineSummary: () => set({ offlineSummary: null }),
  dismissVictoryModal: () => set({ showVictoryModal: false }),

  exportSaveCode: () => {
    const s = get();
    return encodeSavePayload({
      stage: s.stage,
      maxStageReached: s.maxStageReached,
      party: s.party,
      equipped: s.equipped,
      inventory: s.inventory,
      skills: s.skills,
      gold: s.gold,
      materials: s.materials,
      clearedFinalBoss: s.clearedFinalBoss,
      lastSavedAt: Date.now(),
    });
  },

  importSaveCode: (code) => {
    const decoded = decodeSavePayload(code);
    if (!decoded) return false;

    const biome = getBiomeForStage(decoded.stage);
    const eq = decoded.equipped ?? INITIAL_EQUIPPED;
    const heroLv = decoded.party?.[0]?.level ?? 1;
    set({
      stage: decoded.stage,
      maxStageReached: decoded.maxStageReached ?? decoded.stage,
      biome: biome.id,
      zoneName: biome.name,
      weather: getWeatherForStage(decoded.stage),
      killsInStage: 0,
      isFarmingFallback: false,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemy: createEnemyForStage(decoded.stage, 0),
      enemyAttackCount: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      footstepAcc: 0,
      party: decoded.party,
      equipped: {
        weapon: normalizeItem(eq.weapon),
        armor: normalizeItem(eq.armor),
        accessory: normalizeItem(eq.accessory),
      },
      inventory: (decoded.inventory ?? []).map((i: EquipmentItem) => normalizeItem(i)!),
      skills: decoded.skills ?? {
        heavy_cleave: { ...FALLBACK_SKILLS.heavy_cleave },
        whirlwind: { ...FALLBACK_SKILLS.whirlwind },
        war_cry: { ...FALLBACK_SKILLS.war_cry },
      },
      equippedSkillSlots: normalizeEquippedSkillSlots(undefined, heroLv),
      gold: decoded.gold ?? 0,
      materials: decoded.materials ?? 0,
      clearedFinalBoss: Boolean(decoded.clearedFinalBoss),
      hasExistingSave: true,
      logs: pushLog(get().logs, 'system', `存檔碼匯入成功！已回到第 ${decoded.stage} 關。`),
      lastSavedAt: Date.now(),
    });
    return true;
  },
});

export function rehydrateGameState(state: GameState | undefined): void {
  if (!state) return;
  const biome = getBiomeForStage(state.stage);
  state.biome = biome.id;
  state.zoneName = biome.name;
  state.weather = getWeatherForStage(state.stage);
  state.enemy = createEnemyForStage(state.stage, 0);
  state.bossTimer = 0;
  state.combatPhase = 'fighting';
  state.pendingEnemy = null;
  state.heroActionLockRemaining = 0;
  state.pendingSkillHits = [];
  state.footstepAcc = 0;
  state.showTitleScreen = true;
  state.hasExistingSave = true;

  const heroLevel = state.party?.[0]?.level ?? 1;
  state.equippedSkillSlots = normalizeEquippedSkillSlots(state.equippedSkillSlots, heroLevel);
  state.dismantleRarities = state.dismantleRarities
    ? { ...DEFAULT_DISMANTLE_RARITIES, ...state.dismantleRarities }
    : { ...DEFAULT_DISMANTLE_RARITIES };

  state.equipped = {
    weapon: normalizeItem(state.equipped.weapon),
    armor: normalizeItem(state.equipped.armor),
    accessory: normalizeItem(state.equipped.accessory),
  };
  state.inventory = state.inventory.map((i) => normalizeItem(i)!);

  const elapsed = Math.floor((Date.now() - (state.lastSavedAt || Date.now())) / 1000);
  if (elapsed >= 60) {
    const summary = computeOfflineSummary(elapsed, state.stage);
    state.gold += summary.goldEarned;
    state.materials += summary.materialsEarned;
    let nextLevel = state.party[0].level;
    let nextExp = state.party[0].exp + summary.expEarned;
    while (nextExp >= getExpToNextLevel(nextLevel)) {
      nextExp -= getExpToNextLevel(nextLevel);
      nextLevel += 1;
    }
    state.party[0].level = nextLevel;
    state.party[0].exp = nextExp;
    state.equippedSkillSlots = normalizeEquippedSkillSlots(state.equippedSkillSlots, nextLevel);
    state.offlineSummary = summary;
  }
  state.lastSavedAt = Date.now();
}
