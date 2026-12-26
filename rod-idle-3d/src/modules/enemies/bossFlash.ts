/** A Boss is hit about three times a second, so its body only glints; numbers, sparks and recoil show the hit */
export const BOSS_FLASH_PEAK = 0.1;
export const BOSS_FLASH_PEAK_STRONG = 0.18;
export const BOSS_FLASH_GAP_MS = 300;
const BOSS_FLASH_MS = 130;

export interface BossFlash {
  seenHitAt: number;
  startedAt: number;
  peak: number;
}

export function createBossFlash(): BossFlash {
  return { seenHitAt: 0, startedAt: 0, peak: 0 };
}

/** Emissive strength of this frame, 0 when the Boss shows its own colours. Reuses `flash`, no allocation */
export function stepBossFlash(
  flash: BossFlash,
  lastHitAt: number,
  isStrongHit: boolean,
  now: number,
): number {
  if (lastHitAt !== flash.seenHitAt) {
    flash.seenHitAt = lastHitAt;
    if (lastHitAt > 0 && (flash.startedAt === 0 || lastHitAt - flash.startedAt >= BOSS_FLASH_GAP_MS)) {
      flash.startedAt = lastHitAt;
      flash.peak = isStrongHit ? BOSS_FLASH_PEAK_STRONG : BOSS_FLASH_PEAK;
    }
  }
  const elapsed = now - flash.startedAt;
  if (flash.startedAt === 0 || elapsed < 0 || elapsed >= BOSS_FLASH_MS) return 0;
  return flash.peak * (1 - 0.65 * (elapsed / BOSS_FLASH_MS));
}
