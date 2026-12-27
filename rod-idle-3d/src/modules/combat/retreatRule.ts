import type { GameState, RetreatMemory, RetreatNote } from '../../shared/types';
import { isEliteStage } from '../enemies/enemyTraits';
import { getStageTier } from '../world/worldData';

/** Real milliseconds, whatever the game speed */
export const FARM_NOTICE_MS = 3000;
export const ATTEMPT_COUNTDOWN_MS = 15000;
/** A tap in this first moment was meant for the fight that has just ended */
export const CANCEL_GRACE_MS = 500;
/** Waves won in one farm stage after which a fall is bad luck, not a stage that is too hard: about 6-7 minutes at 1x */
export const HOLD_WINS = 40;

export const NO_RETREAT_MEMORY: RetreatMemory = { falls: 0, wins: 0, homeStage: null };

type RetreatState = Pick<GameState, 'stage' | 'maxStageReached' | 'isFarmingFallback' | 'retreatMemory' | 'retreatNote'>;

/** Elites pay about a fifth less gold per hour and kill more often, so the hero never farms them unasked */
export function isGoodFarmStage(stage: number): boolean {
  return getStageTier(stage) === 'normal' && !isEliteStage(stage);
}

function findFarmStage(stage: number): number {
  let target = stage;
  while (target > 1 && !isGoodFarmStage(target)) target -= 1;
  return Math.max(1, target);
}

/** Where a lost attempt leads back to: the stage farmed before it, if that is one to farm */
export function getHomeStage(s: RetreatState): number | null {
  if (!s.isFarmingFallback) return s.retreatMemory.homeStage;
  return isGoodFarmStage(s.stage) ? s.stage : null;
}

export type Retreat = Pick<GameState, 'stage' | 'isFarmingFallback' | 'retreatMemory'> & { retreatNote: RetreatNote };

/**
 * Where a fallen hero goes on by itself (V7.22). A lost attempt: back to the stage farmed before, else one lower.
 * A lost farm stage: 2 lower, then 4, 8, 16... until one holds. A stage held for `HOLD_WINS` waves is kept.
 */
export function getRetreat(s: RetreatState): Retreat {
  const { stage, isFarmingFallback: wasFarming, retreatMemory: { falls, wins }, retreatNote: note } = s;
  const isHeld = wasFarming && wins >= HOLD_WINS && getStageTier(stage) === 'normal';
  const step = Math.min(4, 2 ** (falls + 1));
  const target = isHeld
    ? stage
    : wasFarming
      ? findFarmStage(stage - step)
      : (getHomeStage(s) ?? findFarmStage(stage - 1));
  return {
    stage: target,
    // On stage 1 of a new game there is nothing below to farm: it stays an attempt
    isFarmingFallback: target < s.maxStageReached,
    retreatMemory: { ...NO_RETREAT_MEMORY, falls: wasFarming && !isHeld ? falls + 1 : 0 },
    retreatNote: {
      from: note?.from ?? stage,
      to: target,
      falls: (note?.falls ?? 0) + 1,
      isAttempt: note?.isAttempt ?? !wasFarming,
    },
  };
}

/** One line that still makes sense to someone who comes back hours later */
export function getRetreatNoteText({ from, to, falls, isAttempt }: RetreatNote): string {
  const times = falls > 1 ? `倒下 ${falls} 次` : '倒下';
  if (from === to) {
    return isAttempt ? `在第 ${to} 關${times}，已自動重新挑戰` : `在第 ${to} 關農怪時${times}，這關平常守得住，已自動留下`;
  }
  if (isAttempt) return `挑戰第 ${from} 關失敗${falls > 1 ? `（共${times}）` : ''}，已自動改去第 ${to} 關農怪`;
  return `在第 ${from} 關農怪時倒下${falls > 1 ? `（共 ${falls} 次）` : ''}，已自動退到第 ${to} 關`;
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Saved since V7.22; anything missing or damaged counts as none */
export function readRetreatMemory(saved: unknown, maxStageReached: number): RetreatMemory {
  const { falls, wins, homeStage } = (saved ?? {}) as Partial<RetreatMemory>;
  return {
    falls: isCount(falls) ? Math.min(falls, 10) : 0,
    wins: isCount(wins) ? wins : 0,
    homeStage: isCount(homeStage) && homeStage >= 1 && homeStage < maxStageReached && isGoodFarmStage(homeStage) ? homeStage : null,
  };
}

export function readRetreatNote(saved: unknown): RetreatNote | null {
  const { from, to, falls, isAttempt } = (saved ?? {}) as Partial<RetreatNote>;
  return isCount(from) && isCount(to) && isCount(falls) && from >= 1 && to >= 1 && falls >= 1
    ? { from, to, falls, isAttempt: isAttempt === true }
    : null;
}
