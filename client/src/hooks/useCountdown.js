import { useEffect, useRef, useState } from 'react';

/**
 * Counts down from server-provided `secondsUntil` using performance.now() deltas
 * (immune to wrong device wall clocks). Pauses when the tab is hidden and
 * resyncs via `onRefetch` when visible again or upon reaching zero.
 */
const useCountdown = (secondsUntil, onRefetch) => {
  const normalizedInitial =
    typeof secondsUntil === 'number' && Number.isFinite(secondsUntil)
      ? Math.max(0, Math.floor(secondsUntil))
      : 0;

  const [state, setState] = useState({
    sourceValue: secondsUntil,
    remaining: normalizedInitial,
  });

  const refetchRef = useRef(onRefetch);
  useEffect(() => {
    refetchRef.current = onRefetch;
  }, [onRefetch]);

  const remaining =
    state.sourceValue === secondsUntil ? state.remaining : normalizedInitial;

  useEffect(() => {
    if (typeof secondsUntil !== 'number' || !Number.isFinite(secondsUntil)) {
      return undefined;
    }

    const initial = Math.max(0, Math.floor(secondsUntil));
    let startPerf = performance.now();
    let timerId = null;
    let hasTriggeredZero = false;

    const tick = () => {
      const elapsedSec = Math.floor((performance.now() - startPerf) / 1000);
      const nextRemaining = Math.max(0, initial - elapsedSec);

      setState({ sourceValue: secondsUntil, remaining: nextRemaining });

      if (nextRemaining === 0 && !hasTriggeredZero) {
        hasTriggeredZero = true;
        if (timerId !== null) {
          clearInterval(timerId);
          timerId = null;
        }
        refetchRef.current?.();
      }
    };

    const startTimer = () => {
      if (timerId !== null || hasTriggeredZero) return;
      timerId = setInterval(tick, 1000);
    };

    const stopTimer = () => {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        refetchRef.current?.();
      }
    };

    if (initial > 0 && (typeof document === 'undefined' || !document.hidden)) {
      startTimer();
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      stopTimer();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [secondsUntil]);

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  return {
    hours,
    minutes,
    seconds,
    isDone: remaining <= 0,
  };
};

export default useCountdown;
