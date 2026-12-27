import { createEnemyForStage } from '../enemies/enemyData';
import {
  DEFAULT_DISMANTLE_RARITIES,
  RARITY_META,
  createEquipmentItem,
  getItemDismantleReward,
} from '../equipment/equipmentData';
import { computeHeroStats, getExpToNextLevel } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import { isSkillUnlocked } from '../skills/skillsData';
import { getBiomeForStage } from '../world/worldData';
import { addToBag } from '../equipment/bag';
import type {
  EquipSlot,
  EquipmentItem,
  HeroState,
  OfflineRatePreview,
  OfflineSummary,
  Rarity,
  RetreatMemory,
  RetreatNote,
  SkillId,
  SkillRuntime,
  SkillSets,
} from '../../shared/types';

export const MIN_OFFLINE_SECONDS = 60;
export const MAX_OFFLINE_SECONDS = 86400; // 24 hours
export const OFFLINE_EFFICIENCY = 0.45;
export const MAX_OFFLINE_LEVEL_GAIN = 2;
export const MAX_OFFLINE_KEPT_ITEMS = 12;

const NORMAL_DROP_CHANCE = 0.18;
const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];

export interface SavePayload {
  stage: number;
  maxStageReached?: number;
  /** V7.21; checked by `readHpBeforeAttempt` */
  hpBeforeAttempt?: number | null;
  /** V7.22: older saves lack these three, see `restoreProgress` */
  isFarmingFallback?: boolean;
  retreatMemory?: RetreatMemory;
  retreatNote?: RetreatNote | null;
  party: HeroState[];
  equipped?: Record<EquipSlot, EquipmentItem | null>;
  inventory?: EquipmentItem[];
  dismantleRarities?: Record<Rarity, boolean>;
  autoEquipStronger?: boolean;
  focusBoss?: boolean;
  skills?: Record<SkillId, SkillRuntime>;
  learnedSkills?: SkillId[];
  equippedSkillSlots?: (SkillId | null)[];
  skillSets?: SkillSets;
  gold?: number;
  materials?: number;
  clearedFinalBoss?: boolean;
  /** V8.0: campaign cap version when this save was written; missing in legacy V7 saves (150) */
  campaignCap?: number;
  lastSavedAt?: number;
}

export interface OfflineCalcContext {
  stage: number;
  hero: HeroState;
  equipped: Record<EquipSlot, EquipmentItem | null>;
  /** Slots of the mob set: offline income never fights a Boss */
  equippedSkillSlots?: (SkillId | null)[];
  dismantleRarities?: Record<Rarity, boolean>;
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
  const stats = computeHeroStats(
    // Offline income always farms a normal stage, so it uses the mob build
    syncHeroBuild(context.hero, farmStage),
    context.equipped,
    false,
    1,
  );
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
    materialsPerHour: Math.max(1, Math.round(effectiveKillsPerMin * 60 * 0.085)),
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

  // One offline claim never exceeds MAX_OFFLINE_LEVEL_GAIN levels for EXP,
  // while kills, gold, materials and loot drops run for the full 24h at OFFLINE_EFFICIENCY
  let expToOfflineCap = -context.hero.exp;
  for (let i = 0; i < MAX_OFFLINE_LEVEL_GAIN; i += 1) {
    expToOfflineCap += getExpToNextLevel(context.hero.level + i);
  }
  const killsEstimated = Math.floor((clampedSeconds / secondsPerKill) * OFFLINE_EFFICIENCY);
  const goldEarned = Math.round(killsEstimated * goldPerKill);
  const rawExpEarned = Math.round(killsEstimated * expPerKill);
  const expCap = Math.max(0, Math.floor(expToOfflineCap));
  const expCapped = rawExpEarned > expCap;
  const expEarned = expCapped ? expCap : rawExpEarned;
  const materialsEarned = Math.floor(killsEstimated * 0.085);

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
  // Bag space does not matter here: a full bag gives up its own weakest items on claim
  const keptItems = candidates.slice(0, MAX_OFFLINE_KEPT_ITEMS);
  for (let i = MAX_OFFLINE_KEPT_ITEMS; i < candidates.length; i += 1) {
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
    efficiencyPct: Math.round(OFFLINE_EFFICIENCY * 100),
    expCapped,
  };
}

export interface OfflineClaim {
  inventory: EquipmentItem[];
  /** Offline items that really end up in the bag */
  kept: EquipmentItem[];
  /** Items the full bag gives up on top of `summary.dismantledCount`, old ones included */
  overflowCount: number;
  dismantledCount: number;
  dismantleGold: number;
  dismantleMaterials: number;
  totalGold: number;
  totalMaterials: number;
}

/** What claiming does to the bag right now. The result window shows it and the claim applies it */
export function previewOfflineClaim(
  summary: OfflineSummary,
  bag: EquipmentItem[],
  equipped: Record<EquipSlot, EquipmentItem | null>,
): OfflineClaim {
  const { inventory, salvaged, gold, mat } = addToBag(bag, summary.keptItems, equipped);
  const dismantleGold = summary.dismantleGold + gold;
  const dismantleMaterials = summary.dismantleMaterials + mat;
  return {
    inventory,
    kept: summary.keptItems.filter((item) => !salvaged.includes(item)),
    overflowCount: salvaged.length,
    dismantledCount: summary.dismantledCount + salvaged.length,
    dismantleGold,
    dismantleMaterials,
    totalGold: summary.goldEarned + dismantleGold,
    totalMaterials: summary.materialsEarned + dismantleMaterials,
  };
}

export function encodeSavePayload(payload: SavePayload): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function decodeSavePayload(code: string): SavePayload | null {
  try {
    const decoded = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (!decoded || typeof decoded.stage !== 'number' || !decoded.party?.[0]) {
      return null;
    }
    return decoded as SavePayload;
  } catch {
    return null;
  }
}
