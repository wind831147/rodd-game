import type {
  EquipSlot,
  EquipmentItem,
  HeroState,
  OfflineSummary,
  SkillId,
  SkillRuntime,
} from '../../shared/types';

export interface SavePayload {
  stage: number;
  maxStageReached?: number;
  party: HeroState[];
  equipped?: Record<EquipSlot, EquipmentItem | null>;
  inventory?: EquipmentItem[];
  skills?: Record<SkillId, SkillRuntime>;
  gold?: number;
  materials?: number;
  clearedFinalBoss?: boolean;
  lastSavedAt?: number;
}

export function computeOfflineSummary(elapsedSeconds: number, stage: number): OfflineSummary {
  const MAX_OFFLINE_SECONDS = 43200; // 12 hours
  const clampedSeconds = Math.max(0, Math.min(MAX_OFFLINE_SECONDS, Math.floor(elapsedSeconds)));
  const safeStage = Math.max(1, Math.floor(stage));

  // Estimate ~1 normal kill every 6.5 seconds while offline
  const killsEstimated = Math.floor(clampedSeconds / 6.5);
  const goldScale = Math.pow(1.095, safeStage - 1);
  const expScale = Math.pow(1.084, safeStage - 1);

  const goldPerKill = Math.max(10, Math.round(18 * goldScale));
  const expPerKill = Math.max(8, Math.round(14 * expScale));

  const goldEarned = Math.round(killsEstimated * goldPerKill * 0.8);
  const expEarned = Math.round(killsEstimated * expPerKill * 0.8);
  const materialsEarned = Math.floor(killsEstimated * 0.12);

  return {
    elapsedSeconds: clampedSeconds,
    goldEarned,
    expEarned,
    materialsEarned,
    killsEstimated,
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
