import type { GameState } from '../../shared/types';
import { decodeSavePayload, encodeSavePayload } from './saveData';

/** Separate from the persist key, so a backup can never damage the running save */
export const BACKUP_KEY = 'rod-idle-3d-save-v2-backup';
const MAX_BACKUPS = 3;

export const BACKUP_FAILED_TEXT =
  '自動備份失敗（瀏覽器空間可能已滿），已停止，目前進度沒有變動。請先在「存檔備份／還原」複製存檔碼保存，清出瀏覽器空間後再試。';

export type BackupReason = 'import' | 'new_game' | 'restore';

export interface SaveBackup {
  savedAt: number;
  reason: BackupReason;
  code: string;
  stage: number;
  level: number;
  gold: number;
  /** Offline time that was still waiting to be claimed */
  unclaimedSeconds: number;
}

export function buildSaveCode(s: GameState): string {
  return encodeSavePayload({
    stage: s.stage,
    maxStageReached: s.maxStageReached,
    hpBeforeAttempt: s.hpBeforeAttempt,
    isFarmingFallback: s.isFarmingFallback,
    retreatMemory: s.retreatMemory,
    retreatNote: s.retreatNote,
    party: s.party,
    equipped: s.equipped,
    inventory: s.inventory,
    dismantleRarities: s.dismantleRarities,
    autoEquipStronger: s.autoEquipStronger,
    focusBoss: s.focusBoss,
    skills: s.skills,
    learnedSkills: s.learnedSkills,
    equippedSkillSlots: s.equippedSkillSlots,
    skillSets: s.skillSets,
    gold: s.gold,
    materials: s.materials,
    clearedFinalBoss: s.clearedFinalBoss,
    campaignCap: s.campaignCap,
    lastSavedAt: Date.now(),
  });
}

/** Newest first. A damaged entry is skipped, never thrown */
export function readBackups(): SaveBackup[] {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(BACKUP_KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter(
      (b): b is SaveBackup => typeof b?.code === 'string' && typeof b?.savedAt === 'number',
    );
  } catch {
    return [];
  }
}

function hasProgress(s: GameState): boolean {
  return s.party[0].level > 1 || s.maxStageReached > 1 || s.gold > 0 || s.inventory.length > 0;
}

/** A full or damaged storage may accept a write and still not hold it */
function isStored(text: string, code: string): boolean {
  return window.localStorage.getItem(BACKUP_KEY) === text && decodeSavePayload(code) !== null;
}

/**
 * Keeps the last few replaced saves on this device. A fresh game is not worth a slot.
 * Returns false when there was progress and it could not be stored and read back: the caller
 * must then leave the current progress alone. Older backups are kept in that case.
 */
export function backupCurrentSave(s: GameState, reason: BackupReason): boolean {
  if (typeof window === 'undefined' || !hasProgress(s)) return true;
  const older = readBackups();
  let before: string | null = null;
  const entry: SaveBackup = {
    // Doubles as the id of the entry
    savedAt: Math.max(Date.now(), (older[0]?.savedAt ?? 0) + 1),
    reason,
    code: buildSaveCode(s),
    stage: s.stage,
    level: s.party[0].level,
    gold: Math.floor(s.gold),
    unclaimedSeconds: s.offlineSummary?.elapsedSeconds ?? 0,
  };
  try {
    before = window.localStorage.getItem(BACKUP_KEY);
  } catch {
    return false;
  }
  // With little room left the newest one matters most
  for (let keep = MAX_BACKUPS - 1; keep >= 0; keep -= 1) {
    try {
      const text = JSON.stringify([entry, ...older.slice(0, keep)]);
      window.localStorage.setItem(BACKUP_KEY, text);
      if (isStored(text, entry.code)) return true;
    } catch {
      // storage full: retry with fewer old entries
    }
  }
  try {
    if (before === null) window.localStorage.removeItem(BACKUP_KEY);
    else window.localStorage.setItem(BACKUP_KEY, before);
  } catch {
    // nothing more can be done for the old entries
  }
  return false;
}
