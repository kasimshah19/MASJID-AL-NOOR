import { rateLimit } from 'express-rate-limit';
import env from '../config/env.js';

/**
 * Shared brute-force rate limiter for authentication and password-change endpoints.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.authRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts. Please try again later.',
  },
});
