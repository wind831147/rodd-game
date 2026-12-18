import { useEffect } from 'react';
import { useGameStore } from '../../store/gameStore';

/**
 * Tracks browser backgrounding / mobile screen-lock transitions so returning
 * after >= 60 seconds triggers the offline reward settlement seamlessly.
 */
export function useOfflineLifecycle(): void {
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        useGameStore.getState().touchLastSavedAt();
      } else if (document.visibilityState === 'visible') {
        useGameStore.getState().checkOfflineProgress();
      }
    };

    const handlePageHide = () => {
      useGameStore.getState().touchLastSavedAt();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);
}
