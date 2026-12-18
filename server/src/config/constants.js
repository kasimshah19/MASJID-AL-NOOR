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

export const OVERRIDE_PRAYER_NAMES = DAILY_PRAYER_ORDER;

export const PRAYER_MODES = Object.freeze({
  MANUAL: 'MANUAL',
  AUTO: 'AUTO',
});

export const PRAYER_MODE_VALUES = Object.freeze(Object.values(PRAYER_MODES));

export const JAMAAT_RULE_TYPES = Object.freeze({
  FIXED: 'FIXED',
  OFFSET: 'OFFSET',
});

export const JAMAAT_RULE_TYPE_VALUES = Object.freeze(
  Object.values(JAMAAT_RULE_TYPES)
);

export const JAMAAT_ROUND_OPTIONS = Object.freeze([1, 5, 10]);

/**
 * Supported Aladhan / adhan calculation method IDs (whitelist).
 */
export const CALC_METHOD_META = Object.freeze({
  0: Object.freeze({ id: 0, name: 'Shia Ithna-Ashari, Leva Institute, Qum' }),
  1: Object.freeze({ id: 1, name: 'University of Islamic Sciences, Karachi' }),
  2: Object.freeze({ id: 2, name: 'Islamic Society of North America (ISNA)' }),
  3: Object.freeze({ id: 3, name: 'Muslim World League' }),
  4: Object.freeze({ id: 4, name: 'Umm Al-Qura University, Makkah' }),
  5: Object.freeze({ id: 5, name: 'Egyptian General Authority of Survey' }),
});

export const CALC_METHOD_IDS = Object.freeze([0, 1, 2, 3, 4, 5]);

export const ASR_SCHOOLS = Object.freeze({
  SHAFI: 0,
  HANAFI: 1,
});

export const ASR_SCHOOL_IDS = Object.freeze([0, 1]);

export const ASR_SCHOOL_LABELS = Object.freeze({
  0: "Standard (Shafi'i, Maliki, Hanbali)",
  1: 'Hanafi',
});

export const SPECIAL_TIMING_TYPES = Object.freeze({
  EID_FITR: 'EID_FITR',
  EID_ADHA: 'EID_ADHA',
});

export const SPECIAL_TIMING_TYPE_VALUES = Object.freeze(
  Object.values(SPECIAL_TIMING_TYPES)
);

export const SPECIAL_TIMING_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
});

export const SPECIAL_TIMING_STATUS_VALUES = Object.freeze(
  Object.values(SPECIAL_TIMING_STATUSES)
);

export const DEFAULT_PRAYER_COORDS = Object.freeze({
  LATITUDE: 21.32,
  LONGITUDE: 74.57,
  TIMEZONE: 'Asia/Kolkata',
});

export const SCHEDULE_WINDOW_MONTHS = Object.freeze({
  PAST: 24,
  FUTURE: 14,
});

export const MAX_OVERRIDE_RANGE_DAYS = 60;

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
  PRAYERS_SETTINGS_UPDATED: 'prayers.settings_updated',
  PRAYERS_SETTINGS_VERIFIED: 'prayers.settings_verified',
  PRAYERS_OVERRIDE_CREATED: 'prayers.override_created',
  PRAYERS_OVERRIDE_UPDATED: 'prayers.override_updated',
  PRAYERS_OVERRIDE_DELETED: 'prayers.override_deleted',
  PRAYERS_MODE_CHANGED: 'prayers.mode_changed',
  CALENDAR_MONTH_CONFIRMED: 'calendar.month_confirmed',
  CALENDAR_MONTH_UNCONFIRMED: 'calendar.month_unconfirmed',
  SPECIAL_TIMINGS_UPDATED: 'special_timings.updated',
  SPECIAL_TIMINGS_DELETED: 'special_timings.deleted',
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
