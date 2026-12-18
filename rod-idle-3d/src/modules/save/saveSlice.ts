import { INITIAL_EQUIPPED, normalizeItem } from '../equipment/equipmentData';
import { getExpToNextLevel } from '../hero/heroData';
import { createEnemyForStage } from '../enemies/enemyData';
import { getBiomeForStage, getWeatherForStage } from '../world/worldData';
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
  heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
  whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
  war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
};

export interface SaveSlice {
  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;
  dismissOfflineSummary: () => void;
  dismissVictoryModal: () => void;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => boolean;
}

export const createSaveSlice: GameSlice<SaveSlice> = (set, get) => ({
  lastSavedAt: Date.now(),
  offlineSummary: null,
  clearedFinalBoss: false,
  showVictoryModal: false,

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
      gold: decoded.gold ?? 0,
      materials: decoded.materials ?? 0,
      clearedFinalBoss: Boolean(decoded.clearedFinalBoss),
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
  state.footstepAcc = 0;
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
    state.offlineSummary = summary;
  }
  state.lastSavedAt = Date.now();
}
