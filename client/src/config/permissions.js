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
  ANNOUNCEMENT_EDIT_OWN: 'ANNOUNCEMENT_EDIT_OWN',
  ANNOUNCEMENT_EDIT_ANY: 'ANNOUNCEMENT_EDIT_ANY',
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

export const PRAYERS = Object.freeze({
  FAJR: 'FAJR',
  ZUHR: 'ZUHR',
  ASR: 'ASR',
  MAGHRIB: 'MAGHRIB',
  ISHA: 'ISHA',
  JUMMAH: 'JUMMAH',
});

export const PRAYER_NAMES = Object.freeze(Object.values(PRAYERS));

export const DAILY_PRAYER_ORDER = Object.freeze([
  PRAYERS.FAJR,
  PRAYERS.ZUHR,
  PRAYERS.ASR,
  PRAYERS.MAGHRIB,
  PRAYERS.ISHA,
]);

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
