import { rateLimit } from 'express-rate-limit';
import env from '../config/env.js';

const createJsonLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      message,
    },
  });

/**
 * Tier 1: Brute-force protection on login, register, and password change (10 / 15m in prod).
 */
export const authLimiter = createJsonLimiter(
  env.authRateLimitMax,
  'Too many attempts. Please try again later.'
);

/**
 * Tier 2: Generous rate limiter for unauthenticated public read endpoints (300 / 15m in prod).
 */
export const publicReadLimiter = createJsonLimiter(
  env.publicRateLimitMax,
  'Too many requests. Please slow down and try again shortly.'
);

/**
 * Tier 3: Authenticated write rate limiter for prayer, announcements, users, settings, profile (60 / 15m in prod).
 */
export const authenticatedWriteLimiter = createJsonLimiter(
  env.writeRateLimitMax,
  'Too many write requests from this IP. Please try again shortly.'
);

/**
 * Tier 4: Upload endpoint limiter (10 / 15m in prod).
 */
export const uploadLimiter = createJsonLimiter(
  env.uploadRateLimitMax,
  'Too many image upload requests. Please try again later.'
);

/**
 * General fallback /api limiter (100 / 15m in prod).
 * Public GET routes use publicReadLimiter (300) and are skipped here so they are not capped at 100.
 */
const PUBLIC_GET_PATHS = new Set([
  '/settings',
  '/prayer-times',
  '/ramadan',
  '/special-timings',
  '/display/tv',
]);

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.apiRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) =>
    req.method === 'GET' &&
    (PUBLIC_GET_PATHS.has(req.path) ||
      req.path.startsWith('/prayer-times/') ||
      req.path.startsWith('/calendar/hijri') ||
      req.path.startsWith('/announcements')),
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
