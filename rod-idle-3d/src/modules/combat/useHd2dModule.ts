import { useEffect, useState } from 'react';
import { useRenderStyle } from '../../shared/renderStyle';

type Hd2dModule = typeof import('../hd2d');

/**
 * The HD-2D code while that style is chosen, otherwise `null`. It is downloaded on first use;
 * until it has arrived, and if it cannot be fetched, the 3D look stays on screen.
 */
export function useHd2dModule(): Hd2dModule | null {
  const isWanted = useRenderStyle((s) => s.style === 'hd2d');
  const reportLoadFailure = useRenderStyle((s) => s.reportLoadFailure);
  const [loaded, setLoaded] = useState<Hd2dModule | null>(null);

  useEffect(() => {
    if (!isWanted || loaded) return;
    let isCurrent = true;
    import('../hd2d').then(
      (module) => {
        if (isCurrent) setLoaded(module);
      },
      () => {
        if (isCurrent) reportLoadFailure();
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [isWanted, loaded, reportLoadFailure]);

  return isWanted ? loaded : null;
}
