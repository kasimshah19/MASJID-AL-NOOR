import { ROLES } from '../config/constants.js';
import { getResourcePolicy } from '../config/policies.js';

/**
 * Pure, database-free RBAC v2 resolver & authorization policy helpers.
 */

const getRoleEntry = (roleKey, roleMap) => {
  if (!roleKey || !roleMap) return null;
  if (roleMap instanceof Map) {
    return roleMap.get(roleKey) || null;
  }
  return roleMap[roleKey] || null;
};

/**
 * Normalize a user's roles input into a deduplicated uppercase array.
 */
export const normalizeRoleKeys = (rolesOrUser) => {
  const rawList = Array.isArray(rolesOrUser)
    ? rolesOrUser
    : Array.isArray(rolesOrUser?.roles) && rolesOrUser.roles.length > 0
      ? rolesOrUser.roles
      : rolesOrUser?.role
        ? [ROLES.MEMBER, rolesOrUser.role]
        : [];

  const seen = new Set();
  for (const item of rawList) {
    if (typeof item === 'string' && item.trim()) {
      seen.add(item.trim().toUpperCase());
    }
  }
  return [...seen];
};

/**
 * Compute sorted union of permissions across all role keys using the provided roleMap.
 * Unknown role keys contribute nothing (deny by default).
 */
export const getPermissionsForRoles = (roleKeys, roleMap) => {
  const normalized = normalizeRoleKeys(roleKeys);
  if (normalized.length === 0 || !roleMap) {
    return [];
  }

  const union = new Set();
  for (const key of normalized) {
    const entry = getRoleEntry(key, roleMap);
    if (!entry?.permissions) continue;
    for (const perm of entry.permissions) {
      union.add(perm);
    }
  }

  return [...union].sort();
};

/**
 * Resolve the primary role (lowest priority number) among the given role keys.
 * Falls back to MEMBER (or null if MEMBER absent and no known roles exist).
 */
export const getPrimaryRole = (roleKeys, roleMap) => {
  const normalized = normalizeRoleKeys(roleKeys);
  let bestKey = null;
  let bestPriority = Infinity;

  for (const key of normalized) {
    const entry = getRoleEntry(key, roleMap);
    if (!entry) continue;
    const priority =
      typeof entry.priority === 'number' ? entry.priority : Number.MAX_SAFE_INTEGER;
    if (
      priority < bestPriority ||
      (priority === bestPriority && bestKey && key < bestKey)
    ) {
      bestPriority = priority;
      bestKey = key;
    }
  }

  if (bestKey) return bestKey;
  return getRoleEntry(ROLES.MEMBER, roleMap) ? ROLES.MEMBER : null;
};

const getEffectivePermissionsSet = (user, roleMap) => {
  if (!user) return new Set();
  if (Array.isArray(user.permissions) && !roleMap) {
    return new Set(user.permissions);
  }
  if (roleMap) {
    return new Set(getPermissionsForRoles(normalizeRoleKeys(user), roleMap));
  }
  return new Set(Array.isArray(user.permissions) ? user.permissions : []);
};

/**
 * Check whether user holds a specific permission (deny by default).
 */
export const hasPermission = (user, permission, roleMap = null) => {
  if (!user || typeof permission !== 'string' || !permission) {
    return false;
  }
  return getEffectivePermissionsSet(user, roleMap).has(permission);
};

/**
 * Check whether user holds at least one of the listed permissions.
 */
export const hasAnyPermission = (user, permissions = [], roleMap = null) => {
  if (!user || !Array.isArray(permissions) || permissions.length === 0) {
    return false;
  }
  const set = getEffectivePermissionsSet(user, roleMap);
  return permissions.some((perm) => typeof perm === 'string' && set.has(perm));
};

/**
 * Check whether user holds ALL of the listed permissions.
 */
export const hasAllPermissions = (user, permissions = [], roleMap = null) => {
  if (!user || !Array.isArray(permissions) || permissions.length === 0) {
    return false;
  }
  const set = getEffectivePermissionsSet(user, roleMap);
  return permissions.every((perm) => typeof perm === 'string' && set.has(perm));
};

/**
 * Check whether user holds ANY of the listed roles (supports multi-role `roles[]` and legacy `role`).
 */
export const hasRole = (userOrRole, ...roles) => {
  if (!userOrRole || roles.length === 0) {
    return false;
  }
  const flatRoles = roles.flat();
  const userRoles =
    typeof userOrRole === 'string'
      ? [userOrRole.trim().toUpperCase()]
      : normalizeRoleKeys(userOrRole);
  return flatRoles.some((role) => userRoles.includes(role));
};

/**
 * Policy-aware resource access evaluator.
 * - Denies if user or resource is missing (or policy unknown when own fallback needed).
 * - Grants if user holds `any` permission; otherwise grants only if user holds `own` AND policy passes.
 */
export const canAccess = (
  user,
  { any, own } = {},
  resource = null,
  policyName = null,
  roleMap = null
) => {
  if (!user || !resource) {
    return false;
  }

  if (any && hasPermission(user, any, roleMap)) {
    return true;
  }

  if (!own || !hasPermission(user, own, roleMap)) {
    return false;
  }

  const policy = getResourcePolicy(policyName);
  if (!policy || typeof policy.ownerCheck !== 'function') {
    return false;
  }

  return Boolean(policy.ownerCheck(user, resource));
};
