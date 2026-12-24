declare global {
  interface Window {
    __ROD_INSPECT_PAUSED__?: boolean;
    __ROD_INSPECT_TIME_SCALE__?: number;
    __ROD_INSPECT_FROZEN__?: boolean;
  }
}

let clockEngaged = false;
let initialized = false;
let lastRealNow = 0;
let virtualNow = 0;

function hasInspectGlobals(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return (
    window.__ROD_INSPECT_PAUSED__ !== undefined ||
    window.__ROD_INSPECT_TIME_SCALE__ !== undefined ||
    window.__ROD_INSPECT_FROZEN__ !== undefined
  );
}

function readTimeScale(): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.__ROD_INSPECT_TIME_SCALE__;
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 1;
}

export function isInspectPaused(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return Boolean(window.__ROD_INSPECT_PAUSED__);
}

export function isInspectFrozen(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return Boolean(window.__ROD_INSPECT_FROZEN__);
}

/**
 * Unified combat millisecond clock.
 * - Production / normal gameplay: zero-allocation pass-through to `performance.now()`.
 * - DEV `?inspect=1`: advances by `(realNow - lastRealNow) * timeScale` and freezes
 *   on the exact millisecond when `window.__ROD_INSPECT_FROZEN__` is true.
 */
export function getCombatNow(): number {
  if (!import.meta.env.DEV) {
    return performance.now();
  }
  if (!clockEngaged && !hasInspectGlobals()) {
    return performance.now();
  }

  clockEngaged = true;
  const realNow = performance.now();
  if (!initialized) {
    initialized = true;
    lastRealNow = realNow;
    virtualNow = realNow;
    return virtualNow;
  }

  const elapsedReal = Math.max(0, realNow - lastRealNow);
  lastRealNow = realNow;

  if (!window.__ROD_INSPECT_FROZEN__) {
    virtualNow += elapsedReal * readTimeScale();
  }
  return virtualNow;
}

/**
 * Unified frame delta helper for 3D animations and VFX.
 * - Production / normal gameplay: returns raw `delta`.
 * - DEV `?inspect=1`: returns `0` when frozen or `delta * timeScale` during slow-mo.
 */
export function getCombatDelta(delta: number): number {
  if (!import.meta.env.DEV) {
    return delta;
  }
  if (!clockEngaged && !hasInspectGlobals()) {
    return delta;
  }

  clockEngaged = true;
  if (window.__ROD_INSPECT_FROZEN__) {
    return 0;
  }
  return delta * readTimeScale();
}

export function resetInspectClock(): void {
  clockEngaged = false;
  initialized = false;
  lastRealNow = 0;
  virtualNow = 0;
}
