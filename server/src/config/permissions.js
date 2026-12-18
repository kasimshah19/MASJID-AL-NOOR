/**
 * Centralized dot-notation permission catalog (single source of truth for RBAC v2).
 *
 * Old-to-New Permission Mapping (Phase 9 -> Phase 10):
 * - DASHBOARD_VIEW        -> dashboard.view        (PERMISSIONS.DASHBOARD_VIEW)
 * - PROFILE_EDIT_OWN      -> profile.update_own    (PERMISSIONS.PROFILE_UPDATE_OWN)
 * - PRAYER_VIEW           -> prayers.read          (PERMISSIONS.PRAYERS_READ)
 * - PRAYER_UPDATE         -> prayers.update        (PERMISSIONS.PRAYERS_UPDATE)
 * - ANNOUNCEMENT_CREATE   -> announcements.create  (PERMISSIONS.ANNOUNCEMENTS_CREATE)
 * - ANNOUNCEMENT_EDIT_OWN -> announcements.update_own (PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN)
 * - ANNOUNCEMENT_EDIT_ANY -> announcements.update_any (PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY)
 * - ANNOUNCEMENT_DELETE_ANY -> announcements.delete_any (PERMISSIONS.ANNOUNCEMENTS_DELETE_ANY)
 * - (new)                 -> announcements.restore (PERMISSIONS.ANNOUNCEMENTS_RESTORE)
 * - USERS_VIEW            -> users.read            (PERMISSIONS.USERS_READ)
 * - USERS_MANAGE          -> users.create / users.update / users.deactivate / users.reset_password
 * - ROLES_ASSIGN          -> users.assign_roles    (PERMISSIONS.USERS_ASSIGN_ROLES)
 * - (new)                 -> roles.read            (PERMISSIONS.ROLES_READ)
 * - SETTINGS_MANAGE       -> settings.manage       (PERMISSIONS.SETTINGS_MANAGE)
 * - (new)                 -> audit_logs.read       (PERMISSIONS.AUDIT_LOGS_READ)
 */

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

const PERMISSION_SET = new Set(PERMISSION_VALUES);

// Fail fast at startup if two constants accidentally share the same permission string
if (PERMISSION_SET.size !== Object.keys(PERMISSIONS).length) {
  throw new Error('Duplicate permission values found in PERMISSIONS catalog');
}

export const PERMISSION_FORMAT_REGEX = /^[a-z_]+\.[a-z_]+$/;

for (const value of PERMISSION_VALUES) {
  if (!PERMISSION_FORMAT_REGEX.test(value)) {
    throw new Error(`Invalid permission naming format: "${value}"`);
  }
}

export const LEGACY_PERMISSION_MAP = Object.freeze({
  DASHBOARD_VIEW: [PERMISSIONS.DASHBOARD_VIEW],
  PROFILE_EDIT_OWN: [PERMISSIONS.PROFILE_UPDATE_OWN],
  PRAYER_VIEW: [PERMISSIONS.PRAYERS_READ],
  PRAYER_UPDATE: [PERMISSIONS.PRAYERS_UPDATE],
  ANNOUNCEMENT_CREATE: [PERMISSIONS.ANNOUNCEMENTS_CREATE],
  ANNOUNCEMENT_EDIT_OWN: [PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN],
  ANNOUNCEMENT_EDIT_ANY: [PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY],
  ANNOUNCEMENT_DELETE_ANY: [PERMISSIONS.ANNOUNCEMENTS_DELETE_ANY],
  USERS_VIEW: [PERMISSIONS.USERS_READ],
  USERS_MANAGE: [
    PERMISSIONS.USERS_CREATE,
    PERMISSIONS.USERS_UPDATE,
    PERMISSIONS.USERS_DEACTIVATE,
    PERMISSIONS.USERS_RESET_PASSWORD,
  ],
  ROLES_ASSIGN: [PERMISSIONS.USERS_ASSIGN_ROLES],
  SETTINGS_MANAGE: [PERMISSIONS.SETTINGS_MANAGE],
});

/**
 * Validate whether a string belongs to the canonical permission catalog.
 */
export const isValidPermission = (permission) =>
  typeof permission === 'string' && PERMISSION_SET.has(permission);

/**
 * Return permissions grouped by resource prefix for read-only admin UI display.
 */
export const getPermissionsGroupedByResource = () => {
  const grouped = {};
  for (const permission of PERMISSION_VALUES) {
    const [resource] = permission.split('.');
    if (!grouped[resource]) {
      grouped[resource] = [];
    }
    grouped[resource].push(permission);
  }
  return Object.entries(grouped).map(([resource, permissions]) => ({
    resource,
    permissions,
  }));
};
