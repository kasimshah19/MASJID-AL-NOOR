import { COOKIE_NAME, ERROR_CODES, ROLE_VALUES } from '../config/constants.js';
import {
  PERMISSION_VALUES,
  hasAnyRole,
  hasPermission,
} from '../config/permissions.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { clearAuthCookie } from '../utils/cookie.js';
import { verifyToken } from '../utils/token.js';

/**
 * Check whether a JWT `iat` (in seconds) predates the user's last password change.
 * Stateless JWTs cannot be individually revoked without a blacklist; storing `passwordChangedAt`
 * invalidates all older tokens across other devices on the next request.
 * Truncating to whole seconds aligns with JWT's 1-second `iat` resolution (up to 1s tolerance
 * within the same second so freshly re-issued tokens are never falsely rejected).
 */
export const isTokenInvalidatedByPasswordChange = (user, tokenIat) => {
  if (!user?.passwordChangedAt) return false;
  if (typeof tokenIat !== 'number') return true;
  const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
  return tokenIat < changedAtSeconds;
};

const PASSWORD_CHANGE_ALLOWLIST = [
  { method: 'GET', path: '/api/auth/me' },
  { method: 'POST', path: '/api/auth/logout' },
  { method: 'PATCH', path: '/api/profile/password' },
];

const isAllowedDuringForcedPasswordChange = (req) => {
  const fullPath = `${req.baseUrl || ''}${req.path || ''}`.replace(/\/+$/, '');
  const method = String(req.method || '').toUpperCase();
  return PASSWORD_CHANGE_ALLOWLIST.some(
    (entry) => entry.method === method && entry.path === fullPath
  );
};

/**
 * Enforce temporary-password rotation before accessing protected application features.
 * Must run right after `protect` on protected routers/routes.
 */
export const requirePasswordChangeResolved = (req, _res, next) => {
  if (req.user?.mustChangePassword && !isAllowedDuringForcedPasswordChange(req)) {
    return next(
      ApiError.forbidden(
        'You must change your temporary password first',
        ERROR_CODES.PASSWORD_CHANGE_REQUIRED
      )
    );
  }
  return next();
};

/**
 * Protect routes by verifying the httpOnly JWT cookie and loading a fresh user from DB.
 */
export const protect = async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    clearAuthCookie(res);
    return next(err);
  }

  const user = await User.findById(payload.sub);
  if (
    !user ||
    !user.isActive ||
    isTokenInvalidatedByPasswordChange(user, payload.iat)
  ) {
    clearAuthCookie(res);
    return next(ApiError.unauthorized('Session expired. Please log in again.'));
  }

  req.user = user;
  return next();
};

/**
 * Optional authentication for public routes (e.g. GET /announcements?mine=true).
 * Attaches req.user when a valid active session cookie exists; otherwise
 * continues as a guest without failing or clearing public requests.
 */
export const optionalAuth = async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);
    req.user =
      user &&
      user.isActive &&
      !isTokenInvalidatedByPasswordChange(user, payload.iat)
        ? user
        : null;
  } catch {
    req.user = null;
  }

  return next();
};

/**
 * Restrict access to users matching at least one of the specified roles.
 * Validates role names at route setup time to catch developer typos at startup.
 */
export const authorize = (...roles) => {
  if (roles.length === 0) {
    throw new Error('authorize() requires at least one role');
  }

  for (const role of roles) {
    if (!ROLE_VALUES.includes(role)) {
      throw new Error(`Invalid role passed to authorize(): "${role}"`);
    }
  }

  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!hasAnyRole(req.user.role, roles)) {
      return next(
        ApiError.forbidden('You do not have permission to perform this action')
      );
    }

    return next();
  };
};

/**
 * Restrict access to users whose role grants ALL specified permissions.
 * Validates permission names at route setup time to catch developer typos at startup.
 */
export const requirePermission = (...permissions) => {
  if (permissions.length === 0) {
    throw new Error('requirePermission() requires at least one permission');
  }

  for (const permission of permissions) {
    if (!PERMISSION_VALUES.includes(permission)) {
      throw new Error(
        `Invalid permission passed to requirePermission(): "${permission}"`
      );
    }
  }

  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    const isAllowed = permissions.every((perm) =>
      hasPermission(req.user.role, perm)
    );

    if (!isAllowed) {
      return next(
        ApiError.forbidden('You do not have permission to perform this action')
      );
    }

    return next();
  };
};
