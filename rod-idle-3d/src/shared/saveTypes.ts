import type { EquipmentItem } from './types';

export interface OfflineRatePreview {
  farmStage: number;
  secondsPerKill: number;
  goldPerMinute: number;
  expPerMinute: number;
  materialsPerHour: number;
}

/** What the hero remembers between falls to pick the next farm stage. The player's own choice of a stage clears it */
export interface RetreatMemory {
  /** Farm stages lost in a row; each one doubles the next step down */
  falls: number;
  /** Waves won in the current farm stage */
  wins: number;
  /** Stage farmed before the current attempt */
  homeStage: number | null;
}

/** The news for a player who was away: first stage lost, stage farmed now, falls in between */
export interface RetreatNote {
  from: number;
  to: number;
  falls: number;
  isAttempt: boolean;
}

/** The last salvage, for the undo button. Transient: never saved */
export interface SalvageUndo {
  id: number;
  /** `performance.now()` of the salvage */
  at: number;
  taken: { item: EquipmentItem; index: number }[];
  gold: number;
  mat: number;
}

export interface OfflineSummary {
  elapsedSeconds: number;
  farmStage: number;
  goldEarned: number;
  expEarned: number;
  materialsEarned: number;
  killsEstimated: number;
  levelsGained: number;
  keptItems: EquipmentItem[];
  dismantledCount: number;
  dismantleGold: number;
  dismantleMaterials: number;
  efficiencyPct?: number;
  expCapped?: boolean;
}
