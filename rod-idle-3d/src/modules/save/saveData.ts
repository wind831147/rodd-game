import { createEnemyForStage } from '../enemies/enemyData';
import {
  DEFAULT_DISMANTLE_RARITIES,
  RARITY_META,
  createEquipmentItem,
  getItemDismantleReward,
} from '../equipment/equipmentData';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { isSkillUnlocked } from '../skills/skillsData';
import { getBiomeForStage } from '../world/worldData';
import type {
  EquipSlot,
  EquipmentItem,
  HeroState,
  OfflineRatePreview,
  OfflineSummary,
  Rarity,
  SkillId,
  SkillRuntime,
} from '../../shared/types';

export const MIN_OFFLINE_SECONDS = 60;
export const MAX_OFFLINE_SECONDS = 86400; // 24 hours
export const OFFLINE_EFFICIENCY = 0.45;
export const MAX_OFFLINE_KEPT_ITEMS = 12;
export const INVENTORY_CAPACITY = 40;

const NORMAL_DROP_CHANCE = 0.18;
const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];

export interface SavePayload {
  stage: number;
  maxStageReached?: number;
  party: HeroState[];
  equipped?: Record<EquipSlot, EquipmentItem | null>;
  inventory?: EquipmentItem[];
  dismantleRarities?: Record<Rarity, boolean>;
  skills?: Record<SkillId, SkillRuntime>;
  learnedSkills?: SkillId[];
  equippedSkillSlots?: (SkillId | null)[];
  gold?: number;
  materials?: number;
  clearedFinalBoss?: boolean;
  lastSavedAt?: number;
}

export interface OfflineCalcContext {
  stage: number;
  hero: HeroState;
  equipped: Record<EquipSlot, EquipmentItem | null>;
  equippedSkillSlots?: (SkillId | null)[];
  dismantleRarities?: Record<Rarity, boolean>;
  inventoryCount?: number;
}

export function getSafeOfflineFarmStage(stage: number): number {
  const safe = Math.max(1, Math.floor(stage));
  // Boss stages (every 10th) safely fall back to the preceding normal-mob stage
  if (safe > 1 && safe % 10 === 0) {
    return safe - 1;
  }
  return safe;
}

function estimateSecondsPerKill(context: OfflineCalcContext, farmStage: number): {
  secondsPerKill: number;
  goldPerKill: number;
  expPerKill: number;
} {
  const refEnemy = createEnemyForStage(farmStage, 0);
  const stats = computeHeroStats(context.hero, context.equipped, false, 1);
  const avgCritMult = 1 + stats.critRate * (stats.critDmg - 1);

  const activeSkills = (context.equippedSkillSlots ?? []).filter(
    (id): id is SkillId => id !== null && isSkillUnlocked(id, context.hero.level),
  ).length;
  const skillDpsMult = 1 + Math.min(3, activeSkills) * 0.12;

  const effectiveDps = Math.max(1, stats.atk * stats.aspd * avgCritMult * skillDpsMult);
  // Include 0.55s respawn pause + small stage walk overhead
  const rawSecPerKill = refEnemy.maxHp / effectiveDps + 0.85;
  const secondsPerKill = Math.max(2.2, Math.min(22, rawSecPerKill));

  return {
    secondsPerKill,
    goldPerKill: refEnemy.goldReward,
    expPerKill: refEnemy.expReward,
  };
}

export function computeOfflineRatePreview(context: OfflineCalcContext): OfflineRatePreview {
  const farmStage = getSafeOfflineFarmStage(context.stage);
  const { secondsPerKill, goldPerKill, expPerKill } = estimateSecondsPerKill(context, farmStage);
  const effectiveKillsPerMin = (60 / secondsPerKill) * OFFLINE_EFFICIENCY;

  return {
    farmStage,
    secondsPerKill: Math.round(secondsPerKill * 10) / 10,
    goldPerMinute: Math.max(1, Math.round(effectiveKillsPerMin * goldPerKill)),
    expPerMinute: Math.max(1, Math.round(effectiveKillsPerMin * expPerKill)),
    materialsPerHour: Math.max(1, Math.round(effectiveKillsPerMin * 60 * 0.12)),
  };
}

function rollNormalDropRarity(): Rarity {
  const r = Math.random();
  if (r < 0.02) return 'legendary';
  if (r < 0.12) return 'epic';
  if (r < 0.42) return 'rare';
  return 'common';
}

function getDismantleRewardForRarity(rarity: Rarity, stageFound: number): { gold: number; mat: number } {
  const meta = RARITY_META[rarity];
  const stageScale = Math.pow(1.046, Math.max(0, stageFound - 1));
  return {
    gold: Math.max(meta.dismantleGold, Math.round(meta.dismantleGold * stageScale)),
    mat: meta.dismantleMat,
  };
}

export function computeOfflineSummary(
  elapsedSeconds: number,
  context: OfflineCalcContext,
): OfflineSummary {
  const clampedSeconds = Math.max(0, Math.min(MAX_OFFLINE_SECONDS, Math.floor(elapsedSeconds)));
  const farmStage = getSafeOfflineFarmStage(context.stage);
  const { secondsPerKill, goldPerKill, expPerKill } = estimateSecondsPerKill(context, farmStage);

  const killsEstimated = Math.floor((clampedSeconds / secondsPerKill) * OFFLINE_EFFICIENCY);
  const goldEarned = Math.round(killsEstimated * goldPerKill);
  const expEarned = Math.round(killsEstimated * expPerKill);
  const materialsEarned = Math.floor(killsEstimated * 0.12);

  // Preview level-ups without mutating hero state
  let simLevel = context.hero.level;
  let simExp = context.hero.exp + expEarned;
  let levelsGained = 0;
  while (simExp >= getExpToNextLevel(simLevel)) {
    simExp -= getExpToNextLevel(simLevel);
    simLevel += 1;
    levelsGained += 1;
  }

  const dismantleFilter = context.dismantleRarities
    ? { ...DEFAULT_DISMANTLE_RARITIES, ...context.dismantleRarities }
    : DEFAULT_DISMANTLE_RARITIES;
  const biomeId = getBiomeForStage(farmStage).id;
  const currentInvCount = Math.max(0, context.inventoryCount ?? 0);
  const keepLimit = Math.min(
    MAX_OFFLINE_KEPT_ITEMS,
    Math.max(0, INVENTORY_CAPACITY - currentInvCount),
  );

  const candidates: EquipmentItem[] = [];
  let dismantledCount = 0;
  let dismantleGold = 0;
  let dismantleMaterials = 0;

  for (let i = 0; i < killsEstimated; i += 1) {
    if (Math.random() > NORMAL_DROP_CHANCE) continue;
    const rarity = rollNormalDropRarity();
    const slot = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
    const curEquipped = context.equipped[slot];
    if (dismantleFilter[rarity] && curEquipped) {
      const candidate = createEquipmentItem(farmStage, biomeId, slot, rarity);
      if (candidate.powerScore > curEquipped.powerScore) {
        candidates.push(candidate);
      } else {
        const reward = getDismantleRewardForRarity(rarity, farmStage);
        dismantledCount += 1;
        dismantleGold += reward.gold;
        dismantleMaterials += reward.mat;
      }
    } else {
      candidates.push(createEquipmentItem(farmStage, biomeId, slot, rarity));
    }
  }

  candidates.sort((a, b) => b.powerScore - a.powerScore);
  const keptItems = candidates.slice(0, keepLimit);
  for (let i = keepLimit; i < candidates.length; i += 1) {
    const reward = getItemDismantleReward(candidates[i]);
    dismantledCount += 1;
    dismantleGold += reward.gold;
    dismantleMaterials += reward.mat;
  }

  return {
    elapsedSeconds: clampedSeconds,
    farmStage,
    goldEarned,
    expEarned,
    materialsEarned,
    killsEstimated,
    levelsGained,
    keptItems,
    dismantledCount,
    dismantleGold,
    dismantleMaterials,
  };
}

export function encodeSavePayload(payload: SavePayload): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function decodeSavePayload(code: string): SavePayload | null {
  try {
    const decoded = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (!decoded || typeof decoded.stage !== 'number' || !Array.isArray(decoded.party)) {
      return null;
    }
    return decoded as SavePayload;
  } catch {
    return null;
  }
}
