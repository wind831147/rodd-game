import type { CombatVfxEvent, EnemyModelId } from '../../shared/types';

export const VFX_EXPIRE_MS = 1150;
export const VFX_QUEUE_HARD_CAP = 8;
export const CLASH_SPARK_WINDOW_MS = 140;
const HIT_BURST_COALESCE_MS = 60;

const ENEMY_VFX_TYPES = new Set<CombatVfxEvent['type']>([
  'enemy_strike',
  'enemy_acid',
  'enemy_slam',
  'enemy_solar',
  'enemy_frost',
  'enemy_dark_slash',
]);

const ACTIVE_SKILL_VFX_TYPES = new Set<CombatVfxEvent['type']>([
  'heavy_cleave',
  'whirlwind',
  'war_cry',
]);

const BURST_VFX_TYPES = new Set<CombatVfxEvent['type']>(['clash_spark', 'enemy_hit']);

const PRESERVED_EVENT_TYPES = new Set<CombatVfxEvent['type']>([
  'portal_flash',
  'boss_spawn',
  'enemy_death',
]);

const ENEMY_RANGED_DELAY_SEC: Partial<Record<EnemyModelId, number>> = {
  forest_slime: 0.22,
  desert_scorpion: 0.2,
  boss_sand_pharaoh: 0.14,
  mega_sun_sphinx: 0.16,
  ice_wisp: 0.16,
  mega_frost_dragon: 0.24,
};

const ENEMY_CAST_ORIGIN_Y: Partial<Record<EnemyModelId, number>> = {
  forest_slime: 0.65,
  desert_scorpion: 0.95,
  ice_wisp: 1.25,
  boss_sand_pharaoh: 2.05,
  mega_sun_sphinx: 2.15,
  mega_frost_dragon: 2.25,
};

function evictOldestMatching(
  events: CombatVfxEvent[],
  predicate: (e: CombatVfxEvent) => boolean,
  maxAllowedBeforePush: number,
): CombatVfxEvent[] {
  let count = 0;
  for (let i = 0; i < events.length; i += 1) {
    if (predicate(events[i])) count += 1;
  }
  if (count <= maxAllowedBeforePush) return events;

  let toDrop = count - maxAllowedBeforePush;
  const out: CombatVfxEvent[] = [];
  for (let i = 0; i < events.length; i += 1) {
    const item = events[i];
    if (toDrop > 0 && predicate(item)) {
      toDrop -= 1;
      continue;
    }
    out.push(item);
  }
  return out;
}

export function pruneVfxEvents(list: CombatVfxEvent[], now: number): CombatVfxEvent[] {
  return list.filter((e) => now - e.createdAt <= VFX_EXPIRE_MS);
}

/**
 * Enforces strict concurrency & 3x-speed anti-strobe VFX caps:
 * - Hero normal / crit slash: max 2
 * - Active skill VFX (Cleave / Whirlwind / War Cry): max 1 per skill type
 * - Enemy melee / skill VFX: max 2
 * - Clash sparks / hit bursts: max 2 (coalesce/throttle same-type within <= 60ms)
 * - Takeoff dash rings: max 2
 * - Hard queue cap: <= 8, expiring > 1150ms
 */
export function pushCappedVfxEvent(
  list: CombatVfxEvent[],
  event: CombatVfxEvent,
  now: number,
): CombatVfxEvent[] {
  let next = pruneVfxEvents(list, now);

  if (event.type === 'slash') {
    next = evictOldestMatching(next, (e) => e.type === 'slash', 1);
  } else if (ACTIVE_SKILL_VFX_TYPES.has(event.type)) {
    next = next.filter((e) => e.type !== event.type);
  } else if (ENEMY_VFX_TYPES.has(event.type)) {
    next = evictOldestMatching(next, (e) => ENEMY_VFX_TYPES.has(e.type), 1);
  } else if (BURST_VFX_TYPES.has(event.type)) {
    // Coalesce/throttle rapid same-type sparks within <= 60ms
    let recentIdx = -1;
    for (let i = next.length - 1; i >= 0; i -= 1) {
      if (next[i].type === event.type && Math.abs(now - next[i].createdAt) <= HIT_BURST_COALESCE_MS) {
        recentIdx = i;
        break;
      }
    }
    if (recentIdx !== -1) {
      // Upgrade normal hit burst to crit burst if a crit lands inside the coalesce window
      if (event.type === 'enemy_hit' && event.isCrit && !next[recentIdx].isCrit) {
        const replaced = [...next];
        replaced[recentIdx] = event;
        return replaced;
      }
      return next;
    }
    next = evictOldestMatching(next, (e) => BURST_VFX_TYPES.has(e.type), 1);
  } else if (event.type === 'dash_ring') {
    next = evictOldestMatching(next, (e) => e.type === 'dash_ring', 1);
  }

  next = [...next, event];

  while (next.length > VFX_QUEUE_HARD_CAP) {
    const evictIdx = next.findIndex((e) => !PRESERVED_EVENT_TYPES.has(e.type));
    if (evictIdx !== -1) {
      next.splice(evictIdx, 1);
    } else {
      next.shift();
    }
  }

  return next;
}

export function shouldTriggerClashSpark(now: number, oppositeAttackAt: number): boolean {
  return oppositeAttackAt > 0 && Math.abs(now - oppositeAttackAt) <= CLASH_SPARK_WINDOW_MS;
}

export function getEnemyRangedImpactDelay(enemyId: EnemyModelId): number {
  return ENEMY_RANGED_DELAY_SEC[enemyId] ?? 0;
}

export function getEnemyCastOriginY(enemyId: EnemyModelId): number {
  return ENEMY_CAST_ORIGIN_Y[enemyId] ?? 1.2;
}
