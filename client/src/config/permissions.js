/**
 * Client-side role, permission, and domain enum constants (mirrors backend constants).
 * IMPORTANT: Security always lives on the server. The frontend only hides or shows UI.
 */

export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  IMAM: 'IMAM',
  MEMBER: 'MEMBER',
});

export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const PERMISSIONS = Object.freeze({
  PROFILE_EDIT_OWN: 'PROFILE_EDIT_OWN',
  DASHBOARD_VIEW: 'DASHBOARD_VIEW',
  PRAYER_VIEW: 'PRAYER_VIEW',
  PRAYER_UPDATE: 'PRAYER_UPDATE',
  ANNOUNCEMENT_CREATE: 'ANNOUNCEMENT_CREATE',
  ANNOUNCEMENT_DELETE_ANY: 'ANNOUNCEMENT_DELETE_ANY',
  USERS_VIEW: 'USERS_VIEW',
  USERS_MANAGE: 'USERS_MANAGE',
  ROLES_ASSIGN: 'ROLES_ASSIGN',
  SETTINGS_MANAGE: 'SETTINGS_MANAGE',
});

export const PERMISSION_VALUES = Object.freeze(Object.values(PERMISSIONS));

export const ANNOUNCEMENT_CATEGORIES = Object.freeze({
  NOTICE: 'NOTICE',
  UPDATE: 'UPDATE',
  PROGRAM: 'PROGRAM',
});

export const ANNOUNCEMENT_CATEGORY_VALUES = Object.freeze(
  Object.values(ANNOUNCEMENT_CATEGORIES)
);
