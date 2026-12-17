import { ROLES } from './constants.js';

/**
 * Centralized permission constants (single source of truth for backend RBAC).
 */
export const PERMISSIONS = Object.freeze({
  PROFILE_EDIT_OWN: 'PROFILE_EDIT_OWN',
  DASHBOARD_VIEW: 'DASHBOARD_VIEW',
  PRAYER_VIEW: 'PRAYER_VIEW',
  PRAYER_UPDATE: 'PRAYER_UPDATE',
  ANNOUNCEMENT_CREATE: 'ANNOUNCEMENT_CREATE',
  ANNOUNCEMENT_EDIT_OWN: 'ANNOUNCEMENT_EDIT_OWN',
  ANNOUNCEMENT_EDIT_ANY: 'ANNOUNCEMENT_EDIT_ANY',
  ANNOUNCEMENT_DELETE_ANY: 'ANNOUNCEMENT_DELETE_ANY',
  USERS_VIEW: 'USERS_VIEW',
  USERS_MANAGE: 'USERS_MANAGE',
  ROLES_ASSIGN: 'ROLES_ASSIGN',
  SETTINGS_MANAGE: 'SETTINGS_MANAGE',
});

export const PERMISSION_VALUES = Object.freeze(Object.values(PERMISSIONS));

/**
 * Role-to-permissions map.
 * Future granular or DB-stored roles can replace this lookup inside the helpers below
 * without changing any route definitions or requirePermission() call sites.
 */
export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: PERMISSION_VALUES,
  [ROLES.IMAM]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
    PERMISSIONS.PRAYER_UPDATE,
    PERMISSIONS.ANNOUNCEMENT_CREATE,
    PERMISSIONS.ANNOUNCEMENT_EDIT_OWN,
  ]),
  [ROLES.MEMBER]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
  ]),
});

/**
 * Return the permission list for a role (deny-by-default empty array if unknown).
 */
export const getPermissionsForRole = (role) => {
  const perms = ROLE_PERMISSIONS[role];
  return perms ? [...perms] : [];
};

/**
 * Check whether a role grants a given permission (deny by default).
 */
export const hasPermission = (role, permission) => {
  if (!role || !permission || !PERMISSION_VALUES.includes(permission)) {
    return false;
  }
  const perms = ROLE_PERMISSIONS[role];
  return Boolean(perms && perms.includes(permission));
};

/**
 * Check whether a role is included in an allowed roles list.
 */
export const hasAnyRole = (role, roles) => {
  if (!role || !Array.isArray(roles)) {
    return false;
  }
  return roles.includes(role);
};
