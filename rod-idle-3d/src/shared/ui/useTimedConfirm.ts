import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';

const REVERT_MS = 4000;
/** A double tap must not count as "press, read, confirm" */
const MIN_READ_MS = 300;

export function getPressResult(
  armedKey: string | null,
  key: string,
  msSinceArmed: number,
): 'arm' | 'ignore' | 'run' {
  if (armedKey !== key) return 'arm';
  return msSinceArmed < MIN_READ_MS ? 'ignore' : 'run';
}

/** A held Enter or Space repeats the click; put this on every button that calls `press` */
export function blockHeldKey(event: Pick<KeyboardEvent, 'repeat' | 'preventDefault'>) {
  if (event.repeat) event.preventDefault();
}

/** Two-press confirmation in place: the first press arms a key, the second one within 4 s runs the action */
export function useTimedConfirm() {
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const armedAtRef = useRef(0);

  useEffect(() => {
    if (armedKey === null) return;
    const timer = window.setTimeout(() => setArmedKey(null), REVERT_MS);
    return () => window.clearTimeout(timer);
  }, [armedKey]);

  const cancel = useCallback(() => setArmedKey(null), []);

  const press = (key: string, action: () => void) => {
    const now = performance.now();
    const result = getPressResult(armedKey, key, now - armedAtRef.current);
    if (result === 'arm') {
      armedAtRef.current = now;
      setArmedKey(key);
    } else if (result === 'run') {
      setArmedKey(null);
      action();
    }
  };

  return { armedKey, press, cancel };
}
