import { useEffect, useState } from 'react';
import { subscribeColdStart } from '../../utils/coldStart.js';

/**
 * Calm notice shown during initial Render free-tier cold start when the first API call
 * exceeds 4 seconds; disappears automatically as soon as the server responds.
 */
const ColdStartBanner = ({ wakingOverride }) => {
  const [waking, setWaking] = useState(false);

  useEffect(() => subscribeColdStart(setWaking), []);

  const visible = wakingOverride !== undefined ? wakingOverride : waking;
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(28rem,calc(100%-2rem))] rounded-xl border border-accent-200 bg-primary-950/95 px-4 py-3 text-center text-xs sm:text-sm font-medium text-accent-100 shadow-lg"
    >
      Server is waking up, please wait a few seconds…
    </div>
  );
};

export default ColdStartBanner;
