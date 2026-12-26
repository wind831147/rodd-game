import type { GameState } from '../../shared/types';
import { pushLog } from '../../shared/format';
import { leaveFight, startFreshFight } from './freshFight';
import { ATTEMPT_COUNTDOWN_MS, FARM_NOTICE_MS, getRetreat, getRetreatNoteText } from './retreatRule';

/**
 * When a hero who falls now goes on by itself; null: only when the player says so.
 * A lost attempt waits for whoever is reading, so an open panel stops it. Farming goes on behind a panel
 */
export function getAutoRetreatAt(s: Pick<GameState, 'isFarmingFallback' | 'activeTab'>, now: number): number | null {
  if (s.isFarmingFallback) return now + FARM_NOTICE_MS;
  return s.activeTab === null ? now + ATTEMPT_COUNTDOWN_MS : null;
}

/** Same rules as leaving the defeat screen by hand: full HP, no buffs, a Boss defeat costs the war cry */
function retreat(s: GameState): Partial<GameState> {
  const next = getRetreat(s);
  return {
    ...startFreshFight(s, next.stage, leaveFight),
    ...next,
    // The line names this fall only; the note sums up all of them
    logs: pushLog(s.logs, 'system', `🏕️ ${getRetreatNoteText({ ...next.retreatNote, from: s.stage, falls: 1, isAttempt: !s.isFarmingFallback })}。`),
  };
}

/**
 * Runs in every step while the hero is down; null when nothing changes. The time is a timestamp: simulation steps stop
 * in a hidden tab, so a time that ran out there is acted on in the first step after coming back
 */
export function stepAutoRetreat(s: GameState, now: number): Partial<GameState> | null {
  if (s.autoRetreatAt === null) return null;
  if (!s.isFarmingFallback && s.activeTab !== null) return { autoRetreatAt: null };
  return now >= s.autoRetreatAt ? retreat(s) : null;
}
