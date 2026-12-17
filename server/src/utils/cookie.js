import env from '../config/env.js';
import { COOKIE_MODES, COOKIE_NAME } from '../config/constants.js';

const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const MULTIPLIERS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const parseExpiresInMs = (expiresIn) => {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
    return expiresIn * 1000;
  }

  if (typeof expiresIn !== 'string') return DEFAULT_MAX_AGE_MS;

  const trimmed = expiresIn.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }

  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (!match) return DEFAULT_MAX_AGE_MS;

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  return value * MULTIPLIERS[unit];
};

/**
 * Compute cookie options cleanly based on environment and COOKIE_MODE:
 * - "proxy": same-origin rewrites (Vercel /api -> Render), uses SameSite=Lax + Secure
 * - "cross-site": direct cross-domain calls, uses SameSite=None + Secure (Safari/strict browsers may block)
 * - dev / ALLOW_INSECURE_LOCAL: Secure disabled so HTTP localhost cookies persist cleanly
 */
export const buildCookieOptions = ({
  isProd,
  cookieMode = COOKIE_MODES.PROXY,
  allowInsecureLocal = false,
} = {}) => {
  if (!isProd || allowInsecureLocal) {
    return {
      httpOnly: true,
      path: '/',
      secure: false,
      sameSite: 'lax',
    };
  }

  return {
    httpOnly: true,
    path: '/',
    secure: true,
    sameSite: cookieMode === COOKIE_MODES.CROSS_SITE ? 'none' : 'lax',
  };
};

const getBaseCookieOptions = () =>
  buildCookieOptions({
    isProd: env.isProd,
    cookieMode: env.cookieMode,
    allowInsecureLocal: env.allowInsecureLocal,
  });

/**
 * Attach the JWT auth token as an httpOnly cookie.
 */
export const setAuthCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, {
    ...getBaseCookieOptions(),
    maxAge: parseExpiresInMs(env.jwtExpiresIn),
  });
};

/**
 * Clear the JWT auth cookie using matching attributes so the browser deletes it.
 */
export const clearAuthCookie = (res) => {
  res.clearCookie(COOKIE_NAME, getBaseCookieOptions());
};
