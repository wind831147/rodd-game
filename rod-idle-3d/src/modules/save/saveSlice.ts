import { DEFAULT_DISMANTLE_RARITIES, INITIAL_EQUIPPED, normalizeItem } from '../equipment/equipmentData';
import { INITIAL_HERO, computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import { createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { getHudMainEnemy } from '../combat/combatPack';
import { NO_RETREAT_MEMORY } from '../combat/retreatRule';
import { CAMPAIGN_MAX_STAGE, getBiomeForStage, getWeatherForStage, getZoneDisplayName } from '../world/worldData';
import { createFreshSkills } from '../skills/skillsData';
import { createFreshSkillSet, getAppliedSkillVariant } from '../skills/skillSets';
import { playSfx } from '../audio';
import { formatDuration, formatNum, pushLog } from '../../shared/format';
import type {
  EquipmentItem,
  GameSlice,
  OfflineSummary,
} from '../../shared/types';
import {
  MIN_OFFLINE_SECONDS,
  computeOfflineSummary,
  decodeSavePayload,
  previewOfflineClaim,
} from './saveData';
import { restoreProgress } from './loadState';
import { backupCurrentSave, buildSaveCode, readBackups, type BackupReason } from './saveBackup';

export interface SaveSlice {
  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;
  showTitleScreen: boolean;
  showSaveModal: boolean;
  hasExistingSave: boolean;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;
  campaignCap: number;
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
  importSaveCode: (code: string, reason?: BackupReason) => boolean;
  restoreBackup: (savedAt: number) => boolean;
}

export const createSaveSlice: GameSlice<SaveSlice> = (set, get) => ({
  lastSavedAt: Date.now(),
  offlineSummary: null,
  showTitleScreen: true,
  showSaveModal: false,
  hasExistingSave: false,
  clearedFinalBoss: false,
  showVictoryModal: false,
  campaignCap: CAMPAIGN_MAX_STAGE,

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
    s.cancelAutoRetreat();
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
    if (!backupCurrentSave(s, 'new_game')) return false;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('rod-idle-3d-save-v2');
      } catch {
        // ignore storage errors
      }
    }
    const freshHero = syncHeroBuild(INITIAL_HERO, 1);
    const freshWave = createEnemyWaveForStage(1, 0);
    set({
      stage: 1,
      maxStageReached: 1,
      isFarmingFallback: false,
      hpBeforeAttempt: null,
      biome: 'forest',
      zoneName: '翠綠森林',
      weather: getWeatherForStage(1),
      weatherOverride: null,
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(1).wavesInStage,
      bossTimer: 0,
      clearedFinalBoss: false,
      showVictoryModal: false,
      campaignCap: CAMPAIGN_MAX_STAGE,
      party: [freshHero],
      equipped: { ...INITIAL_EQUIPPED },
      inventory: [],
      salvageUndo: null,
      dismantleRarities: { ...DEFAULT_DISMANTLE_RARITIES },
      autoEquipStronger: false,
      focusBoss: false,
      skills: createFreshSkills(),
      learnedSkills: [],
      equippedSkillSlots: createFreshSkillSet().slots,
      skillSets: { mob: createFreshSkillSet(), boss: createFreshSkillSet() },
      autoCastSkills: true,
      warCryRemaining: 0,
      bulwarkRemaining: 0,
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
      defeatReport: null,
      autoRetreatAt: null,
      retreatMemory: NO_RETREAT_MEMORY,
      retreatNote: null,
      bossRecord: null,
      bossClearBanner: null,
      enemyTelegraphing: false,
      enemyNextIsSkill: false,
      enemyAttackCount: 0,
      activeEnemySkillName: null,
      activeEnemySkillAt: 0,
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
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
    return true;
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
    const updatedStats = computeHeroStats(
      updatedHeroBase,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
      [],
      getAppliedSkillVariant(s, 'war_cry'),
    );
    const updatedHero = {
      ...updatedHeroBase,
      // Still down: the way out of the defeat screen heals. A living hero there would load as if the fight went on
      hp: s.combatPhase === 'defeated' ? 0 : updatedStats.maxHp,
    };

    const claim = previewOfflineClaim(summary, s.inventory, s.equipped);
    playSfx(leveledUp ? 'level_up' : 'upgrade', s.muted, s.biome);

    const lootNote =
      claim.kept.length > 0
        ? `、裝備 ${claim.kept.length} 件`
        : '';
    const dismantleNote =
      claim.dismantledCount > 0
        ? `（自動分解 ${claim.dismantledCount} 件${claim.overflowCount > 0 ? `，其中 ${claim.overflowCount} 件因背包已滿` : ''}）`
        : '';

    set({
      party: [updatedHero],
      gold: s.gold + claim.totalGold,
      materials: s.materials + claim.totalMaterials,
      inventory: claim.inventory,
      offlineSummary: null,
      lastSavedAt: Date.now(),
      logs: pushLog(
        s.logs,
        'system',
        `🌙 領取 ${formatDuration(summary.elapsedSeconds)} 離線收益：💰+${formatNum(claim.totalGold)}、✨+${formatNum(summary.expEarned)}、💎+${formatNum(claim.totalMaterials)}${lootNote}${dismantleNote}`,
      ),
    });
    if (s.autoEquipStronger && claim.kept.length > 0) {
      get().autoEquipBest();
    }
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
      equippedSkillSlots: s.skillSets.mob.slots,
      dismantleRarities: s.dismantleRarities,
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

  exportSaveCode: () => buildSaveCode(get()),

  restoreBackup: (savedAt) => {
    const backup = readBackups().find((b) => b.savedAt === savedAt);
    // The replaced progress becomes the newest backup, so this can be taken back too
    if (!backup || !get().importSaveCode(backup.code, 'restore')) return false;
    if (backup.unclaimedSeconds > 0) {
      set({ lastSavedAt: Date.now() - backup.unclaimedSeconds * 1000 });
      get().checkOfflineProgress();
    }
    return true;
  },

  importSaveCode: (code, reason = 'import') => {
    const decoded = decodeSavePayload(code);
    if (!decoded) return false;

    const s = get();
    const eq = decoded.equipped ?? INITIAL_EQUIPPED;
    const normalizedEquipped = {
      weapon: normalizeItem(eq.weapon),
      armor: normalizeItem(eq.armor),
      accessory: normalizeItem(eq.accessory),
    };
    const { hasFallen: _, aligned: __, ...progress } = restoreProgress({ ...decoded, equipped: normalizedEquipped });
    const { stage } = progress;
    const biome = getBiomeForStage(stage);
    const importedWave = createEnemyWaveForStage(stage, 0);
    if (!backupCurrentSave(s, reason)) return false;
    playSfx('upgrade', s.muted, biome.id);
    set({
      biome: biome.id,
      zoneName: getZoneDisplayName(stage),
      weather: getWeatherForStage(stage),
      killsInStage: 0,
      wavesInStage: getStageWaveConfig(stage).wavesInStage,
      bossTimer: 0,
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
      bossRecord: null,
      enemies: importedWave,
      enemy: getHudMainEnemy(importedWave) ?? importedWave[0],
      heroDebuffs: [],
      enemyAttackCount: 0,
      heroActionLockRemaining: 0,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      footstepAcc: 0,
      ...progress,
      warCryRemaining: 0,
      bulwarkRemaining: 0,
      equipped: normalizedEquipped,
      inventory: (decoded.inventory ?? []).map((i: EquipmentItem) => normalizeItem(i)!),
      salvageUndo: null,
      dismantleRarities: decoded.dismantleRarities
        ? { ...DEFAULT_DISMANTLE_RARITIES, ...decoded.dismantleRarities }
        : { ...DEFAULT_DISMANTLE_RARITIES },
      autoEquipStronger: decoded.autoEquipStronger === true,
      focusBoss: decoded.focusBoss === true,
      gold: decoded.gold ?? 0,
      materials: decoded.materials ?? 0,
      offlineSummary: null,
      showVictoryModal: false,
      activeTab: null,
      hasExistingSave: true,
      logs: pushLog(s.logs, 'system', `${reason === 'restore' ? '已還原備份' : '存檔碼匯入成功'}！已回到第 ${stage} 關。`),
      lastSavedAt: Date.now(),
    });
    return true;
  },
});
