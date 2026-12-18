import { useCallback, useEffect, useState } from 'react';

/**
 * Feature-detected fullscreen toggle supporting standard & prefixed WebKit APIs and `F` hotkey.
 */
const useFullscreen = (targetRef = null, { enableFKey = true } = {}) => {
  const getFullscreenElement = () => {
    if (typeof document === 'undefined') return null;
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  };

  const supported =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement?.requestFullscreen ||
        document.documentElement?.webkitRequestFullscreen
    );

  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(getFullscreenElement()));

  const toggleFullscreen = useCallback(async () => {
    if (!supported || typeof document === 'undefined') return;
    try {
      if (getFullscreenElement()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        const el = targetRef?.current || document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      }
    } catch {
      // Ignored if browser denies fullscreen outside user gesture
    }
  }, [supported, targetRef]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onChange = () => setIsFullscreen(Boolean(getFullscreenElement()));
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  useEffect(() => {
    if (!enableFKey || typeof window === 'undefined') return undefined;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableFKey, toggleFullscreen]);

  return { supported, isFullscreen, toggleFullscreen };
};

export default useFullscreen;
