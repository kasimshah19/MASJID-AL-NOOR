import { useEffect, useRef, useState } from 'react';

const supportsIntersectionObserver =
  typeof window !== 'undefined' && typeof IntersectionObserver !== 'undefined';

/**
 * Reveal child smoothly on viewport intersection; falls back immediately to visible
 * under prefers-reduced-motion or environments without IntersectionObserver.
 */
const RevealOnScroll = ({ children, delayMs = 0, className = '' }) => {
  const ref = useRef(null);
  const [visible, setVisible] = useState(!supportsIntersectionObserver);

  useEffect(() => {
    if (!supportsIntersectionObserver) return undefined;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const node = ref.current;

    if (reducedMotion || !node) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.01, rootMargin: '80px 0px 80px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`${visible ? 'reveal-visible' : 'reveal-pending'} ${className}`}
    >
      {children}
    </div>
  );
};

export default RevealOnScroll;
