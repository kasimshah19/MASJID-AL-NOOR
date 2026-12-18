import { useEffect, useState } from 'react';

/**
 * Feature-detected Screen Wake Lock hook for TV & kiosk screens.
 * Automatically re-acquires when the tab returns to visibility.
 */
const useWakeLock = (enabled = true) => {
  const supported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.wakeLock) &&
    typeof navigator.wakeLock.request === 'function';

  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || !supported) return undefined;

    let sentinel = null;
    let unmounted = false;

    const acquire = async () => {
      if (unmounted || (typeof document !== 'undefined' && document.hidden)) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        if (!unmounted) {
          setActive(true);
          sentinel.addEventListener?.('release', () => {
            if (!unmounted) setActive(false);
          });
        }
      } catch {
        if (!unmounted) setActive(false);
      }
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        acquire();
      }
    };

    acquire();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      unmounted = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      sentinel?.release?.().catch(() => {});
    };
  }, [enabled, supported]);

  return { supported, active };
};

export default useWakeLock;
