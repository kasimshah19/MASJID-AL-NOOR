/**
 * Client-side role, permission, and domain enum constants (mirrors backend constants).
 * Keep synchronized with server/src/config/permissions.js & constants.js (`npm run check:permissions`).
 * IMPORTANT: Security always lives on the server. The frontend only hides or shows UI.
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
 * Role keys ordered by ascending privilege priority (lowest index = primary role).
 */
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Admin',
  [ROLES.IMAM]: 'Imam',
  [ROLES.COMMITTEE]: 'Committee',
  [ROLES.TREASURER]: 'Treasurer',
  [ROLES.AUDITOR]: 'Auditor',
  [ROLES.TEACHER]: 'Teacher',
  [ROLES.VOLUNTEER]: 'Volunteer',
  [ROLES.PARENT]: 'Parent',
  [ROLES.MEMBER]: 'Member',
});

export const PERMISSIONS = Object.freeze({
  DASHBOARD_VIEW: 'dashboard.view',
  PROFILE_UPDATE_OWN: 'profile.update_own',

  PRAYERS_READ: 'prayers.read',
  PRAYERS_UPDATE: 'prayers.update',
  PRAYERS_CONFIGURE: 'prayers.configure',
  PRAYERS_VERIFY: 'prayers.verify',

  CALENDAR_CONFIRM_DATES: 'calendar.confirm_dates',
  SPECIAL_TIMINGS_MANAGE: 'special_timings.manage',

  ANNOUNCEMENTS_CREATE: 'announcements.create',
  ANNOUNCEMENTS_UPDATE_OWN: 'announcements.update_own',
  ANNOUNCEMENTS_UPDATE_ANY: 'announcements.update_any',
  ANNOUNCEMENTS_DELETE_ANY: 'announcements.delete_any',
  ANNOUNCEMENTS_RESTORE: 'announcements.restore',

  USERS_READ: 'users.read',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_DEACTIVATE: 'users.deactivate',
  USERS_RESET_PASSWORD: 'users.reset_password',
  USERS_ASSIGN_ROLES: 'users.assign_roles',

  ROLES_READ: 'roles.read',

  SETTINGS_MANAGE: 'settings.manage',

  AUDIT_LOGS_READ: 'audit_logs.read',
});

export const PERMISSION_VALUES = Object.freeze(Object.values(PERMISSIONS));

/**
 * Normalize roles from a user object, array of role keys, or legacy role string, sorted by priority.
 */
export const extractUserRoles = (userOrRoles) => {
  const raw = Array.isArray(userOrRoles)
    ? userOrRoles
    : Array.isArray(userOrRoles?.roles) && userOrRoles.roles.length > 0
      ? userOrRoles.roles
      : userOrRoles?.role
        ? [userOrRoles.role]
        : typeof userOrRoles === 'string' && userOrRoles.trim()
          ? [userOrRoles]
          : [];

  const unique = [...new Set(raw.filter(Boolean))];
  unique.sort((a, b) => {
    const idxA = ROLE_VALUES.indexOf(a);
    const idxB = ROLE_VALUES.indexOf(b);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });
  return unique;
};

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

export const PRAYER_MODES = Object.freeze({
  MANUAL: 'MANUAL',
  AUTO: 'AUTO',
});

export const JAMAAT_RULE_TYPES = Object.freeze({
  FIXED: 'FIXED',
  OFFSET: 'OFFSET',
});

export const SPECIAL_TIMING_TYPES = Object.freeze({
  EID_FITR: 'EID_FITR',
  EID_ADHA: 'EID_ADHA',
});

export const SPECIAL_TIMING_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
});

export const CALC_METHOD_OPTIONS = Object.freeze([
  { id: 0, name: 'Shia Ithna-Ashari (Jafari)' },
  { id: 1, name: 'University of Islamic Sciences, Karachi' },
  { id: 2, name: 'Islamic Society of North America (ISNA)' },
  { id: 3, name: 'Muslim World League (MWL)' },
  { id: 4, name: 'Umm Al-Qura University, Makkah' },
  { id: 5, name: 'Egyptian General Authority of Survey' },
]);

export const ASR_SCHOOL_OPTIONS = Object.freeze([
  { id: 1, name: 'Hanafi (Later Asr)' },
  { id: 0, name: "Standard (Shafi'i, Maliki, Hanbali)" },
]);
