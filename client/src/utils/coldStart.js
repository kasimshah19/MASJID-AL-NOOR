/**
 * Tracks whether the initial API request is taking longer than 4 seconds
 * (e.g. Render free-tier cold start) so the UI can display a calm wake-up notice once per session.
 */
const COLD_START_DELAY_MS = 4000;

let initialSettled = false;
let activeInitialRequests = 0;
let wakingTimer = null;
let waking = false;
const listeners = new Set();

const notify = () => {
  for (const listener of listeners) {
    listener(waking);
  }
};

export const beginInitialRequestWatch = () => {
  if (initialSettled) return;
  activeInitialRequests += 1;

  if (!wakingTimer && !waking) {
    wakingTimer = setTimeout(() => {
      wakingTimer = null;
      if (!initialSettled && activeInitialRequests > 0) {
        waking = true;
        notify();
      }
    }, COLD_START_DELAY_MS);
  }
};

export const settleInitialRequestWatch = () => {
  if (initialSettled) return;
  initialSettled = true;
  activeInitialRequests = 0;

  if (wakingTimer) {
    clearTimeout(wakingTimer);
    wakingTimer = null;
  }

  if (waking) {
    waking = false;
    notify();
  }
};

export const subscribeColdStart = (listener) => {
  listeners.add(listener);
  listener(waking);
  return () => {
    listeners.delete(listener);
  };
};

// Exposed strictly for deterministic Vitest reset between tests
export const resetColdStartForTest = () => {
  initialSettled = false;
  activeInitialRequests = 0;
  waking = false;
  if (wakingTimer) {
    clearTimeout(wakingTimer);
    wakingTimer = null;
  }
  notify();
};
