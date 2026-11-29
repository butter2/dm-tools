import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUiStore } from '../store/useUiStore';

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export function useWakeLock(): void {
  const wakeLockMode = useSettingsStore((s) => s.wakeLockMode);
  const setWakeLockActive = useUiStore((s) => s.setWakeLockActive);
  const { pathname } = useLocation();

  const isSessionPlayRoute =
    pathname.startsWith('/sessions/') && !pathname.endsWith('/edit');

  const shouldLock =
    wakeLockMode === 'always' ||
    (wakeLockMode === 'session-only' && isSessionPlayRoute);

  useEffect(() => {
    if (!shouldLock || !isWakeLockSupported()) {
      setWakeLockActive(false);
      return;
    }

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        void sentinel.release();
      }
      setWakeLockActive(false);
    };
  }, [shouldLock, setWakeLockActive]);
}
