import {
  AUDIT_ACTIONS,
  AUDIT_OUTCOMES,
  COOKIE_NAME,
  ERROR_CODES,
  ROLE_VALUES,
} from '../config/constants.js';
import { isValidPermission } from '../config/permissions.js';
import {
  canAccess,
  hasAllPermissions,
  hasAnyPermission,
  hasRole,
} from '../lib/access.js';
import User from '../models/User.js';
import { recordAudit } from '../services/audit.service.js';
import {
  ensureRoleCache,
  resolveUserAccess,
} from '../services/rbac.service.js';
import ApiError from '../utils/ApiError.js';
import { clearAuthCookie } from '../utils/cookie.js';
import { verifyToken } from '../utils/token.js';

/**
 * Check whether a JWT `iat` (in seconds) predates the user's last password change.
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

const buildRequestRouteLabel = (req) =>
  `${req.method} ${req.baseUrl || ''}${req.path || ''}`.trim();

const logAccessDeniedAudit = async (req, details = {}) => {
  await recordAudit({
    req,
    actor: req.user,
    action: AUDIT_ACTIONS.ACCESS_DENIED,
    entityType: details.entityType || 'Route',
    entityId: details.entityId || null,
    outcome: AUDIT_OUTCOMES.DENIED,
    metadata: {
      route: buildRequestRouteLabel(req),
      ...details.metadata,
    },
  });
};

/**
 * Enforce temporary-password rotation before accessing protected application features.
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

const attachResolvedUserAccess = async (user) => {
  const roleMap = await ensureRoleCache();
  const { roles, role, permissions } = resolveUserAccess(user, roleMap);
  user.roles = roles;
  user.role = role;
  user.permissions = permissions;
  return user;
};

/**
 * Protect routes by verifying the httpOnly JWT cookie, loading the user from DB,
 * and attaching multi-role access + resolved permission union onto req.user.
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

  await attachResolvedUserAccess(user);
  req.user = user;
  return next();
};

/**
 * Optional authentication for public routes (e.g. GET /announcements?mine=true).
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
    if (
      user &&
      user.isActive &&
      !isTokenInvalidatedByPasswordChange(user, payload.iat)
    ) {
      await attachResolvedUserAccess(user);
      req.user = user;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }

  return next();
};

/**
 * Restrict access to users having ANY of the specified roles (`req.user.roles[]`).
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

  return async (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!hasRole(req.user, ...roles)) {
      await logAccessDeniedAudit(req, {
        metadata: { requiredRoles: roles, reason: 'missing_role' },
      });
      return next(
        ApiError.forbidden('You do not have permission to perform this action')
      );
    }

    return next();
  };
};

/**
 * Restrict access to users whose multi-role permission union contains ALL specified permissions.
 */
export const requirePermission = (...permissions) => {
  if (permissions.length === 0) {
    throw new Error('requirePermission() requires at least one permission');
  }

  for (const permission of permissions) {
    if (!isValidPermission(permission)) {
      throw new Error(
        `Invalid permission passed to requirePermission(): "${permission}"`
      );
    }
  }

  return async (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!hasAllPermissions(req.user, permissions)) {
      await logAccessDeniedAudit(req, {
        metadata: { requiredPermissions: permissions, mode: 'all' },
      });
      return next(
        ApiError.forbidden('You do not have permission to perform this action')
      );
    }

    return next();
  };
};

/**
 * Restrict access to users whose multi-role permission union contains AT LEAST ONE specified permission.
 */
export const requireAnyPermission = (...permissions) => {
  if (permissions.length === 0) {
    throw new Error('requireAnyPermission() requires at least one permission');
  }

  for (const permission of permissions) {
    if (!isValidPermission(permission)) {
      throw new Error(
        `Invalid permission passed to requireAnyPermission(): "${permission}"`
      );
    }
  }

  return async (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!hasAnyPermission(req.user, permissions)) {
      await logAccessDeniedAudit(req, {
        metadata: { requiredPermissions: permissions, mode: 'any' },
      });
      return next(
        ApiError.forbidden('You do not have permission to perform this action')
      );
    }

    return next();
  };
};

/**
 * Policy-aware resource access guard.
 * Calls `load(req)` to resolve the target document (should throw 404 via ApiError if missing),
 * attaches it to `req.resource`, and authorizes using `canAccess(req.user, { any, own }, resource, policy)`.
 */
export const requireAccess = ({ any = null, own = null, policy = null, load }) => {
  if (any && !isValidPermission(any)) {
    throw new Error(`Invalid "any" permission in requireAccess(): "${any}"`);
  }
  if (own && !isValidPermission(own)) {
    throw new Error(`Invalid "own" permission in requireAccess(): "${own}"`);
  }
  if (typeof load !== 'function') {
    throw new Error('requireAccess() requires a load(req) function');
  }

  return async (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    try {
      const resource = await load(req);
      if (!resource) {
        return next(ApiError.notFound('Resource not found'));
      }

      req.resource = resource;

      if (!canAccess(req.user, { any, own }, resource, policy)) {
        await logAccessDeniedAudit(req, {
          entityType: policy || 'Resource',
          entityId: resource._id ? String(resource._id) : null,
          metadata: {
            requiredPermissions: [any, own].filter(Boolean),
            policy,
          },
        });
        return next(
          ApiError.forbidden('You do not have permission to perform this action')
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
};
