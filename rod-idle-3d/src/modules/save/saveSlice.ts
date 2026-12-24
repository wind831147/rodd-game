import { DEFAULT_DISMANTLE_RARITIES, INITIAL_EQUIPPED, normalizeItem } from '../equipment/equipmentData';
import { INITIAL_HERO, computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { createEnemyWaveForStage, getStageWaveConfig } from '../enemies/enemyData';
import { getHudMainEnemy } from '../combat/combatPack';
import { getBiomeForStage, getWeatherForStage } from '../world/worldData';
import {
  INITIAL_SKILLS,
  normalizeEquippedSkillSlots,
  normalizeLearnedSkills,
} from '../skills/skillsData';
import { playSfx } from '../audio';
import { formatDuration, formatNum, pushLog } from '../../shared/format';
import type {
  EquipmentItem,
  GameSlice,
  GameState,
  OfflineSummary,
  SkillId,
  SkillRuntime,
} from '../../shared/types';
import {
  INVENTORY_CAPACITY,
  MIN_OFFLINE_SECONDS,
  computeOfflineSummary,
  decodeSavePayload,
  encodeSavePayload,
} from './saveData';

const FALLBACK_SKILLS: Record<SkillId, SkillRuntime> = {
  heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
  whirlwind: { ...INITIAL_SKILLS.whirlwind },
  war_cry: { ...INITIAL_SKILLS.war_cry },
};

function clampPartyHpToRecomputedMax(
  party: GameState['party'],
  equipped: GameState['equipped'],
  warCryLevel: number,
): GameState['party'] {
  if (!party?.[0]) return party;
  const hero = party[0];
  const recomputed = computeHeroStats(hero, equipped, false, warCryLevel);
  const nextHp = hero.hp > 0 ? Math.max(1, Math.min(hero.hp, recomputed.maxHp)) : 0;
  return [{ ...hero, hp: nextHp }, ...party.slice(1)];
}

export interface SaveSlice {
  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;
  showTitleScreen: boolean;
  showSaveModal: boolean;
  hasExistingSave: boolean;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;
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
}

export const createSaveSlice: GameSlice<SaveSlice> = (set, get) => ({
  lastSavedAt: Date.now(),
  offlineSummary: null,
  showTitleScreen: true,
  showSaveModal: false,
  hasExistingSave: false,
  clearedFinalBoss: false,
  showVictoryModal: false,

  startGameFromTitle: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    set({
      showTitleScreen: false,
      showSaveModal: false,
      lastSavedAt: s.offlineSummary ? s.lastSavedAt : Date.now(),
    });
  },

  returnToTitle: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    set({
      showTitleScreen: true,
      showSaveModal: false,
      activeTab: null,
      hasExistingSave: true,
      lastSavedAt: Date.now(),
    });
  },

  openSaveModal: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    set({ showSaveModal: true });
  },

  closeSaveModal: () => {
    const s = get();
    playSfx('button', s.muted, s.biome);
    set({ showSaveModal: false });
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
    const freshWave = createEnemyWaveForStage(1, 0);
    set({
      stage: 1,
      maxStageReached: 1,
      biome: 'forest',
      zoneName: '翠綠森林',
      weather: getWeatherForStage(1),
      weatherOverride: null,
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(1).wavesInStage,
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
      learnedSkills: [],
      equippedSkillSlots: [null, null, null],
      autoCastSkills: true,
      warCryRemaining: 0,
      gold: 0,
      materials: 0,
      speed: 1,
      activeTab: null,
      enemies: freshWave,
      enemy: freshWave[0],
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
      showSaveModal: false,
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

  claimOfflineSummary: () => {
    const s = get();
    const summary = s.offlineSummary;
    if (!summary) return;

    const hero = s.party[0];
    let nextLevel = hero.level;
    let nextExp = hero.exp + summary.expEarned;
    while (nextExp >= getExpToNextLevel(nextLevel)) {
      nextExp -= getExpToNextLevel(nextLevel);
      nextLevel += 1;
    }

    const leveledUp = nextLevel > hero.level;
    const updatedHeroBase = { ...hero, level: nextLevel, exp: nextExp };
    const updatedStats = computeHeroStats(updatedHeroBase, s.equipped, s.warCryRemaining > 0, s.skills.war_cry.level);
    const updatedHero = {
      ...updatedHeroBase,
      hp: updatedStats.maxHp,
    };

    const totalGold = summary.goldEarned + summary.dismantleGold;
    const totalMat = summary.materialsEarned + summary.dismantleMaterials;
    const nextInventory = [...summary.keptItems, ...s.inventory].slice(0, INVENTORY_CAPACITY);
    const nextLearned = normalizeLearnedSkills(
      s.learnedSkills,
      s.equippedSkillSlots,
      s.skills,
      nextLevel,
    );
    const nextSlots = normalizeEquippedSkillSlots(s.equippedSkillSlots, nextLevel, nextLearned);

    playSfx(leveledUp ? 'level_up' : 'upgrade', s.muted, s.biome);

    const lootNote =
      summary.keptItems.length > 0
        ? `、裝備 ${summary.keptItems.length} 件`
        : '';
    const dismantleNote =
      summary.dismantledCount > 0 ? `（自動分解 ${summary.dismantledCount} 件）` : '';

    set({
      party: [updatedHero],
      gold: s.gold + totalGold,
      materials: s.materials + totalMat,
      inventory: nextInventory,
      learnedSkills: nextLearned,
      equippedSkillSlots: nextSlots,
      offlineSummary: null,
      lastSavedAt: Date.now(),
      logs: pushLog(
        s.logs,
        'system',
        `🌙 領取 ${formatDuration(summary.elapsedSeconds)} 離線收益：💰+${formatNum(totalGold)}、✨+${formatNum(summary.expEarned)}、💎+${formatNum(totalMat)}${lootNote}${dismantleNote}`,
      ),
    });
  },

  checkOfflineProgress: () => {
    const s = get();
    if (s.offlineSummary !== null || !s.party[0]) return;
    const elapsed = Math.floor((Date.now() - (s.lastSavedAt || Date.now())) / 1000);
    if (elapsed < MIN_OFFLINE_SECONDS) return;

    const summary = computeOfflineSummary(elapsed, {
      stage: s.stage,
      hero: s.party[0],
      equipped: s.equipped,
      equippedSkillSlots: s.equippedSkillSlots,
      dismantleRarities: s.dismantleRarities,
      inventoryCount: s.inventory.length,
    });
    if (summary.killsEstimated <= 0) return;

    set({ offlineSummary: summary });
  },

  touchLastSavedAt: () => {
    const s = get();
    if (s.offlineSummary !== null || s.showTitleScreen) return;
    set({ lastSavedAt: Date.now() });
  },

  dismissVictoryModal: () => set({ showVictoryModal: false }),

  exportSaveCode: () => {
    const s = get();
    return encodeSavePayload({
      stage: s.stage,
      maxStageReached: s.maxStageReached,
      party: s.party,
      equipped: s.equipped,
      inventory: s.inventory,
      dismantleRarities: s.dismantleRarities,
      skills: s.skills,
      learnedSkills: s.learnedSkills,
      equippedSkillSlots: s.equippedSkillSlots,
      gold: s.gold,
      materials: s.materials,
      clearedFinalBoss: s.clearedFinalBoss,
      lastSavedAt: Date.now(),
    });
  },

  importSaveCode: (code) => {
    const decoded = decodeSavePayload(code);
    if (!decoded) return false;

    const s = get();
    const biome = getBiomeForStage(decoded.stage);
    const eq = decoded.equipped ?? INITIAL_EQUIPPED;
    const normalizedEquipped = {
      weapon: normalizeItem(eq.weapon),
      armor: normalizeItem(eq.armor),
      accessory: normalizeItem(eq.accessory),
    };
    const nextSkills = decoded.skills ?? {
      heavy_cleave: { ...FALLBACK_SKILLS.heavy_cleave },
      whirlwind: { ...FALLBACK_SKILLS.whirlwind },
      war_cry: { ...FALLBACK_SKILLS.war_cry },
    };
    const clampedParty = clampPartyHpToRecomputedMax(
      decoded.party,
      normalizedEquipped,
      nextSkills.war_cry?.level ?? 1,
    );
    const heroLv = clampedParty?.[0]?.level ?? 1;
    const nextLearned = normalizeLearnedSkills(
      decoded.learnedSkills,
      decoded.equippedSkillSlots,
      nextSkills,
      heroLv,
    );
    const importedWave = createEnemyWaveForStage(decoded.stage, 0);
    playSfx('upgrade', s.muted, biome.id);
    set({
      stage: decoded.stage,
      maxStageReached: decoded.maxStageReached ?? decoded.stage,
      biome: biome.id,
      zoneName: biome.name,
      weather: getWeatherForStage(decoded.stage),
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(decoded.stage).wavesInStage,
      isFarmingFallback: false,
      bossTimer: 0,
      combatPhase: 'fighting',
      pendingEnemy: null,
      pendingEnemies: null,
      defeatReason: null,
      defeatEnemyName: null,
      enemies: importedWave,
      enemy: getHudMainEnemy(importedWave) ?? importedWave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      footstepAcc: 0,
      party: clampedParty,
      equipped: normalizedEquipped,
      inventory: (decoded.inventory ?? []).map((i: EquipmentItem) => normalizeItem(i)!),
      dismantleRarities: decoded.dismantleRarities
        ? { ...DEFAULT_DISMANTLE_RARITIES, ...decoded.dismantleRarities }
        : { ...DEFAULT_DISMANTLE_RARITIES },
      skills: nextSkills,
      learnedSkills: nextLearned,
      equippedSkillSlots: normalizeEquippedSkillSlots(
        decoded.equippedSkillSlots,
        heroLv,
        nextLearned,
      ),
      gold: decoded.gold ?? 0,
      materials: decoded.materials ?? 0,
      clearedFinalBoss: Boolean(decoded.clearedFinalBoss),
      offlineSummary: null,
      showVictoryModal: false,
      activeTab: null,
      hasExistingSave: true,
      logs: pushLog(s.logs, 'system', `存檔碼匯入成功！已回到第 ${decoded.stage} 關。`),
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
  const waveCfg = getStageWaveConfig(state.stage);
  state.wavesInStage = waveCfg.wavesInStage;
  state.killsInStage = Math.max(0, Math.min(waveCfg.wavesInStage - 1, Math.floor(state.killsInStage ?? 0)));
  const rehydratedWave = createEnemyWaveForStage(state.stage, state.killsInStage);
  state.enemies = rehydratedWave;
  state.enemy = getHudMainEnemy(rehydratedWave) ?? rehydratedWave[0];
  state.heroDebuffs = [];
  state.bossTimer = 0;
  state.combatPhase = 'fighting';
  state.pendingEnemy = null;
  state.pendingEnemies = null;
  state.heroActionLockRemaining = 0;
  state.pendingSkillHits = [];
  state.footstepAcc = 0;
  state.showTitleScreen = true;
  state.hasExistingSave = true;

  const heroLevel = state.party?.[0]?.level ?? 1;
  state.learnedSkills = normalizeLearnedSkills(
    state.learnedSkills,
    state.equippedSkillSlots,
    state.skills,
    heroLevel,
  );
  state.equippedSkillSlots = normalizeEquippedSkillSlots(
    state.equippedSkillSlots,
    heroLevel,
    state.learnedSkills,
  );
  state.dismantleRarities = state.dismantleRarities
    ? { ...DEFAULT_DISMANTLE_RARITIES, ...state.dismantleRarities }
    : { ...DEFAULT_DISMANTLE_RARITIES };

  state.equipped = {
    weapon: normalizeItem(state.equipped.weapon),
    armor: normalizeItem(state.equipped.armor),
    accessory: normalizeItem(state.equipped.accessory),
  };
  state.inventory = state.inventory.map((i) => normalizeItem(i)!);
  state.party = clampPartyHpToRecomputedMax(
    state.party,
    state.equipped,
    state.skills?.war_cry?.level ?? 1,
  );

  const elapsed = Math.floor((Date.now() - (state.lastSavedAt || Date.now())) / 1000);
  if (elapsed >= MIN_OFFLINE_SECONDS && state.party?.[0]) {
    const summary = computeOfflineSummary(elapsed, {
      stage: state.stage,
      hero: state.party[0],
      equipped: state.equipped,
      equippedSkillSlots: state.equippedSkillSlots,
      dismantleRarities: state.dismantleRarities,
      inventoryCount: state.inventory.length,
    });
    if (summary.killsEstimated > 0) {
      // Keep rewards pending until the user clicks Claim; preserve lastSavedAt until claimed
      state.offlineSummary = summary;
      return;
    }
  }
  state.lastSavedAt = Date.now();
}
