import { useState } from 'react';

/**
 * Optimized responsive <img> with explicit width/height, async decoding,
 * optional fetchPriority="high" for hero LCP, and error fallback image.
 */
const ResponsiveImage = ({
  src,
  fallbackSrc = '/images/masjid-default.svg',
  alt,
  width,
  height,
  priority = false,
  className = '',
}) => {
  const targetSrc = src || fallbackSrc;
  const [failedSrc, setFailedSrc] = useState(null);

  const effectiveSrc = failedSrc === targetSrc ? fallbackSrc : targetSrc;

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? undefined : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      onError={() => {
        if (effectiveSrc !== fallbackSrc) {
          setFailedSrc(targetSrc);
        }
      }}
      className={className}
    />
  );
};

export default ResponsiveImage;
