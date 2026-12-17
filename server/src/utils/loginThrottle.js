/**
 * In-memory per-account failed-login throttle with TTL cleanup and bounded Map size.
 * NOTE: Single-instance only; horizontal scaling across multiple Node processes requires
 * a shared store such as Redis. Applied uniformly to any email string so account existence is never leaked.
 */
export const createLoginThrottle = ({
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000,
  maxEntries = 5000,
  nowFn = () => Date.now(),
} = {}) => {
  const attempts = new Map();

  const normalizeKey = (email) => String(email || '').trim().toLowerCase();

  const pruneExpired = (now) => {
    for (const [key, entry] of attempts.entries()) {
      if (now - entry.windowStart >= windowMs) {
        attempts.delete(key);
      }
    }
  };

  const ensureCapacity = (now) => {
    if (attempts.size < maxEntries) return;
    pruneExpired(now);
    while (attempts.size >= maxEntries) {
      const oldestKey = attempts.keys().next().value;
      if (oldestKey === undefined) break;
      attempts.delete(oldestKey);
    }
  };

  return {
    isBlocked(email) {
      const key = normalizeKey(email);
      if (!key) return false;

      const entry = attempts.get(key);
      if (!entry) return false;

      const now = nowFn();
      if (now - entry.windowStart >= windowMs) {
        attempts.delete(key);
        return false;
      }

      return entry.count >= maxAttempts;
    },

    recordFailure(email) {
      const key = normalizeKey(email);
      if (!key) return 0;

      const now = nowFn();
      const existing = attempts.get(key);
      if (existing && now - existing.windowStart < windowMs) {
        existing.count += 1;
        return existing.count;
      }

      ensureCapacity(now);
      attempts.set(key, { count: 1, windowStart: now });
      return 1;
    },

    reset(email) {
      const key = normalizeKey(email);
      if (key) {
        attempts.delete(key);
      }
    },

    size() {
      return attempts.size;
    },
  };
};

export const loginThrottle = createLoginThrottle();
