/**
 * Centralized domain constants for MASJID AL-NOOR.
 * Avoid magic strings across models, validators, services, and seed scripts.
 */

export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  IMAM: 'IMAM',
  COMMITTEE: 'COMMITTEE',
  TREASURER: 'TREASURER',
  AUDITOR: 'AUDITOR',
  TEACHER: 'TEACHER',
  VOLUNTEER: 'VOLUNTEER',
  PARENT: 'PARENT',
  MEMBER: 'MEMBER',
});

/**
 * System role keys ordered from highest privilege priority to lowest base role.
 */
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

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

export const ANNOUNCEMENT_CATEGORIES_MAP = Object.freeze({
  NOTICE: 'NOTICE',
  UPDATE: 'UPDATE',
  PROGRAM: 'PROGRAM',
});

export const ANNOUNCEMENT_CATEGORIES = Object.freeze(
  Object.values(ANNOUNCEMENT_CATEGORIES_MAP)
);

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DB_STATES = Object.freeze({
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
});

export const COOKIE_NAME = 'masjid_token';

export const COOKIE_MODES = Object.freeze({
  PROXY: 'proxy',
  CROSS_SITE: 'cross-site',
});

export const STORAGE_PROVIDERS = Object.freeze({
  CLOUDINARY: 'cloudinary',
  MEMORY: 'memory',
  NONE: 'none',
});

export const STORAGE_PROVIDER_VALUES = Object.freeze(
  Object.values(STORAGE_PROVIDERS)
);

export const FILE_VISIBILITIES = Object.freeze({
  PUBLIC: 'public',
  PRIVATE: 'private',
});

export const FILE_VISIBILITY_VALUES = Object.freeze(
  Object.values(FILE_VISIBILITIES)
);

export const STORED_FILE_KINDS = Object.freeze({
  SETTINGS_HERO: 'settings-hero',
  SETTINGS_PHOTO: 'settings-photo',
  GENERIC: 'generic',
});

export const STORED_FILE_KIND_VALUES = Object.freeze(
  Object.values(STORED_FILE_KINDS)
);

export const AUDIT_ACTIONS = Object.freeze({
  AUTH_REGISTER: 'auth.register',
  AUTH_LOGIN: 'auth.login',
  AUTH_LOGIN_FAILED: 'auth.login_failed',
  AUTH_LOGOUT: 'auth.logout',
  AUTH_PASSWORD_CHANGED: 'auth.password_changed',
  PROFILE_UPDATED: 'profile.updated',
  USERS_CREATED: 'users.created',
  USERS_UPDATED: 'users.updated',
  USERS_ROLES_CHANGED: 'users.roles_changed',
  USERS_STATUS_CHANGED: 'users.status_changed',
  USERS_PASSWORD_RESET: 'users.password_reset',
  PRAYERS_UPDATED: 'prayers.updated',
  ANNOUNCEMENTS_CREATED: 'announcements.created',
  ANNOUNCEMENTS_UPDATED: 'announcements.updated',
  ANNOUNCEMENTS_DELETED: 'announcements.deleted',
  ANNOUNCEMENTS_RESTORED: 'announcements.restored',
  SETTINGS_UPDATED: 'settings.updated',
  SETTINGS_IMAGE_UPLOADED: 'settings.image_uploaded',
  SETTINGS_IMAGE_REMOVED: 'settings.image_removed',
  ACCESS_DENIED: 'access.denied',
});

export const AUDIT_ACTION_VALUES = Object.freeze(
  Object.values(AUDIT_ACTIONS)
);

export const AUDIT_OUTCOMES = Object.freeze({
  SUCCESS: 'success',
  DENIED: 'denied',
  FAILURE: 'failure',
});

export const AUDIT_OUTCOME_VALUES = Object.freeze(
  Object.values(AUDIT_OUTCOMES)
);

export const ERROR_CODES = Object.freeze({
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
});

export const USER_SORT_FIELDS = Object.freeze([
  'createdAt',
  'name',
  'role',
  'lastLoginAt',
]);
