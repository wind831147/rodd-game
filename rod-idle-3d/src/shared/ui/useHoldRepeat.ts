import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

/** A finger that travels further than this is scrolling, not pressing */
const MOVE_LIMIT_PX = 10;

export interface HoldTiming {
  delayMs: number;
  intervalMs: number;
}

const DEFAULT_TIMING: HoldTiming = { delayMs: 300, intervalMs: 80 };

interface HoldPressOptions {
  tick: () => void;
  isDisabled: () => boolean;
  getTiming: () => HoldTiming;
}

/**
 * Buttons that spend something. A mouse acts on press; a finger acts on release, because the
 * same touch may turn into a scroll. Holding still repeats in both cases, until the finger slides.
 */
export function createHoldPress({ tick, isDisabled, getTiming }: HoldPressOptions) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let interval: ReturnType<typeof setInterval> | null = null;
  let isPending = false;
  let isFinger = false;
  let startX = 0;
  let startY = 0;

  const stop = () => {
    isPending = false;
    if (timer !== null) clearTimeout(timer);
    if (interval !== null) clearInterval(interval);
    timer = null;
    interval = null;
  };

  const run = () => {
    if (isDisabled()) stop();
    else tick();
  };

  return {
    stop,
    press(isTouch: boolean, x: number, y: number) {
      stop();
      if (isDisabled()) return;
      const { delayMs, intervalMs } = getTiming();
      startX = x;
      startY = y;
      isPending = isTouch;
      isFinger = isTouch;
      if (!isTouch) tick();
      timer = setTimeout(() => {
        timer = null;
        isPending = false;
        interval = setInterval(run, intervalMs);
        run();
      }, delayMs);
    },
    move(x: number, y: number) {
      const isPressed = isPending || timer !== null || interval !== null;
      if (isFinger && isPressed && Math.hypot(x - startX, y - startY) > MOVE_LIMIT_PX) stop();
    },
    release() {
      const isTap = isPending;
      stop();
      if (isTap && !isDisabled()) tick();
    },
  };
}

export function useHoldRepeat(onTick: () => void, disabled: boolean, timing = DEFAULT_TIMING) {
  const latest = useRef({ onTick, disabled, timing });
  latest.current = { onTick, disabled, timing };

  const controllerRef = useRef<ReturnType<typeof createHoldPress> | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = createHoldPress({
      tick: () => latest.current.onTick(),
      isDisabled: () => latest.current.disabled,
      getTiming: () => latest.current.timing,
    });
  }
  const controller = controllerRef.current;
  const detachRef = useRef<(() => void) | null>(null);

  const cancel = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
    controller.stop();
  }, [controller]);

  useEffect(() => {
    if (disabled) cancel();
  }, [disabled, cancel]);
  useEffect(() => cancel, [cancel]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (latest.current.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      cancel();
      const { pointerId, currentTarget: button } = e;
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId === pointerId) controller.move(ev.clientX, ev.clientY);
      };
      // Only a scroll that carries this button: the battle log scrolls by itself all the time
      const onScroll = (ev: Event) => {
        if (ev.target instanceof Node && ev.target.contains(button)) cancel();
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        detachRef.current?.();
        detachRef.current = null;
        controller.release();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('blur', cancel);
      window.addEventListener('scroll', onScroll, true);
      detachRef.current = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('blur', cancel);
        window.removeEventListener('scroll', onScroll, true);
      };
      controller.press(e.pointerType !== 'mouse', e.clientX, e.clientY);
    },
    [cancel, controller],
  );

  const onKeyDown = useCallback((e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (latest.current.disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    latest.current.onTick();
  }, []);

  const onPointerLeave = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      // A finger "leaves" right after it lifts, which must not swallow the tap
      if (e.pointerType === 'mouse') cancel();
    },
    [cancel],
  );

  const onContextMenu = useCallback((e: ReactMouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  }, []);

  return { onPointerDown, onPointerLeave, onKeyDown, onContextMenu };
}
