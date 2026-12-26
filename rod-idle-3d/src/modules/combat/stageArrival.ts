import type { GameState } from '../../shared/types';
import { computeHeroStats } from '../hero/heroData';
import { getStageTier } from '../world/worldData';

/** As long as the pause between two waves */
const SHORT_WAIT = 0.55;
/** About as long as walking on to the next stage */
const ATTEMPT_WAIT = 1.5;

type ArrivalState = Pick<
  GameState,
  'stage' | 'pendingStage' | 'combatPhase' | 'phaseTimer' | 'maxStageReached' | 'hpBeforeAttempt'
>;

/** The hero is in this stage already: choosing it again must not restart anything */
export function isAlreadyThere(s: ArrivalState, stage: number): boolean {
  return s.combatPhase !== 'defeated' && s.pendingStage === null && s.stage === stage;
}

/** Only the furthest stage is a real attempt */
export function isFarmStage(s: Pick<GameState, 'maxStageReached'>, stage: number): boolean {
  return stage < s.maxStageReached;
}

/** Nothing at all would change, so the stage picker has nothing to offer */
export function isSettledIn(s: ArrivalState & Pick<GameState, 'isFarmingFallback'>, stage: number): boolean {
  return isAlreadyThere(s, stage) && s.isFarmingFallback === isFarmStage(s, stage);
}

export interface StageArrival {
  /** Seconds before the first wave appears; 0 starts at once */
  wait: number;
  /** Highest HP share the hero may arrive with; null: full HP */
  hpLimit: number | null;
}

/**
 * Changing stage by hand must not beat staying (V7.21): it used to skip the pause between waves and heal
 * for free. The furthest stage still heals, as walking there does, but only for the attempt: whoever turns back
 * without a win gets no more HP than before (`hpBeforeAttempt`). A fallen hero starts at once, healed
 */
export function getStageArrival(s: ArrivalState, stage: number): StageArrival {
  if (s.combatPhase === 'defeated') return { wait: 0, hpLimit: null };
  const isFarm = isFarmStage(s, stage);
  const minWait = !isFarm && getStageTier(stage) === 'normal' ? ATTEMPT_WAIT : SHORT_WAIT;
  const restWait = s.combatPhase === 'fighting' ? 0 : s.phaseTimer;
  return { wait: Math.max(minWait, restWait), hpLimit: isFarm ? (s.hpBeforeAttempt ?? 1) : null };
}

/** Current HP as a share of the maximum, 0-1 */
export function getHpRatio(s: Pick<GameState, 'party' | 'equipped'>): number {
  const { maxHp } = computeHeroStats(s.party[0], s.equipped, false);
  return Math.max(0, Math.min(1, s.party[0].hp / Math.max(1, maxHp)));
}

/** A saved `hpBeforeAttempt` only means something at the furthest stage; anything damaged counts as none */
export function readHpBeforeAttempt(saved: { stage: number; maxStageReached?: number; hpBeforeAttempt?: unknown }): number | null {
  const { stage, maxStageReached = stage, hpBeforeAttempt: ratio } = saved;
  return stage === maxStageReached && typeof ratio === 'number' && ratio > 0 && ratio <= 1 ? ratio : null;
}
